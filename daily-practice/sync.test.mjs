import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import http from 'node:http';
import {spawnSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {createServer} from './server.mjs';

// Accounts and saved progress: the local server (server.mjs, SQLite) and the browser side (dist/sync.js).
const source = name => fs.readFileSync(new URL('./dist/' + name, import.meta.url), 'utf8');
const scripts = Array.from(source('index.html').matchAll(/<script defer src="([^"]+)"><\/script>/g), match => match[1]);
const PASSWORD = 'correct horse battery';

async function start(options = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'staffquest-data-'));
  const server = createServer({dataDir, ...options});
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  // An HTTP client with its own cookie jar, like one browser.
  const client = () => {
    const jar = {cookie: ''};
    const call = async (url, {method = 'GET', body, headers = {}} = {}) => {
      const res = await fetch(new URL(url, base), {method, body: body === undefined ? undefined : JSON.stringify(body),
        headers: {...(body === undefined ? {} : {'content-type': 'application/json'}), ...(jar.cookie ? {cookie: jar.cookie} : {}), ...headers}});
      for (const c of res.headers.getSetCookie()) jar.cookie = /Max-Age=0/.test(c) ? '' : c.split(';')[0];
      return res;
    };
    return Object.assign(call, {jar});
  };
  const db = () => new DatabaseSync(path.join(dataDir, 'staffquest.db'));
  return {server, base, dataDir, client, db, stop: () => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); })};
}

// A browser running sync.js: its own localStorage (and Storage prototype, which sync.js wraps) and cookie jar.
function browser(base, {confirm = () => true, online = () => true, stored = {}, cookie = '', hasProgress = () => false, summary} = {}) {
  class Storage {
    #m = new Map(Object.entries(stored));
    get length() { return this.#m.size; }
    key(i) { return [...this.#m.keys()][i] ?? null; }
    getItem(k) { return this.#m.has(k) ? this.#m.get(k) : null; }
    setItem(k, v) { this.#m.set(String(k), String(v)); }
    removeItem(k) { this.#m.delete(k); }
  }
  const localStorage = new Storage(), listeners = {}, timers = [], notices = [], jar = {cookie};
  const page = {reloads: 0, renders: 0, confirms: 0, timers, notices, listeners, jar};
  const sandbox = {
    console, Storage, localStorage, confirm: message => { page.confirms++; return confirm(message); },
    fetch: async (url, options = {}) => {
      if (!online()) throw new TypeError('Failed to fetch');
      const res = await fetch(new URL(url, base), {...options, headers: {...(options.headers || {}), ...(jar.cookie ? {cookie: jar.cookie} : {})}});
      for (const c of res.headers.getSetCookie()) jar.cookie = /Max-Age=0/.test(c) ? '' : c.split(';')[0];
      return res;
    },
    location: {protocol: 'http:', hash: '', reload() { page.reloads++; }},
    setTimeout: fn => timers.push(fn), clearTimeout() {},
    addEventListener: (name, fn) => (listeners[name] ||= []).push(fn),
    document: {visibilityState: 'visible', documentElement: {getAttribute: name => name === 'data-storage' ? 'server' : null}, addEventListener() {}}
  };
  vm.createContext(sandbox);
  vm.runInContext(source('sync.js'), sandbox);
  const S = sandbox.SQSync;
  S.connect({hasProgress, summary, render: () => { page.renders++; }, notify: message => notices.push(message)});
  const all = () => Object.fromEntries(Array.from({length: localStorage.length}, (_, i) => localStorage.key(i)).map(k => [k, localStorage.getItem(k)]));
  const keys = () => Object.fromEntries(Object.entries(all()).filter(([k]) => k.startsWith('staffquest.')));
  // What the page looks like after location.reload(): same storage and cookie, scripts run again.
  const reopen = (more = {}) => browser(base, {confirm, online, hasProgress, summary, ...more, stored: all(), cookie: jar.cookie});
  return Object.assign(page, {S, localStorage, sandbox, keys, reopen, ready: S.ready});
}

test('the server stores users, hashed passwords, sessions and one progress row per person', async () => {
  const h = await start();
  try {
    const admin = h.client();
    let res = await admin('api/session');
    assert.deepEqual(await res.json(), {storage: 'server', setup: true, maxLearners: 5, user: null});
    assert.equal((await admin('api/setup', {method: 'POST', body: {name: 'Kai', username: 'kai', password: 'short'}})).status, 400);
    res = await admin('api/setup', {method: 'POST', body: {name: 'Kai', username: 'kai', password: PASSWORD}});
    assert.equal(res.status, 201);
    assert.match(admin.jar.cookie, /^sq_session=/);
    assert.equal((await (await admin('api/session')).json()).user.role, 'admin');
    assert.equal((await h.client()('api/setup', {method: 'POST', body: {name: 'Eve', username: 'eve', password: PASSWORD}})).status, 409, 'setup runs once');

    const temps = {};
    for (const [name, username] of [['Asha', 'asha'], ['Ben', 'ben'], ['Chen', 'chen'], ['Dee', 'dee'], ['Eli', 'eli']]) {
      res = await admin('api/users', {method: 'POST', body: {name, username}});
      assert.equal(res.status, 201, username);
      temps[username] = (await res.json()).password;
    }
    res = await admin('api/users', {method: 'POST', body: {name: 'Fay', username: 'fay'}});
    assert.equal(res.status, 409); assert.match((await res.json()).error, /All 5 learner places/);
    assert.equal((await admin('api/users', {method: 'POST', body: {name: 'Asha 2', username: 'ASHA'}})).status, 409, 'usernames are unique, ignoring case');
    assert.equal((await admin('api/users', {method: 'POST', body: {name: 'X', username: 'bad name!'}})).status, 400);

    const db = h.db();
    for (const row of db.prepare('SELECT username, password FROM users').all()) {
      assert.match(row.password, /^scrypt\$/);
      assert.ok(!row.password.includes(temps[row.username] || PASSWORD), 'passwords are never stored');
    }
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM progress').get().n, 6, 'every account has a progress row');
    assert.ok(db.prepare('SELECT token FROM sessions').all().every(r => /^[0-9a-f]{64}$/.test(r.token)), 'sessions store a hash of the cookie, not the cookie');

    const asha = h.client();
    assert.equal((await asha('api/login', {method: 'POST', body: {username: 'asha', password: 'wrong password'}})).status, 401);
    assert.equal((await asha('api/progress')).status, 401);
    res = await asha('api/login', {method: 'POST', body: {username: 'Asha', password: temps.asha}});
    assert.equal(res.status, 200);
    assert.equal((await asha('api/users')).status, 403, 'learners cannot see the team');
    res = await asha('api/progress', {method: 'PUT', body: {rev: 0, keys: {'staffquest.review.v1': '{}'}, summary: {xp: 30, missions: [2, 120], rank: 'Intern'}}});
    assert.equal((await res.json()).rev, 1);
    res = await asha('api/progress', {method: 'PUT', body: {rev: 0, keys: {}}});
    assert.equal(res.status, 409, 'a stale revision cannot overwrite newer progress');
    assert.deepEqual((await res.json()).keys, {'staffquest.review.v1': '{}'}, 'the conflict returns the newer copy to merge');
    for (const body of [{rev: 1, keys: {'other.key': 'x'}}, {rev: 1, keys: {'staffquest.x': 5}}, {rev: 1, keys: {}, summary: {xp: 'x'.repeat(50)}}, {rev: -1, keys: {}}])
      assert.equal((await asha('api/progress', {method: 'PUT', body})).status, 400, JSON.stringify(body));
    const team = (await (await admin('api/users')).json()).users;
    assert.deepEqual(team.find(u => u.username === 'asha').summary, {xp: 30, missions: [2, 120], rank: 'Intern'});
    assert.equal(team[0].role, 'admin');

    // Changing a password signs out the person's other browsers; signing out ends the session on the server.
    const ashaPhone = h.client();
    await ashaPhone('api/login', {method: 'POST', body: {username: 'asha', password: temps.asha}});
    assert.equal((await asha('api/password', {method: 'POST', body: {current: 'nope nope', password: 'new password 1'}})).status, 403);
    assert.equal((await asha('api/password', {method: 'POST', body: {current: temps.asha, password: 'new password 1'}})).status, 200);
    assert.equal((await ashaPhone('api/progress')).status, 401);
    assert.equal((await asha('api/progress')).status, 200);
    const kept = asha.jar.cookie;
    await asha('api/logout', {method: 'POST', body: {}});
    assert.equal(asha.jar.cookie, '');
    assert.equal((await h.client()('api/progress', {headers: {cookie: kept}})).status, 401, 'an old cookie no longer works');
    db.close();
  } finally { await h.stop(); }
});

test('sign-in is rate limited, and the server refuses cross-site writes, foreign host names and paths outside the hub', async () => {
  const h = await start();
  try {
    const c = h.client();
    await c('api/setup', {method: 'POST', body: {name: 'Kai', username: 'kai', password: PASSWORD}});
    const guess = h.client();
    for (let i = 0; i < 5; i++) assert.equal((await guess('api/login', {method: 'POST', body: {username: 'kai', password: 'guess ' + i}})).status, 401);
    assert.equal((await guess('api/login', {method: 'POST', body: {username: 'kai', password: PASSWORD}})).status, 429, 'locked for a few minutes, even with the right password');
    assert.equal((await c('api/users', {method: 'POST', body: {name: 'A', username: 'aa'}, headers: {origin: 'https://evil.example'}})).status, 403);
    assert.equal((await c('api/login', {method: 'POST', headers: {'content-type': 'text/plain'}})).status, 415, 'simple cross-site form posts are not JSON');
    assert.match((await fetch(h.base + 'api/session', {method: 'POST', headers: {'content-type': 'application/json'}, body: '{}'}).then(r => r.status)).toString(), /404/);
    const rebind = await new Promise((resolve, reject) => http.get(h.base + 'api/session', {headers: {host: 'evil.example:' + new URL(h.base).port}}, res => { res.resume(); resolve(res.statusCode); }).on('error', reject));
    assert.equal(rebind, 403, 'DNS rebinding: only localhost names are served on loopback');

    const page = await fetch(h.base);
    const vercel = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
    assert.equal(page.headers.get('content-security-policy'), vercel.headers[0].headers.find(x => x.key === 'Content-Security-Policy').value);
    const served = await page.text();
    assert.match(served, /<html lang="en" data-storage="server">/, 'the served page says accounts are on');
    assert.doesNotMatch(source('index.html'), /data-storage/, 'the static site never has the mark');
    const cookie = (await fetch(h.base + 'api/login', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({username: 'kai', password: PASSWORD})})).headers.get('set-cookie') || '';
    assert.ok(!cookie || /HttpOnly; SameSite=Strict/.test(cookie));
    for (const p of ['%2e%2e/vercel.json', '..%2Fvercel.json', '../server.mjs', '..%2Fdata%2Fstaffquest.db']) assert.equal((await fetch(h.base + p)).status, 404, p);
    const dir = await fetch(h.base + 'guides', {redirect: 'manual'});
    assert.equal(dir.status, 301); assert.equal(dir.headers.get('location'), '/guides/');
    assert.equal((await fetch(h.base + 'index.html', {method: 'DELETE'})).status, 405);
  } finally { await h.stop(); }
});

test('the command line lists users, resets a forgotten password and removes an account', async () => {
  const h = await start();
  try {
    const admin = h.client();
    await admin('api/setup', {method: 'POST', body: {name: 'Kai', username: 'kai', password: PASSWORD}});
    const temp = (await (await admin('api/users', {method: 'POST', body: {name: 'Asha', username: 'asha'}})).json()).password;
    const asha = h.client();
    await asha('api/login', {method: 'POST', body: {username: 'asha', password: temp}});
    await h.stop();
    const cli = (...args) => spawnSync(process.execPath, ['--no-warnings', new URL('./server.mjs', import.meta.url).pathname, ...args], {env: {...process.env, STAFFQUEST_DATA: h.dataDir}, encoding: 'utf8'});
    assert.match(cli('users').stdout, /asha[\s\S]*learner/);
    const reset = cli('reset-password', 'asha');
    const fresh = reset.stdout.match(/password for Asha \(asha\): (\S+)/)[1];
    assert.notEqual(fresh, temp);
    assert.equal(cli('reset-password', 'nobody').status, 1);
    const again = await start({dataDir: h.dataDir});
    try {
      assert.equal((await again.client()('api/progress', {headers: {cookie: asha.jar.cookie}})).status, 401, 'a reset signs the person out everywhere');
      const c = again.client();
      assert.equal((await c('api/login', {method: 'POST', body: {username: 'asha', password: temp}})).status, 401);
      assert.equal((await c('api/login', {method: 'POST', body: {username: 'asha', password: fresh}})).status, 200);
    } finally { await again.stop(); }
    const backup = cli('backup').stdout.match(/Backup written to (\S+\.db)/)[1];
    const copy = new DatabaseSync(backup);
    assert.equal(copy.prepare('SELECT COUNT(*) AS n FROM users').get().n, 2, 'the backup is a complete database');
    copy.close();
    assert.match(cli('remove-user', 'asha').stdout, /Removed Asha/);
    const db = h.db();
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM progress').get().n, 1, 'their progress goes with them');
    db.close();
  } finally { await h.stop().catch(() => {}); }
});

test('on the static site and on file:// the browser keeps progress locally and asks nothing', async () => {
  let asked = false;
  for (const protocol of ['https:', 'file:']) {
    const sandbox = {console, localStorage: {getItem: () => null, setItem() {}}, Storage: class {}, location: {protocol, hash: ''}, setTimeout() {}, clearTimeout() {}, addEventListener() {},
      document: {documentElement: {getAttribute: () => null}}, fetch: () => { asked = true; }};
    vm.createContext(sandbox); vm.runInContext(source('sync.js'), sandbox);
    await sandbox.SQSync.ready;
    assert.equal(sandbox.SQSync.active(), false); assert.equal(sandbox.SQSync.locked(), false); assert.equal(sandbox.SQSync.chip(), '');
    assert.match(sandbox.SQSync.render(), /node daily-practice\/server\.mjs/);
  }
  assert.equal(asked, false, 'no request without the server’s mark');
});

test('first run creates the admin, who adds learners and follows their progress; learners see only their own', async () => {
  const h = await start();
  try {
    const kai = browser(h.base, {summary: () => ({xp: 0, missions: [0, 120]})}); await kai.ready;
    assert.equal(kai.S.locked(), true);
    assert.match(kai.S.render(), /Set up StaffQuest[\s\S]*data-sync-form="setup"/);
    await kai.S.createAdmin('Kai Lead', 'kai', PASSWORD);
    assert.equal(kai.S.locked(), false); assert.equal(kai.S.account().role, 'admin');
    assert.equal(kai.reloads, 0, 'a new account keeps what this browser already has');
    assert.match(kai.S.chip(), /Kai Lead · Team/);

    const made = await kai.S.addLearner('Asha', 'asha');
    assert.match(made.password, /^[A-Za-z0-9_-]{12}$/);
    const page = kai.S.render();
    assert.match(page, /Asha can sign in now[\s\S]*<code>asha<\/code>/);
    assert.ok(page.includes('<code>' + made.password + '</code>'), 'the temporary password is shown once to pass on');
    assert.match(page, /4 of 5 learner places left/);
    await assert.rejects(kai.S.addLearner('Asha again', 'asha'), /taken/);

    const asha = browser(h.base, {summary: () => ({xp: 25, rank: 'Intern', streak: 2, missions: [1, 120], oncall: [1, 11]})}); await asha.ready;
    assert.match(asha.S.render(), /<h1>Sign in<\/h1>/);
    await assert.rejects(asha.S.login('asha', 'wrong password'), /Wrong username or password/);
    await asha.S.login('asha', made.password);
    assert.equal(asha.S.account().name, 'Asha'); assert.equal(asha.sandbox.location.hash, 'today');
    asha.localStorage.setItem('staffquest.oncall.v1', '{"runs":{"friday-deploy":{}}}');
    assert.deepEqual([...asha.S.user().dirty], ['staffquest.oncall.v1']);
    assert.ok(asha.timers.length > 0, 'a save is scheduled after each change');
    await asha.S.save();
    assert.equal(asha.S.user().dirty.length, 0);
    assert.equal(asha.S.label(), 'Saved to your account');
    asha.localStorage.setItem('staffquest.oncall.v1', '{"runs":{"friday-deploy":{}}}');
    asha.localStorage.setItem('other.app', 'x');
    assert.equal(asha.S.user().dirty.length, 0, 'same values and other apps’ keys are not changes');

    const team = await kai.S.loadTeam();
    const row = team.find(u => u.username === 'asha');
    assert.deepEqual(row.summary, {xp: 25, rank: 'Intern', streak: 2, missions: [1, 120], oncall: [1, 11]});
    const table = kai.S.render();
    assert.match(table, /Team progress[\s\S]*<strong>Asha<\/strong>[\s\S]*1<span class="muted">\/120<\/span>[\s\S]*1<span class="muted">\/11<\/span>[\s\S]*<strong>25<\/strong>/);
    assert.match(table, /Intern · 2-day streak/);
    await assert.rejects(asha.S.loadTeam(), /Only the admin/);
    assert.doesNotMatch(asha.S.render(), /Team progress/);
    assert.match(asha.S.render(), /data-sync-form="password"/);
    await asha.S.changePassword(made.password, 'my own password');
    assert.match(asha.notices.at(-1), /Password changed/);
  } finally { await h.stop(); }
});

test('signing out saves first and leaves nothing behind; signing in elsewhere picks up where the learner left off', async () => {
  const h = await start();
  try {
    const admin = h.client();
    await admin('api/setup', {method: 'POST', body: {name: 'Kai', username: 'kai', password: PASSWORD}});
    const temp = (await (await admin('api/users', {method: 'POST', body: {name: 'Asha', username: 'asha'}})).json()).password;
    const laptop = browser(h.base); await laptop.ready; await laptop.S.login('asha', temp);
    laptop.localStorage.setItem('staffquest.review.v1', 'reviews');
    laptop.localStorage.setItem('staffquest.theme', 'light');
    await laptop.S.logout(); // the change was still waiting to be saved
    assert.deepEqual(laptop.keys(), {}, 'a shared computer keeps nothing of Asha’s');
    assert.equal(laptop.S.user(), null); assert.equal(laptop.reloads, 1); assert.equal(laptop.jar.cookie, '');

    const desk = browser(h.base); await desk.ready;
    await desk.S.login('asha', temp);
    assert.equal(desk.reloads, 1, 'saved progress is loaded, then the page reloads so every module reads it');
    assert.deepEqual(desk.keys(), {'staffquest.review.v1': 'reviews', 'staffquest.theme': 'light'});
    const after = desk.reopen(); await after.ready;
    assert.equal(after.reloads, 0, 'after the reload nothing more to load');
    assert.equal(after.S.account().username, 'asha');

    // A newer copy saved on another browser is loaded when the page opens or the tab comes back.
    const phone = browser(h.base); await phone.ready; await phone.S.login('asha', temp);
    const phoneAfter = phone.reopen(); await phoneAfter.ready;
    phoneAfter.localStorage.setItem('staffquest.signals.v1', 'graphs'); await phoneAfter.S.save();
    await after.S.refresh();
    assert.equal(after.localStorage.getItem('staffquest.signals.v1'), 'graphs');
    assert.equal(after.reloads, 1);
  } finally { await h.stop(); }
});

test('two browsers that both changed progress merge key by key instead of overwriting each other', async () => {
  const h = await start();
  try {
    const admin = h.client();
    await admin('api/setup', {method: 'POST', body: {name: 'Kai', username: 'kai', password: PASSWORD}});
    const temp = (await (await admin('api/users', {method: 'POST', body: {name: 'Asha', username: 'asha'}})).json()).password;
    const one = browser(h.base); await one.ready; await one.S.login('asha', temp);
    const two = browser(h.base); await two.ready; await two.S.login('asha', temp);
    const a = one.reopen(), b = two.reopen(); await a.ready; await b.ready;
    a.localStorage.setItem('staffquest.oncall.v1', 'A'); await a.S.save();
    b.localStorage.setItem('staffquest.review.v1', 'B');
    await b.S.save(); // 409: the server moved on since b loaded
    assert.equal(b.localStorage.getItem('staffquest.oncall.v1'), 'A', 'b keeps a’s change');
    assert.equal(b.localStorage.getItem('staffquest.review.v1'), 'B', 'and its own unsaved change');
    assert.equal(b.reloads, 1, 'and reloads so its modules read the merge');
    await b.S.save();
    const asha = admin; await asha('api/logout', {method: 'POST', body: {}});
    await asha('api/login', {method: 'POST', body: {username: 'asha', password: temp}});
    const keys = (await (await asha('api/progress')).json()).keys;
    assert.equal(keys['staffquest.oncall.v1'], 'A'); assert.equal(keys['staffquest.review.v1'], 'B');
  } finally { await h.stop(); }
});

test('offline, expired sessions and a second person on the same browser never lose work silently', async () => {
  const h = await start();
  try {
    const admin = h.client();
    await admin('api/setup', {method: 'POST', body: {name: 'Kai', username: 'kai', password: PASSWORD}});
    const tA = (await (await admin('api/users', {method: 'POST', body: {name: 'Asha', username: 'asha'}})).json()).password;
    const tB = (await (await admin('api/users', {method: 'POST', body: {name: 'Ben', username: 'ben'}})).json()).password;
    let online = true, answer = false;
    const first = browser(h.base, {online: () => online, confirm: () => answer}); await first.ready; await first.S.login('asha', tA);
    const a = first.reopen(); await a.ready;

    a.localStorage.setItem('staffquest.review.v1', 'offline work');
    online = false;
    await a.S.save();
    assert.equal(a.S.label(), 'Server offline · kept in this browser');
    assert.equal(await a.S.logout(), false, 'signing out with unsaved work asks first');
    assert.equal(a.localStorage.getItem('staffquest.review.v1'), 'offline work');
    online = true;
    await a.S.save();
    assert.equal(a.S.user().dirty.length, 0);

    // The session ends elsewhere (password reset, sign-out on another tab): unsaved work waits for the next sign-in.
    const other = h.client();
    await other('api/logout', {method: 'POST', body: {}, headers: {cookie: a.jar.cookie}});
    a.localStorage.setItem('staffquest.review.v1', 'after expiry');
    await a.S.save();
    assert.equal(a.S.locked(), true, 'the sign-in page comes back');
    assert.deepEqual([...a.S.user().dirty], ['staffquest.review.v1']);

    // Ben signs in on the same browser while Asha’s change is unsaved: he is asked, and saying no keeps it.
    await a.S.login('ben', tB);
    assert.equal(a.confirms, 2);
    assert.equal(a.S.account(), null, 'declined: Ben is signed out again');
    assert.equal(a.localStorage.getItem('staffquest.review.v1'), 'after expiry');
    await a.S.login('asha', tA);
    assert.equal(a.S.user().dirty.length, 0, 'Asha signs back in and her change is saved');
    await admin('api/logout', {method: 'POST', body: {}});
    await admin('api/login', {method: 'POST', body: {username: 'asha', password: tA}});
    assert.equal((await (await admin('api/progress')).json()).keys['staffquest.review.v1'], 'after expiry');

    // Another tab signed out: this tab reloads instead of saving stale progress.
    a.localStorage.removeItem('staffquest-sync');
    a.listeners.storage.forEach(fn => fn({key: 'staffquest-sync'}));
    assert.equal(a.reloads, 1);
  } finally { await h.stop(); }
});

test('the app shows only the sign-in page when signed out, then the learner chip, and saves its summary for the team page', async () => {
  const h = await start();
  try {
    function app(cookie) {
      class Storage { #m = new Map(); get length() { return this.#m.size; } key(i) { return [...this.#m.keys()][i] ?? null; } getItem(k) { return this.#m.get(k) ?? null; } setItem(k, v) { this.#m.set(k, String(v)); } removeItem(k) { this.#m.delete(k); } }
      const events = {}, jar = {cookie};
      const element = () => ({innerHTML: '', textContent: '', value: '', dataset: {}, classList: {add() {}, remove() {}}, addEventListener() {}, focus() {}, scrollIntoView() {}, append() {}, remove() {}, click() {}});
      const root = element(); root.addEventListener = (name, fn) => { events[name] = fn; };
      const sandbox = {console, Date, JSON, Blob, Storage, localStorage: new Storage(), URL, setTimeout: () => 1, clearTimeout() {}, confirm: () => true, scrollTo() {},
        fetch: async (url, options = {}) => { const res = await fetch(new URL(url, h.base), {...options, headers: {...(options.headers || {}), ...(jar.cookie ? {cookie: jar.cookie} : {})}}); return res; },
        location: {protocol: 'http:', hash: '', reload() {}}, addEventListener() {},
        document: {getElementById: id => id === 'app' ? root : element(), querySelector: () => null, createElement: element, body: {append() {}}, addEventListener() {}, visibilityState: 'visible',
          documentElement: {getAttribute: name => ({'data-storage': 'server', 'data-theme': 'dark'})[name] ?? null}}};
      sandbox.window = sandbox; vm.createContext(sandbox);
      for (const name of scripts) vm.runInContext(source(name), sandbox);
      return {sandbox, root, events, settled: sandbox.SQSync.ready.then(() => new Promise(resolve => setImmediate(resolve)))};
    }
    const out = app(''); await out.settled;
    assert.match(out.root.innerHTML, /Set up StaffQuest/);
    assert.doesNotMatch(out.root.innerHTML, /Main navigation/, 'nothing of the app is shown before sign-in');

    const kai = h.client();
    await kai('api/setup', {method: 'POST', body: {name: 'Kai', username: 'kai', password: PASSWORD}});
    const inside = app(kai.jar.cookie); await inside.settled;
    assert.match(inside.root.innerHTML, /Main navigation/);
    assert.match(inside.root.innerHTML, /class="chip learner" data-view="account"[^>]*>.*Kai · Team<\/button>/);
    assert.match(inside.root.innerHTML, /Saved to your account|Saving…/);
    await inside.sandbox.SQSync.save();
    const me = (await (await kai('api/users')).json()).users[0];
    assert.deepEqual(me.summary.missions, [0, 120]);
    assert.deepEqual(me.summary.oncall, [0, inside.sandbox.SQOncall.shifts.length]);
    assert.deepEqual(me.summary.ready, [0, 12]);
    assert.equal(me.summary.rank, 'Intern');
    inside.events.click({target: {closest: () => ({dataset: {view: 'account'}})}});
    assert.match(inside.root.innerHTML, /<h1>Kai<\/h1>[\s\S]*Sign out/);
  } finally { await h.stop(); }
});
