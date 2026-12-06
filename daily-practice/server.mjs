// StaffQuest local server: serves the hub, signs people in, and keeps everyone's progress in one SQLite file.
//
//   node daily-practice/server.mjs                          start on http://localhost:8080
//   node daily-practice/server.mjs users                    list accounts
//   node daily-practice/server.mjs reset-password <user>    print a new temporary password
//   node daily-practice/server.mjs remove-user <user>       delete an account and its progress
//   node daily-practice/server.mjs backup                   save a consistent copy, safe while the server runs
//
// No dependencies: Node's built-in SQLite (the order-worker lab uses it too) and scrypt password hashes.
// The first visit creates the admin account. The admin adds up to five learners and sees everyone's progress.
// The browser keeps working from localStorage; dist/sync.js copies every change to the signed-in person's row.
//
// Settings (all optional): PORT (8080), HOST (127.0.0.1; 0.0.0.0 to share on a network you trust),
// STAFFQUEST_DATA (folder for staffquest.db), STAFFQUEST_MAX_LEARNERS (5).
import http from 'node:http';
import fs from 'node:fs/promises';
import {readFileSync, mkdirSync} from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';

const scrypt = promisify(crypto.scrypt);
const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..');
const DIST = path.join(here, 'dist');
const COOKIE = 'sq_session', SESSION_MS = 30 * 864e5, MAX_BODY = 5_000_000, MAX_KEYS = 64, MAX_VALUE = 2_000_000;
const USERNAME = /^[a-z0-9][a-z0-9._-]{1,31}$/i, KEY = /^staffquest\.[A-Za-z0-9._-]{1,64}$/;
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.yaml': 'text/plain; charset=utf-8'};

// The same security headers as the Vercel deploy, read from vercel.json so there is one source of truth.
const HEADER_RULES = JSON.parse(readFileSync(path.join(repo, 'vercel.json'), 'utf8')).headers
  .map(rule => ({match: new RegExp('^' + rule.source + '$'), headers: rule.headers}));

export function openDb(file) {
  mkdirSync(path.dirname(file), {recursive: true});
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS users (
      id         INTEGER PRIMARY KEY,
      username   TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name       TEXT NOT NULL,
      role       TEXT NOT NULL CHECK (role IN ('admin', 'learner')),
      password   TEXT NOT NULL,              -- scrypt$salt$hash, never the password itself
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token      TEXT PRIMARY KEY,           -- SHA-256 of the cookie value
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS progress (
      user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      rev        INTEGER NOT NULL DEFAULT 0, -- bumps on every save; a stale browser can't overwrite newer work
      saved_at   TEXT,
      keys       TEXT NOT NULL DEFAULT '{}', -- the browser's staffquest.* localStorage keys, as JSON
      summary    TEXT NOT NULL DEFAULT '{}'  -- a few numbers the app sends for the team page
    );`);
  return db;
}

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16), key = await scrypt(password, salt, 32);
  return 'scrypt$' + salt.toString('base64') + '$' + key.toString('base64');
}
async function checkPassword(password, stored) {
  const [kind, salt, key] = String(stored).split('$');
  if (kind !== 'scrypt' || !salt || !key) return false;
  const want = Buffer.from(key, 'base64'), got = await scrypt(password, Buffer.from(salt, 'base64'), want.length);
  return crypto.timingSafeEqual(got, want);
}
const DUMMY = 'scrypt$' + Buffer.alloc(16).toString('base64') + '$' + crypto.scryptSync('x', Buffer.alloc(16), 32).toString('base64');
export const temporaryPassword = () => crypto.randomBytes(9).toString('base64url');
const sha = token => crypto.createHash('sha256').update(token).digest('hex');
const cleanName = value => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, '').trim() : '';
const problem = (status, message) => Object.assign(new Error(message), {status});

function checkAccount({name, username, password}) {
  if (!name || name.length > 40) throw problem(400, 'Use a name of 1 to 40 characters.');
  if (typeof username !== 'string' || !USERNAME.test(username)) throw problem(400, 'Usernames are 2 to 32 letters, digits, dots, dashes or underscores.');
  if (password !== undefined && (typeof password !== 'string' || password.length < 8 || password.length > 200)) throw problem(400, 'Use a password of at least 8 characters.');
}
// Insert a user and their empty progress row together.
export function insertUser(db, {name, username, role, hash}) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const {lastInsertRowid: id} = db.prepare('INSERT INTO users (username, name, role, password, created_at) VALUES (?, ?, ?, ?, ?)').run(username, name, role, hash, new Date().toISOString());
    db.prepare('INSERT INTO progress (user_id) VALUES (?)').run(id);
    db.exec('COMMIT');
    return Number(id);
  } catch (error) {
    db.exec('ROLLBACK');
    if (/UNIQUE/.test(error.message)) throw problem(409, 'The username ' + username + ' is taken.');
    throw error;
  }
}

export function createServer({dataDir = path.join(here, 'data'), maxLearners = 5, host = '127.0.0.1'} = {}) {
  const db = openDb(path.join(dataDir, 'staffquest.db'));
  const loopback = ['127.0.0.1', '::1', 'localhost'].includes(host);
  const failures = new Map(); // username|address → recent failed sign-ins

  const send = (res, status, body, headers = {}) => { res.writeHead(status, {'content-type': TYPES['.json'], 'cache-control': 'no-store', ...headers}); res.end(JSON.stringify(body)); };
  async function readJson(req) {
    let size = 0; const chunks = [];
    for await (const chunk of req) { size += chunk.length; if (size > MAX_BODY) throw problem(413, 'Progress is too large to save (maximum 5 MB).'); chunks.push(chunk); }
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { throw problem(400, 'Send JSON.'); }
  }
  function cookieToken(req) {
    for (const part of String(req.headers.cookie || '').split(';')) { const [k, ...v] = part.trim().split('='); if (k === COOKIE) return v.join('='); }
    return '';
  }
  function sessionUser(req, {extend = false} = {}) {
    const token = cookieToken(req);
    if (!token) return null;
    const user = db.prepare('SELECT u.id, u.username, u.name, u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?').get(sha(token), Date.now());
    if (user && extend) db.prepare('UPDATE sessions SET expires_at = ? WHERE token = ?').run(Date.now() + SESSION_MS, sha(token)); // active people stay signed in
    return user ? {...user} : null;
  }
  function signIn(userId) {
    const token = crypto.randomBytes(32).toString('base64url');
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
    db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(sha(token), userId, Date.now() + SESSION_MS);
    return COOKIE + '=' + token + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + SESSION_MS / 1000;
  }
  const signedOut = COOKIE + '=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0';
  const publicUser = u => ({id: u.id, username: u.username, name: u.name, role: u.role});
  function requireUser(req, role) {
    const user = sessionUser(req);
    if (!user) throw problem(401, 'Sign in again to keep saving.');
    if (role && user.role !== role) throw problem(403, 'Only the admin can do that.');
    return user;
  }
  function validSummary(summary) {
    if (summary === undefined) return true;
    if (!summary || typeof summary !== 'object' || Array.isArray(summary) || JSON.stringify(summary).length > 2000) return false;
    return Object.entries(summary).length <= 20 && Object.entries(summary).every(([k, v]) => /^[a-z]{1,20}$/i.test(k) &&
      (Number.isFinite(v) || (typeof v === 'string' && v.length <= 40) || (Array.isArray(v) && v.length === 2 && v.every(Number.isFinite))));
  }

  async function api(req, res, url) {
    const route = req.method + ' ' + url.pathname;
    if (route === 'GET /api/session') {
      const count = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
      return send(res, 200, {storage: 'server', setup: count === 0, maxLearners, user: sessionUser(req, {extend: true})});
    }
    if (route === 'POST /api/setup') { // first run only: create the admin account
      const input = await readJson(req), name = cleanName(input.name);
      checkAccount({name, username: input.username, password: input.password});
      if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n > 0) throw problem(409, 'StaffQuest is already set up. Sign in instead.');
      const hash = await hashPassword(input.password);
      if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n > 0) throw problem(409, 'StaffQuest is already set up. Sign in instead.');
      const id = insertUser(db, {name, username: input.username, role: 'admin', hash});
      return send(res, 201, {user: {id, username: input.username, name, role: 'admin'}}, {'set-cookie': signIn(id)});
    }
    if (route === 'POST /api/login') {
      const input = await readJson(req), username = String(input.username || '').trim(), key = username.toLowerCase() + '|' + req.socket.remoteAddress;
      const recent = failures.get(key);
      if (recent && recent.until > Date.now()) throw problem(429, 'Too many attempts. Wait a few minutes and try again.');
      const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
      const ok = await checkPassword(String(input.password || ''), user ? user.password : DUMMY); // same work whether or not the user exists
      if (!user || !ok) {
        const f = recent && recent.until === 0 ? recent : {count: 0, until: 0};
        if (++f.count >= 5) { f.until = Date.now() + 5 * 60_000; f.count = 0; }
        if (failures.size > 1000) failures.clear(); // bounded memory
        failures.set(key, f);
        throw problem(401, 'Wrong username or password.');
      }
      failures.delete(key);
      return send(res, 200, {user: publicUser(user)}, {'set-cookie': signIn(user.id)});
    }
    if (route === 'POST /api/logout') {
      const token = cookieToken(req);
      if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(sha(token));
      return send(res, 200, {ok: true}, {'set-cookie': signedOut});
    }
    if (route === 'POST /api/password') {
      const user = requireUser(req), input = await readJson(req);
      checkAccount({name: user.name, username: user.username, password: input.password});
      const row = db.prepare('SELECT password FROM users WHERE id = ?').get(user.id);
      if (!await checkPassword(String(input.current || ''), row.password)) throw problem(403, 'Your current password is not right.');
      db.prepare('UPDATE users SET password = ? WHERE id = ?').run(await hashPassword(input.password), user.id);
      db.prepare('DELETE FROM sessions WHERE user_id = ? AND token <> ?').run(user.id, sha(cookieToken(req))); // sign out other browsers
      return send(res, 200, {ok: true});
    }
    if (route === 'GET /api/progress') {
      const user = requireUser(req), row = db.prepare('SELECT rev, saved_at, keys FROM progress WHERE user_id = ?').get(user.id);
      return send(res, 200, {user: user.id, rev: row.rev, savedAt: row.saved_at, keys: JSON.parse(row.keys)});
    }
    if (route === 'PUT /api/progress') {
      const user = requireUser(req), input = await readJson(req);
      const keys = input.keys, entries = keys && typeof keys === 'object' && !Array.isArray(keys) ? Object.entries(keys) : null;
      if (!Number.isInteger(input.rev) || input.rev < 0 || !entries || entries.length > MAX_KEYS || !entries.every(([k, v]) => KEY.test(k) && typeof v === 'string' && v.length <= MAX_VALUE) || !validSummary(input.summary))
        throw problem(400, 'Send {rev, keys, summary} with staffquest.* string values.');
      const row = db.prepare('SELECT rev, saved_at, keys FROM progress WHERE user_id = ?').get(user.id);
      // Another browser saved first: send the newer copy back so this one can merge instead of overwriting it.
      if (input.rev !== row.rev) return send(res, 409, {user: user.id, rev: row.rev, savedAt: row.saved_at, keys: JSON.parse(row.keys)});
      const savedAt = new Date().toISOString();
      db.prepare('UPDATE progress SET rev = rev + 1, saved_at = ?, keys = ?, summary = COALESCE(?, summary) WHERE user_id = ? AND rev = ?')
        .run(savedAt, JSON.stringify(keys), input.summary === undefined ? null : JSON.stringify(input.summary), user.id, row.rev);
      return send(res, 200, {rev: row.rev + 1, savedAt});
    }
    if (route === 'GET /api/users') { // the admin's team page
      requireUser(req, 'admin');
      const rows = db.prepare(`SELECT u.id, u.username, u.name, u.role, u.created_at, p.saved_at, p.summary FROM users u JOIN progress p ON p.user_id = u.id
        ORDER BY u.role = 'learner', u.name COLLATE NOCASE`).all();
      return send(res, 200, {maxLearners, users: rows.map(r => ({id: r.id, username: r.username, name: r.name, role: r.role, createdAt: r.created_at, savedAt: r.saved_at, summary: JSON.parse(r.summary)}))});
    }
    if (route === 'POST /api/users') { // the admin adds a learner and passes on a temporary password
      requireUser(req, 'admin');
      const input = await readJson(req), name = cleanName(input.name), username = String(input.username || '').trim();
      checkAccount({name, username});
      const password = temporaryPassword(), hash = await hashPassword(password);
      if (db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'learner'").get().n >= maxLearners) throw problem(409, 'All ' + maxLearners + ' learner places are taken.');
      const id = insertUser(db, {name, username, role: 'learner', hash});
      return send(res, 201, {user: {id, username, name, role: 'learner'}, password});
    }
    throw problem(404, 'Not found.');
  }

  async function serveFile(req, res, url) {
    let rel;
    try { rel = decodeURIComponent(url.pathname); } catch { throw problem(400, 'Bad path.'); }
    const file = path.resolve(DIST, '.' + (rel.endsWith('/') ? rel + 'index.html' : rel));
    if (file !== DIST && !file.startsWith(DIST + path.sep)) throw problem(404, 'Not found.');
    let stat;
    try { stat = await fs.stat(file); } catch { throw problem(404, 'Not found.'); }
    if (stat.isDirectory()) { res.writeHead(301, {location: url.pathname + '/'}); return res.end(); }
    let content = await fs.readFile(file);
    // Tell the app it is served with accounts, before any script runs. The static site never has this mark.
    if (file === path.join(DIST, 'index.html')) content = Buffer.from(content.toString('utf8').replace('<html lang="en">', '<html lang="en" data-storage="server">'));
    res.writeHead(200, {'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'content-length': content.length});
    res.end(req.method === 'HEAD' ? undefined : content);
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://local');
    for (const rule of HEADER_RULES) if (rule.match.test(url.pathname)) for (const {key, value} of rule.headers) res.setHeader(key, value);
    try {
      // A page on another site must not read or change progress through this browser.
      const hostname = (req.headers.host || '').replace(/:\d+$/, '').replace(/^\[|\]$/g, '');
      if (loopback && !['localhost', '127.0.0.1', '::1'].includes(hostname)) throw problem(403, 'Open StaffQuest at http://localhost.');
      const isApi = url.pathname.startsWith('/api/');
      if (!['GET', 'HEAD'].includes(req.method)) {
        if (!isApi) throw problem(405, 'Method not allowed.');
        if (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) throw problem(403, 'Cross-site requests are not allowed.');
        if (!/^application\/json\b/.test(req.headers['content-type'] || '')) throw problem(415, 'Send JSON.');
      }
      if (isApi) return await api(req, res, url);
      return await serveFile(req, res, url);
    } catch (error) {
      if (res.headersSent) return res.destroy();
      if (!error.status) console.error(error);
      send(res, error.status || 500, {error: error.status ? error.message : 'Something went wrong on the server.'});
    }
  });
  server.on('close', () => { try { db.close(); } catch { /* already closed */ } });
  return server;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const dataDir = process.env.STAFFQUEST_DATA ? path.resolve(process.env.STAFFQUEST_DATA) : path.join(here, 'data');
  const [command, username] = process.argv.slice(2);
  if (command) {
    const db = openDb(path.join(dataDir, 'staffquest.db'));
    const user = username && db.prepare('SELECT id, username, name FROM users WHERE username = ?').get(username);
    if (command === 'users') {
      const rows = db.prepare('SELECT u.username, u.name, u.role, p.saved_at FROM users u JOIN progress p ON p.user_id = u.id ORDER BY u.role, u.name').all();
      console.table(rows.map(r => ({username: r.username, name: r.name, role: r.role, 'last saved': r.saved_at || 'never'})));
    } else if (command === 'reset-password' && user) {
      const password = temporaryPassword();
      db.prepare('UPDATE users SET password = ? WHERE id = ?').run(await hashPassword(password), user.id);
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);
      console.log('New temporary password for ' + user.name + ' (' + user.username + '): ' + password + '\nThey can change it under their name → Account.');
    } else if (command === 'backup') {
      const file = path.join(dataDir, 'backups', 'staffquest-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.db');
      mkdirSync(path.dirname(file), {recursive: true});
      db.prepare('VACUUM INTO ?').run(file); // a consistent snapshot, even while people are saving
      console.log('Backup written to ' + file + '. To restore: stop the server and copy it over ' + path.join(dataDir, 'staffquest.db') + '.');
    } else if (command === 'remove-user' && user) {
      db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
      console.log('Removed ' + user.name + ' (' + user.username + ') and their progress.');
    } else {
      console.error(username && !user ? 'No user called ' + username + '.' : 'Usage: node daily-practice/server.mjs [users | reset-password <username> | remove-user <username> | backup]');
      process.exitCode = 1;
    }
    db.close();
  } else {
    const port = Number(process.env.PORT) || 8080, host = process.env.HOST || '127.0.0.1';
    const maxLearners = Number(process.env.STAFFQUEST_MAX_LEARNERS) || 5;
    createServer({dataDir, maxLearners, host}).listen(port, host, () => {
      const loopback = ['127.0.0.1', '::1', 'localhost'].includes(host);
      console.log('StaffQuest: http://' + (loopback ? 'localhost' : host === '0.0.0.0' ? '<this computer’s address>' : host) + ':' + port);
      console.log('Accounts and progress: ' + path.join(dataDir, 'staffquest.db') + ' (admin + up to ' + maxLearners + ' learners). Back up with: node daily-practice/server.mjs backup');
      if (!loopback) console.log('Shared on the network over plain HTTP: use it only on a network you trust.');
    });
  }
}
