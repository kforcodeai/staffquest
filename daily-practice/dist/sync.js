/* Accounts and saved progress. When daily-practice/server.mjs serves the hub it marks <html data-storage="server">:
   people sign in, and each person's progress is saved in the server's SQLite file. localStorage stays the working
   copy, and every module reads and writes it exactly as before. This script copies each 'staffquest.*' key to the
   signed-in person's row, loads their row when they sign in, and clears the browser when they sign out.
   The static site and file:// pages never have the mark, so there this script does nothing. */
(function (root) {
  'use strict';
  const META = 'staffquest-sync', PREFIX = 'staffquest.', DELAY = 500, RETRY = 10000, KEEPALIVE_MAX = 20000; // characters: keepalive bodies must stay under 64 KB
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let store = null;
  try { store = root.localStorage; } catch { store = null; }
  const html = root.document && root.document.documentElement;
  const possible = !!(store && root.Storage && typeof root.fetch === 'function' && html && html.getAttribute && html.getAttribute('data-storage') === 'server');
  let account = null, setup = false, maxLearners = 5, known = false, reachable = true, phase = 'saved', problem = '';
  let timer = null, applying = false, pushing = null, again = false, me = null, app = {};
  let team = null, teamAt = 0, created = null;

  const tracked = key => typeof key === 'string' && key.startsWith(PREFIX);
  // Whose progress this browser holds, the server revision it last matched, and the keys changed since then.
  function meta() {
    try {
      const m = JSON.parse(store.getItem(META));
      return m && Number.isInteger(m.user) ? {user: m.user, name: String(m.name || ''), rev: Number(m.rev) || 0, dirty: Array.isArray(m.dirty) ? m.dirty.filter(tracked) : []} : null;
    } catch { return null; }
  }
  function writeMeta(m) { try { if (m) store.setItem(META, JSON.stringify(m)); else store.removeItem(META); } catch { /* storage full: the next save retries */ } }
  function local() {
    const keys = {};
    for (let i = 0; i < store.length; i++) { const key = store.key(i); if (tracked(key)) keys[key] = store.getItem(key); }
    return keys;
  }
  function apply(keys) {
    applying = true;
    try {
      Object.keys(local()).forEach(key => { if (!(key in keys)) store.removeItem(key); });
      Object.entries(keys).forEach(([key, value]) => store.setItem(key, value));
    } finally { applying = false; }
  }
  const call = (url, method = 'GET', body) => root.fetch(url, method === 'GET' ? {cache: 'no-store'} : {method, headers: {'content-type': 'application/json'}, body: JSON.stringify(body || {})});
  async function reason(res) { try { return (await res.json()).error || 'Server error ' + res.status + '.'; } catch { return 'Server error ' + res.status + '.'; } }
  async function data(res) { if (res.ok) return res.json(); throw new Error(await reason(res)); }
  function status(next) { phase = next; if (app.status) app.status(); }
  const rerender = () => { if (app.render) app.render(); };
  function summary() { try { return app.summary ? app.summary() : undefined; } catch { return undefined; } }

  // Notice every write to localStorage, whichever module makes it.
  if (possible) {
    const proto = root.Storage.prototype, setItem = proto.setItem, removeItem = proto.removeItem;
    proto.setItem = function (key, value) {
      const before = this === store ? this.getItem(key) : null;
      setItem.call(this, key, value);
      if (this === store && before !== String(value)) changed(key);
    };
    proto.removeItem = function (key) {
      const had = this === store && this.getItem(key) !== null;
      removeItem.call(this, key);
      if (had) changed(key);
    };
  }
  function changed(key) {
    if (applying || !tracked(key)) return;
    const m = meta();
    if (!m) return; // nobody signed in: nothing to save to
    if (!m.dirty.includes(key)) { m.dirty.push(key); writeMeta(m); }
    schedule(DELAY);
  }
  function schedule(ms) { if (!possible) return; clearTimeout(timer); timer = setTimeout(() => { save(); }, ms); }
  function lostSession() { account = null; status('saved'); rerender(); } // signed out elsewhere or expired: unsaved keys wait for the next sign-in

  // Send this browser's copy to the signed-in person's row. One save at a time; a change during a save queues another.
  function save(options = {}) {
    if (pushing) { again = true; return pushing; }
    const m = meta();
    if (!possible || !account || !m || m.user !== account.id) return Promise.resolve(false);
    if (!m.dirty.length) { status('saved'); return Promise.resolve(true); }
    pushing = push(m, options).finally(() => { pushing = null; if (again) { again = false; schedule(DELAY); } });
    return pushing;
  }
  async function push(m, {keepalive = false} = {}) {
    status('saving');
    const keys = local(), body = JSON.stringify({rev: m.rev, keys, summary: summary()});
    let res;
    try { res = await root.fetch('api/progress', {method: 'PUT', headers: {'content-type': 'application/json'}, body, keepalive: keepalive && body.length < KEEPALIVE_MAX}); }
    catch { status('offline'); schedule(RETRY); return false; }
    if (res.status === 401) { lostSession(); return false; }
    if (res.status === 409) return merge(await res.json());
    if (res.status >= 500) { status('offline'); schedule(RETRY); return false; }
    if (!res.ok) { problem = await reason(res); status('error'); return false; } // retrying won't help: say why
    const out = await res.json(), now = meta();
    if (!now || now.user !== m.user) return false;
    now.rev = out.rev;
    now.dirty = now.dirty.filter(key => store.getItem(key) !== (key in keys ? keys[key] : null)); // changed again while saving
    writeMeta(now);
    if (now.dirty.length) { status('saving'); schedule(DELAY); } else status('saved');
    return true;
  }
  // Another browser saved this person's progress since this one last did. Keep that copy, put this browser's
  // unsaved changes on top key by key, and reload if the page's copy changed so every module reads the merge.
  function merge(doc) {
    const m = meta();
    if (!m || !doc || doc.user !== m.user) return false;
    const mine = local(), merged = {...doc.keys};
    m.dirty.forEach(key => { if (key in mine) merged[key] = mine[key]; else delete merged[key]; });
    const differs = (a, b) => Object.keys({...a, ...b}).some(key => a[key] !== b[key]);
    const pageChanged = differs(mine, merged), serverChanged = differs(doc.keys, merged);
    if (pageChanged) apply(merged);
    writeMeta({...m, rev: doc.rev, dirty: serverChanged ? m.dirty : []});
    if (pageChanged) { root.location.reload(); return false; }
    if (serverChanged) schedule(0); else status('saved');
    return !serverChanged;
  }
  // When the tab opens or comes back: send unsaved changes, or load a newer copy saved from another browser.
  async function refresh() {
    const m = meta();
    if (!account || !m || m.user !== account.id || pushing) return;
    if (m.dirty.length) { await save(); return; }
    let res;
    try { res = await call('api/progress'); } catch { status('offline'); return; }
    if (res.status === 401) { lostSession(); return; }
    if (!res.ok) { status('offline'); return; }
    const doc = await res.json(), now = meta();
    if (!now || now.user !== m.user) return;
    if (now.dirty.length) { await save(); return; } // changed while asking: saving merges
    if (doc.rev > now.rev) { apply(doc.keys); writeMeta({...now, rev: doc.rev, dirty: []}); root.location.reload(); return; }
    if (doc.rev < now.rev) { writeMeta({...now, rev: doc.rev, dirty: Object.keys(local())}); await save(); return; } // the database went back (restored): this copy is newer
    status('saved');
  }
  // Make this browser hold the signed-in person's progress.
  async function settle() {
    const m = meta();
    me = account.id;
    if (m && m.user === account.id) { await refresh(); return; }
    const doc = await data(await call('api/progress'));
    if (m && m.dirty.length && !root.confirm((m.name || 'Someone') + ' has unsaved changes in this browser. Signing in as ' + account.name + ' discards them. Continue?')) return signOutOnly();
    if (!m && doc.rev === 0) { // a new account keeps the progress already in this browser
      writeMeta({user: account.id, name: account.name, rev: 0, dirty: Object.keys(local())});
      await push(meta()); // save now, even with nothing yet, so the team page shows this person from the start
      return;
    }
    if (!m && app.hasProgress && app.hasProgress() && !root.confirm('This browser has progress that isn’t saved to an account. Replace it with ' + account.name + '’s saved progress? Export a backup first if you want to keep it.')) return signOutOnly();
    apply(doc.keys);
    writeMeta({user: account.id, name: account.name, rev: doc.rev, dirty: []});
    root.location.reload();
  }
  async function signOutOnly() {
    try { await call('api/logout', 'POST'); } catch { /* the cookie expires on its own */ }
    account = null; me = (meta() || {}).user ?? null;
    rerender();
  }
  async function loadSession() {
    let info;
    try { info = await data(await call('api/session')); } catch (error) { reachable = false; known = true; throw error; }
    reachable = true; known = true;
    account = info.user || null; setup = !!info.setup; maxLearners = Number(info.maxLearners) || 5;
  }
  async function recheck() {
    const before = account && account.id;
    try { await loadSession(); } catch { status('offline'); return; }
    if (account) await settle();
    if ((account && account.id) !== before) rerender();
  }
  async function start() {
    if (!possible) return;
    root.addEventListener('storage', event => { if (event.key === META && ((meta() || {}).user ?? null) !== me) root.location.reload(); }); // another tab signed in or out
    root.addEventListener('pagehide', () => { save({keepalive: true}); });
    if (root.document.addEventListener) {
      root.document.addEventListener('visibilitychange', () => { if (root.document.visibilityState === 'hidden') save({keepalive: true}); else recheck(); });
      root.document.addEventListener('submit', event => { const form = event.target; if (form && form.dataset && form.dataset.syncForm) { event.preventDefault(); submit(form.dataset.syncForm, form); } });
    }
    me = (meta() || {}).user ?? null;
    try { await loadSession(); } catch { status('offline'); return; } // keep working from this browser; recheck later
    if (account) { try { await settle(); } catch { status('offline'); } }
  }
  const ready = start();

  async function login(username, password) {
    const out = await data(await call('api/login', 'POST', {username, password}));
    account = out.user; setup = false;
    await settle();
    if (account) { root.location.hash = 'today'; rerender(); }
  }
  async function createAdmin(name, username, password) {
    const out = await data(await call('api/setup', 'POST', {name, username, password}));
    account = out.user; setup = false;
    await settle();
    if (account) { root.location.hash = 'account'; rerender(); }
  }
  // Save first, then leave nothing of this person's progress in the browser.
  async function logout() {
    const m = meta();
    if (m && account && m.user === account.id && m.dirty.length) {
      if (pushing) await pushing;
      const now = meta();
      if (now && now.dirty.length) await push(now);
    }
    const left = meta();
    if (left && left.dirty.length && !root.confirm('Your latest changes couldn’t be saved to the server. Sign out anyway and lose them?')) return false;
    try { await call('api/logout', 'POST'); } catch { /* the cookie expires on its own */ }
    apply({}); writeMeta(null); account = null; me = null; team = null; created = null;
    root.location.hash = 'today';
    root.location.reload();
    return true;
  }
  async function changePassword(current, password) {
    await data(await call('api/password', 'POST', {current, password}));
    if (app.notify) app.notify('Password changed. Any other browsers were signed out.');
  }
  async function loadTeam() {
    teamAt = Date.now();
    const out = await data(await call('api/users'));
    team = out.users; maxLearners = Number(out.maxLearners) || maxLearners;
    rerender();
    return team;
  }
  async function addLearner(name, username) {
    const out = await data(await call('api/users', 'POST', {name, username}));
    created = {name: out.user.name, username: out.user.username, password: out.password};
    await loadTeam();
    return created;
  }

  function label() {
    if (!account) return reachable ? 'Signed out · kept in this browser' : 'Server offline · kept in this browser';
    return {saving: 'Saving…', offline: 'Server offline · kept in this browser', error: 'Not saved: ' + problem}[phase] || 'Saved to your account';
  }
  function chip() {
    if (!possible || !account) return '';
    return '<button class="chip learner" data-view="account" title="Your account' + (account.role === 'admin' ? ' and team' : '') + '"><span class="learner-dot" aria-hidden="true">' + esc(account.name.slice(0, 1).toUpperCase()) + '</span>' + esc(account.name) + (account.role === 'admin' ? ' · Team' : '') + '</button>';
  }
  const field = (text, id, type, auto) => '<label class="field" for="' + id + '">' + text + '</label><input id="' + id + '" name="' + id + '" type="' + type + '" autocomplete="' + auto + '" required' + (type === 'password' ? ' minlength="8" maxlength="200"' : ' maxlength="40"') + '>';
  const formEnd = button => '<p class="form-error" role="alert"></p><button class="btn primary" type="submit">' + button + '</button>';
  function gate() {
    return '<main class="auth" id="main" tabindex="-1"><div class="card auth-card"><div class="brand"><span class="brand-mark">SQ</span>StaffQuest</div>' +
      (setup
        ? '<h1>Set up StaffQuest</h1><p class="muted">Create the admin account first. Then add up to ' + maxLearners + ' learners and follow everyone’s progress on the Team page. Your own practice is saved too.</p>' +
          '<form class="auth-form" data-sync-form="setup">' + field('Your name', 'sq-name', 'text', 'name') + field('Username', 'sq-username', 'text', 'username') + field('Password (8 or more characters)', 'sq-password', 'password', 'new-password') + formEnd('Create admin account') + '</form>'
        : '<h1>Sign in</h1><p class="muted">Your progress is saved to your account on this StaffQuest server, so you can carry on from any browser that opens it.</p>' +
          '<form class="auth-form" data-sync-form="login">' + field('Username', 'sq-username', 'text', 'username') + field('Password', 'sq-password', 'password', 'current-password') + formEnd('Sign in') + '</form>' +
          '<p class="small muted">Forgot your password? Ask your admin for a new one.</p>') +
      '</div></main>';
  }
  function ago(iso) {
    if (!iso) return 'Never';
    const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (min < 2) return 'Just now';
    if (min < 60) return min + ' min ago';
    if (min < 36 * 60) return Math.round(min / 60) + ' h ago';
    return new Date(iso).toLocaleDateString(undefined, {day: 'numeric', month: 'short'});
  }
  function teamSection() {
    if (!team && Date.now() - teamAt > 3000) loadTeam().catch(error => { if (app.notify) app.notify(error.message); });
    const pair = v => Array.isArray(v) ? v[0] + '<span class="muted">/' + v[1] + '</span>' : '<span class="muted">—</span>';
    const learners = team ? team.filter(u => u.role === 'learner').length : 0;
    const rows = (team || []).map(u => {
      const s = u.summary || {};
      return '<tr><th scope="row"><strong>' + esc(u.name) + '</strong><span class="small muted">@' + esc(u.username) + (u.role === 'admin' ? ' · admin' : '') + '</span></th><td>' + esc(ago(u.savedAt)) + '</td>' +
        ['missions', 'oncall', 'review', 'signals', 'mindset', 'ready'].map(k => '<td>' + pair(s[k]) + '</td>').join('') +
        '<td><strong>' + (Number.isFinite(s.xp) ? s.xp : '—') + '</strong>' + (s.rank ? '<span class="small muted">' + esc(s.rank) + (s.streak ? ' · ' + s.streak + '-day streak' : '') + '</span>' : '') + '</td></tr>';
    }).join('');
    return '<section class="card card-body team"><div class="phase-head"><h2>Team progress</h2><button class="btn small" data-sync-action="refresh-team">Refresh</button></div>' +
      (created ? '<div class="team-created" role="status"><p><strong>' + esc(created.name) + ' can sign in now.</strong> Username <code>' + esc(created.username) + '</code> · temporary password <code>' + esc(created.password) + '</code></p><p class="small">Share it privately: it is shown only once. They can change it on their Account page.</p><button class="btn small" data-sync-action="dismiss-created">Done</button></div>' : '') +
      (team ? '<div class="table-wrap"><table class="team-table"><caption class="sr-only">Progress for each person, from their last save</caption><thead><tr><th scope="col">Person</th><th scope="col">Last saved</th><th scope="col">Missions</th><th scope="col">On-call shifts</th><th scope="col">PR reviews</th><th scope="col">Graphs</th><th scope="col">Staff reps</th><th scope="col">Readiness</th><th scope="col">XP</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<p class="muted">Loading the team…</p>') +
      (team && learners < maxLearners ? '<form class="auth-form inline" data-sync-form="add-user"><h3>Add a learner</h3>' + field('Name', 'sq-new-name', 'text', 'off') + field('Username', 'sq-new-username', 'text', 'off') + formEnd('Add learner') + '<p class="small muted">' + (maxLearners - learners) + ' of ' + maxLearners + ' learner places left. StaffQuest creates a temporary password for you to pass on.</p></form>' : '') +
      (team && learners >= maxLearners ? '<p class="small muted">All ' + maxLearners + ' learner places are used. To free one: <code>node daily-practice/server.mjs remove-user &lt;username&gt;</code></p>' : '') +
      '<p class="small muted">Numbers come from each person’s last save. If someone forgets their password: <code>node daily-practice/server.mjs reset-password &lt;username&gt;</code></p></section>';
  }
  function render() {
    if (!possible) return '<section class="card card-body"><h1>Progress is saved in this browser</h1><p class="muted">Accounts need the local server. From the repository, run <code>node daily-practice/server.mjs</code> and open <code>http://localhost:8080</code>. Here, use Progress → Export backup to keep a copy.</p><a class="btn" href="#progress">Go to Progress</a></section>';
    if (locked()) return gate();
    if (!account) return '<section class="card card-body"><h1>Server offline</h1><p class="muted">Your progress is kept in this browser and is saved when the server is back.</p></section>';
    const admin = account.role === 'admin';
    return '<section class="page-intro"><div><div class="eyebrow">Account</div><h1>' + esc(account.name) + '</h1><p class="muted">@' + esc(account.username) + ' · ' + (admin ? 'Admin' : 'Learner') + ' · ' + esc(label()) + '</p></div><button class="btn" data-sync-action="logout">Sign out</button></section>' +
      (admin ? teamSection() : '') +
      '<section class="card card-body account-password"><h2>Change your password</h2><form class="auth-form inline" data-sync-form="password">' + field('Current password', 'sq-current', 'password', 'current-password') + field('New password (8 or more characters)', 'sq-new', 'password', 'new-password') + formEnd('Change password') + '</form></section>';
  }
  function submit(kind, form) {
    const value = id => String((form.elements && form.elements[id] && form.elements[id].value) || '');
    const button = form.querySelector && form.querySelector('button[type=submit]'), out = form.querySelector && form.querySelector('.form-error');
    const tasks = {
      setup: () => createAdmin(value('sq-name'), value('sq-username').trim(), value('sq-password')),
      login: () => login(value('sq-username').trim(), value('sq-password')),
      password: () => changePassword(value('sq-current'), value('sq-new')).then(() => { if (form.reset) form.reset(); }),
      'add-user': () => addLearner(value('sq-new-name'), value('sq-new-username').trim())
    };
    if (!tasks[kind]) return;
    if (button) button.disabled = true;
    if (out) out.textContent = '';
    tasks[kind]().catch(error => {
      const message = error && error.message ? error.message : 'Something went wrong. Nothing changed.';
      if (out && out.isConnected !== false) out.textContent = message; else if (app.notify) app.notify(message);
    }).finally(() => { if (button) button.disabled = false; });
  }
  function handle(target) {
    const action = target.dataset.syncAction;
    if (action === 'logout') { logout().catch(error => app.notify && app.notify(error.message)); return true; }
    if (action === 'refresh-team') { team = null; teamAt = 0; rerender(); return true; }
    if (action === 'dismiss-created') { created = null; rerender(); return true; }
    return false;
  }
  const locked = () => possible && known && reachable && !account;

  root.SQSync = {ready, connect: callbacks => { app = callbacks || {}; }, active: () => possible, locked, account: () => account, user: meta,
    label, chip, render, handle, submit, save, refresh, login, logout, createAdmin, changePassword, addLearner, loadTeam, team: () => team,
    isRoute: route => route === 'account'};
})(globalThis);
