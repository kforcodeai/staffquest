/* On-call simulator: get paged, investigate in a terminal, mitigate, verify, debrief.
   Commands cost simulated minutes; customers feel every minute until you mitigate.
   First attempts are kept; retries are practice. Stored in staffquest.oncall.v1. */
(function (root) {
  'use strict';
  const data = root.SQ_ONCALL, Diagram = root.SQDiagram, KEY = 'staffquest.oncall.v1';
  const shifts = data.shifts, byId = Object.fromEntries(shifts.map(s => [s.id, s]));
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const isObject = v => v && typeof v === 'object' && !Array.isArray(v);
  const MAX_TEXT = 4000, MAX_LOG = 250, MIN_UPDATE = 60;
  const TOOLS = ['kubectl', 'redis-cli', 'psql', 'gcloud', 'curl', 'dig', 'git', 'cat', 'flags', 'dash', 'page', 'jq', 'grep', 'ls', 'top', 'df', 'ssh', 'helm', 'docker', 'nslookup', 'openssl', 'tail', 'less'];
  const TAGS = {signal: 'Signal', noise: 'Low value', risky: 'Risky', wasted: 'Wasted move', fix: 'Mitigation', partial: 'Stopgap', tool: 'Not modelled', unknown: 'Unknown', help: 'Help', hint: 'Hint'};
  let storage, blocked = false, failed = false, pendingFocus = false, pendingTop = false;
  try { storage = root.localStorage; } catch { storage = null; }

  const blank = () => ({version: 1, runs: {}, tools: {}});
  const blankRun = () => ({startedAt: null, prediction: '', log: [], clock: 0, impact: 0, rate: 1, deadline: null, flags: {}, clues: [], hints: 0,
    mitigatedAt: null, verified: false, harms: [], endedAt: null, cause: null, followup: null, update: '', revealedAt: null, score: null, first: null, tries: 0, clearAt: 0});

  function parse(value) {
    const raw = typeof value === 'string' ? JSON.parse(value) : value;
    const invalid = () => { throw new Error('Unsupported on-call backup. Your existing record was kept.'); };
    if (!isObject(raw) || raw.version !== 1 || !isObject(raw.runs) || !(raw.tools === undefined || isObject(raw.tools))) invalid();
    const out = blank();
    const text = (v, n = MAX_TEXT) => typeof v === 'string' && v.length <= n;
    const num = (v, max) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
    const date = v => v === null || (typeof v === 'string' && Number.isFinite(Date.parse(v)));
    const optIndex = (v, list) => v === null || (Number.isInteger(v) && v >= 0 && v < list.length);
    for (const [id, r] of Object.entries(raw.runs)) {
      const s = byId[id];
      if (!s || !isObject(r)) invalid();
      const ids = new Set(s.commands.map(c => c.id).concat(['help', 'hint', 'tool', 'unknown', 'note']));
      const clueIds = new Set(s.clues.map(c => c.id));
      if (!date(r.startedAt) || !date(r.revealedAt) || !text(r.prediction) || !text(r.update) || !Array.isArray(r.log) || r.log.length > MAX_LOG) invalid();
      if (!num(r.clock, 10000) || !num(r.impact, 1e9) || !num(r.rate, 100) || !(r.deadline === null || typeof r.deadline === 'number') || !Number.isSafeInteger(r.hints) || r.hints < 0 || r.hints > 1000) invalid();
      if (!(r.mitigatedAt === null || num(r.mitigatedAt, 10000)) || !(r.endedAt === null || num(r.endedAt, 10000)) || typeof r.verified !== 'boolean') invalid();
      if (!optIndex(r.cause, s.cause.options) || !optIndex(r.followup, s.followup.options) || !Number.isSafeInteger(r.tries) || r.tries < 0 || r.tries > 10000 || !Number.isSafeInteger(r.clearAt) || r.clearAt < 0) invalid();
      if (!isObject(r.flags) || Object.entries(r.flags).some(([k, v]) => !/^[a-z]{1,20}$/.test(k) || v !== true)) invalid();
      if (!Array.isArray(r.clues) || r.clues.some(c => !clueIds.has(c)) || !Array.isArray(r.harms) || r.harms.some(h => !ids.has(h))) invalid();
      for (const e of r.log) if (!isObject(e) || !text(e.in, 400) || !ids.has(e.id) || !text(e.v ?? '', 20) || !num(e.at, 10000) || !(e.x === undefined || Number.isInteger(e.x))) invalid();
      const firstOk = f => f === null || (isObject(f) && num(f.score, 100) && num(f.mitigatedAt ?? 0, 10000) && Number.isSafeInteger(f.harms) && f.harms >= 0 && date(f.at));
      if (!(r.score === null || (isObject(r.score) && num(r.score.total, 100))) || !firstOk(r.first)) invalid();
      out.runs[id] = {...blankRun(), ...JSON.parse(JSON.stringify(r))};
    }
    for (const [id, list] of Object.entries(raw.tools || {})) {
      const s = byId[id];
      if (!s || !Array.isArray(list) || list.some(c => !s.commands.some(x => x.id === c))) invalid();
      out.tools[id] = [...new Set(list)];
    }
    return out;
  }

  let state = blank();
  try { const raw = storage ? storage.getItem(KEY) : null; if (raw) state = parse(raw); } catch { blocked = true; failed = true; }
  function save() {
    if (blocked) return false;
    try { storage.setItem(KEY, JSON.stringify(state)); failed = false; } catch { failed = true; }
    return !failed;
  }
  const run = id => state.runs[id] || blankRun();
  const put = (id, patch) => { state.runs[id] = {...run(id), ...patch}; save(); };

  // ---------- simulation ----------
  const normalise = raw => { let n = String(raw).trim().toLowerCase().replace(/\s+/g, ' '); if (n === 'k' || n.startsWith('k ')) n = 'kubectl' + n.slice(1); return n; };
  function match(shift, input) {
    const n = normalise(input), first = n.split(' ')[0];
    let best = null, bestScore = -1;
    for (const c of shift.commands) {
      if (c.keys[0] !== first || !c.keys.every(k => n.includes(k))) continue;
      if (c.re && !new RegExp(c.re, 'i').test(n)) continue;
      const score = c.keys.length * 100 + c.keys.join('').length;
      if (score > bestScore) { best = c; bestScore = score; }
    }
    return best;
  }
  const clockLabel = (shift, minutes) => {
    const [h, m] = shift.page.at.split(':').map(Number), total = h * 60 + m + Math.round(minutes);
    return String(Math.floor(total / 60) % 24).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
  };
  function advance(shift, r, minutes) {
    for (let i = 0; i < minutes; i++) {
      if (r.mitigatedAt === null) {
        const late = r.deadline !== null && r.clock >= r.deadline;
        if (late) r.flags.diskfull = true;
        r.impact += (late ? shift.impact.after : shift.impact.perMinute) * r.rate;
      }
      r.clock += 1;
    }
  }
  const variant = (c, flags) => c.when ? (Object.keys(c.when).find(f => flags[f]) || '') : '';
  function exec(id, raw) {
    const shift = byId[id], input = String(raw).trim().slice(0, 400);
    if (!shift || !input) return;
    const r = JSON.parse(JSON.stringify(run(id)));
    if (!r.startedAt || r.endedAt !== null) return;
    const n = normalise(input), first = n.split(' ')[0];
    const log = e => { r.log.push(e); if (r.log.length > MAX_LOG) r.log = r.log.slice(-MAX_LOG); };
    if (n === 'clear') { r.clearAt = r.log.length; state.runs[id] = r; save(); return; }
    if (['help', 'man', '?', 'ls', 'history', 'whoami', 'date'].includes(n)) { log({in: input, id: 'help', v: n === 'history' || n === 'whoami' || n === 'date' ? n : '', at: r.clock}); state.runs[id] = r; save(); return; }
    if (n === 'hint') {
      const counts = {};
      for (const e of r.log) counts[e.id] = (counts[e.id] || 0) + 1;
      const step = shift.expert.path.findIndex(([cid]) => { if (counts[cid] > 0) { counts[cid]--; return false; } return true; });
      log({in: input, id: 'hint', v: '', at: r.clock, x: step});
      if (step >= 0) r.hints += 1;
      state.runs[id] = r; save(); return;
    }
    const c = match(shift, input);
    if (!c) {
      const known = TOOLS.includes(first);
      if (known) advance(shift, r, 1);
      log({in: input, id: known ? 'tool' : 'unknown', v: '', at: r.clock});
      state.runs[id] = r; save(); return;
    }
    advance(shift, r, c.t || 1);
    const v = variant(c, r.flags);
    log({in: input, id: c.id, v, at: r.clock});
    if (c.clue && !r.clues.includes(c.clue)) r.clues.push(c.clue);
    if (['signal', 'fix', 'partial'].includes(c.tag)) { const list = state.tools[id] || []; if (!list.includes(c.id)) state.tools[id] = [...list, c.id]; }
    if ((c.harm || c.harmUnless) && !(c.harmUnless && r.flags[c.harmUnless])) r.harms.push(c.id);
    if (c.rate) r.rate = Math.round(r.rate * c.rate * 100) / 100;
    if (c.burst && r.mitigatedAt === null) r.impact += c.burst;
    if (c.deadlineDelta && r.deadline !== null) r.deadline = Math.max(r.clock, r.deadline + c.deadlineDelta);
    if (c.verify && r.mitigatedAt !== null) r.verified = true;
    for (const f of c.sets || []) {
      r.flags[f] = true;
      if (f === 'mitigated' && r.mitigatedAt === null) r.mitigatedAt = r.clock;
    }
    const sets = c.sets || [];
    if (sets.includes('mitigated') && !sets.includes('partial') && !sets.includes('dataloss')) r.flags.full = true;
    state.runs[id] = r; save();
  }

  function score(shift, r) {
    const par = shift.par;
    let mit = 0;
    if (r.mitigatedAt !== null && !r.flags.dataloss) {
      const t = r.mitigatedAt;
      mit = t <= par ? 30 : t <= par * 2.5 ? Math.round(30 - 15 * (t - par) / (par * 1.5)) : 10;
      if (!r.flags.full) mit = Math.round(mit * 0.67);
    }
    const parts = [
      ['Mitigation speed', mit, 30],
      ['Root cause', r.cause === shift.cause.answer ? 25 : 0, 25],
      ['Verified recovery', r.verified && !r.flags.dataloss ? 10 : 0, 10],
      ['Safe actions', r.flags.dataloss ? 0 : Math.max(0, 15 - 8 * r.harms.length), 15],
      ['Evidence found', Math.round(10 * r.clues.length / shift.clues.length), 10],
      ['Prevention', r.followup === shift.followup.answer ? 10 : 0, 10]
    ];
    const hintCost = Math.min(12, r.hints * 4);
    const total = Math.max(0, Math.min(100, parts.reduce((n, p) => n + p[1], 0) - hintCost));
    return {total, parts, hintCost};
  }
  const stars = total => total >= 85 ? 3 : total >= 60 ? 2 : 1;
  const xpFor = total => 40 + Math.round(total * 0.8);
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const starRow = n => '<span class="oc-stars" aria-label="' + n + ' of 3 stars">' + '★★★'.slice(0, n) + '<span>' + '★★★'.slice(n) + '</span></span>';

  // ---------- views ----------
  // The learning path decides when each shift is recommended (see path.js). Every shift stays open as a preview.
  const P = () => root.SQPath;
  const ahead = s => !!P() && !P().reached(s);
  const recommended = () => P() ? P().inOrder(shifts).find(s => !run(s.id).first && P().reached(s)) || null : next();
  const levelClass = {Starter: 'green', Core: 'blue', Advanced: 'hot'};
  function statusOf(s) {
    const r = run(s.id);
    if (r.first) return '<span class="oc-status done">' + starRow(stars(r.first.score)) + ' ' + Math.round(r.first.score) + '</span>';
    if (r.startedAt && r.endedAt === null) return '<span class="oc-status live"><i></i>On shift</span>';
    if (r.endedAt !== null && !r.revealedAt) return '<span class="oc-status">Debrief pending</span>';
    return '<span class="oc-status">Not started</span>';
  }
  const card = (s, i) => '<a class="card oc-card" href="#oncall-' + esc(s.id) + '"><div class="oc-card-top"><span class="pill ' + levelClass[s.level] + '">' + esc(s.level) + '</span><span class="oc-sev">' + esc(s.sev) + '</span>' + (ahead(s) && !run(s.id).first ? '<span class="pill">From week ' + P().intro(s) + '</span>' : '') + statusOf(s) + '</div><span class="oc-num">Shift ' + String(i + 1).padStart(2, '0') + '</span><h3>' + esc(s.title) + '</h3><p class="small muted">' + esc(s.service) + '</p><ul class="oc-skills">' + s.skills.map(k => '<li>' + esc(k) + '</li>').join('') + '</ul><span class="oc-par small muted">Par ' + s.par + ' min · ' + s.commands.length + ' commands</span></a>';

  function next() { return shifts.find(s => !run(s.id).first) || null; }
  function stats() {
    const done = shifts.filter(s => run(s.id).first), firsts = done.map(s => run(s.id).first);
    return {
      done: done.length, total: shifts.length,
      xp: firsts.reduce((n, f) => n + xpFor(f.score), 0),
      avg: firsts.length ? Math.round(firsts.reduce((n, f) => n + f.score, 0) / firsts.length) : null,
      days: firsts.map(f => String(f.at).slice(0, 10)),
      clean: firsts.some(f => f.harms === 0 && f.mitigatedAt !== null),
      fast: done.some(s => { const f = run(s.id).first; return f.mitigatedAt !== null && f.mitigatedAt <= s.par; }),
      commands: Object.values(state.tools).reduce((n, l) => n + l.length, 0)
    };
  }

  function toolbelt() {
    const groups = {};
    for (const s of shifts) for (const cid of state.tools[s.id] || []) {
      const c = s.commands.find(x => x.id === cid); if (!c) continue;
      const tool = c.cmd.split(' ')[0];
      (groups[tool] = groups[tool] || []).push([c, s]);
    }
    const tools = Object.keys(groups).sort();
    if (!tools.length) return '<p class="muted">Every useful command you run in a shift lands here with what it tells you. After a few shifts this is your personal runbook.</p>';
    return '<div class="oc-belt">' + tools.map(t => '<section><h3><code>' + esc(t) + '</code> <span class="small muted">' + groups[t].length + '</span></h3><ul>' + groups[t].map(([c, s]) => '<li><code>' + esc(c.cmd) + '</code><span class="small muted">' + esc(c.desc || '') + ' · ' + esc(s.title) + '</span></li>').join('') + '</ul></section>').join('') + '</div>';
  }

  function home() {
    const st = stats(), nx = recommended(), first = P() ? P().inOrder(shifts)[0] : shifts[0];
    return '<section class="oc-hero"><div><div class="eyebrow">On-call simulator · ' + shifts.length + ' shifts</div><h1>Take the pager.</h1><p>Real commands, realistic output and a ticking incident clock. Find the cause, stop the bleeding, prove the recovery and write the status update. Then see how a staff engineer ran the same shift.</p><div class="backup">' +
      (nx ? '<a class="btn primary" href="#oncall-' + esc(nx.id) + '">' + (run(nx.id).startedAt ? 'Resume' : 'Start') + ' · ' + esc(nx.title) + '</a>' : st.done < st.total ? '<span class="pill">Your first page is recommended from week ' + P().intro(first) + ', after the company map</span><a class="btn" href="#map">Open the company map</a><a class="btn" href="#oncall-' + esc(first.id) + '">Preview · ' + esc(first.title) + '</a>' : '<span class="pill green">All shifts complete</span>') + '</div></div>' +
      '<div class="oc-hero-term" aria-hidden="true"><div class="oc-term-bar"><i></i><i></i><i></i><span>oncall@acme-prod</span></div><pre><span class="p">$</span> kubectl get pods -n checkout\n<span class="d">NAME                READY  STATUS</span>\ncheckout-api-6c9b…  1/1    <span class="g">Running</span>\ncheckout-api-7d9f…  0/1    <span class="r">CrashLoopBackOff</span>\n<span class="p">$</span> kubectl rollout undo deploy/checkout-api\n<span class="g">deployment.apps/checkout-api rolled back</span>\n<span class="p">$</span> <span class="cursor"></span></pre></div></section>' +
      '<div class="oc-how">' + [['1', 'Get paged', 'Read the alert. Say your first hypothesis out loud.'], ['2', 'Investigate', 'Type real kubectl, redis-cli, psql and gcloud commands. Every command costs minutes.'], ['3', 'Mitigate and verify', 'Stop customer impact first, with the safest reversible move. Then prove it.'], ['4', 'Debrief', 'Name the cause, pick the prevention, write the update, compare with the expert.']].map(([n, t, d]) => '<div class="card oc-how-step"><span class="step-num">' + n + '</span><strong>' + t + '</strong><span class="small muted">' + d + '</span></div>').join('') + '</div>' +
      '<div class="stats">' + [[st.done + '/' + st.total, 'Shifts completed'], [st.avg === null ? '—' : st.avg, 'Average first score'], [st.commands, 'Commands in your toolbelt'], [st.xp, 'On-call XP']].map(([v, l]) => '<div class="card stat"><strong>' + v + '</strong><span>' + l + '</span></div>').join('') + '</div>' +
      ['Starter', 'Core', 'Advanced'].map(level => '<section><div class="phase-head"><h2>' + level + ' shifts</h2><span class="pill">' + shifts.filter(s => s.level === level).length + ' shifts</span></div><div class="oc-grid">' + shifts.map((s, i) => [s, i]).filter(([s]) => s.level === level).map(([s, i]) => card(s, i)).join('') + '</div></section>').join('') +
      '<section class="card card-body oc-belt-card"><div class="eyebrow muted">Your toolbelt</div><h2>The commands that told you something</h2>' + toolbelt() + '</section>' +
      '<p class="footer">Fictional company, real tools and failure mechanics. Outputs are modelled on real tool output and trimmed for teaching. Practise the same commands against a real cluster in the Kubernetes runtime lab and Checkout on call.</p>';
  }

  function outputFor(shift, e) {
    if (e.id === 'help') {
      if (e.v === 'whoami') return {out: 'you · primary on-call · ' + shift.service};
      if (e.v === 'date') return {out: (shift.day || 'Sat 05 Dec 2026') + ' ' + clockLabel(shift, e.at) + ' UTC'};
      if (e.v === 'history') return {out: 'Your commands are listed on the timeline after the debrief. Use ↑ / ↓ in the prompt to recall them.'};
      const reads = shift.commands.filter(c => ['signal', 'noise'].includes(c.tag) || (c.verify && c.tag !== 'risky'));
      const acts = shift.commands.filter(c => !reads.includes(c));
      const line = c => '  ' + c.cmd + (c.desc ? '\n      # ' + c.desc : '');
      return {out: 'Investigate (read-only):\n' + reads.map(line).join('\n') + '\n\nChange things (choose carefully, some make it worse):\n' + acts.map(line).join('\n') + '\n\nAlso: hint (costs 4 points), clear, whoami, date. ↑/↓ recalls history. "k" works as kubectl.'};
    }
    if (e.id === 'hint') {
      const step = shift.expert.path[e.x];
      if (!step) return {out: 'No more hints. You have run every step of the expert path. End the shift and debrief.', note: ''};
      const c = shift.commands.find(x => x.id === step[0]);
      return {out: 'Hint: ' + step[1] + '\nTry: ' + c.cmd, note: ''};
    }
    if (e.id === 'tool') return {out: e.in.split(/\s+/)[0] + ': that query is not modelled in this sandbox. Type `help` for the commands this shift supports.'};
    if (e.id === 'unknown') return {out: 'zsh: command not found: ' + e.in.split(/\s+/)[0] + '\nType `help` to list available commands.'};
    const c = shift.commands.find(x => x.id === e.id);
    return {out: e.v && c.when ? c.when[e.v] : c.out, note: c.note, tag: c.harm ? 'risky' : c.tag};
  }

  function terminal(shift, r, live) {
    const entries = r.log.slice(r.clearAt).map(e => {
      const o = outputFor(shift, e);
      return '<div class="oc-entry' + (o.tag === 'risky' ? ' risky' : '') + '"><div class="oc-cmd"><span class="oc-ps">[' + clockLabel(shift, e.at) + '] $</span> ' + esc(e.in) + '</div><pre>' + esc(o.out) + '</pre>' + (o.note ? '<p class="oc-simnote"># ' + esc(o.note) + '</p>' : '') + '</div>';
    }).join('');
    const welcome = '<div class="oc-entry"><pre class="oc-motd">Connected to acme-prod · ' + esc(shift.service) + '\nType `help` to list commands, or click a suggestion below. ↑/↓ recalls history.</pre></div>';
    return '<section class="oc-term" aria-label="Incident terminal"><div class="oc-term-bar"><i></i><i></i><i></i><span>oncall@acme-prod: ' + esc(shift.service.split(' ')[0]) + '</span></div><div class="oc-term-body" data-oc-scroll>' + welcome + entries +
      (live ? '<div class="oc-input-row"><label class="oc-ps" for="oc-input">[' + clockLabel(shift, r.clock) + '] $</label><input id="oc-input" data-oc-input data-oc-id="' + esc(shift.id) + '" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="400" aria-label="Type a command and press Enter"></div>' : '') + '</div>' +
      (live ? '<div class="oc-suggest"><span class="small muted">Try:</span>' + shift.starter.map(cmd => '<button class="oc-chip" data-oc-action="fill" data-oc-id="' + esc(shift.id) + '" data-oc-cmd="' + esc(cmd) + '">' + esc(cmd.length > 56 ? cmd.slice(0, 54) + '…' : cmd) + '</button>').join('') + '<button class="oc-chip" data-oc-action="fill" data-oc-id="' + esc(shift.id) + '" data-oc-cmd="help">help</button><button class="oc-chip warn" data-oc-action="fill" data-oc-id="' + esc(shift.id) + '" data-oc-cmd="hint">hint · −4</button></div>' : '') + '</section>';
  }

  function strip(shift, r) {
    const mitigated = r.mitigatedAt !== null, left = r.deadline !== null ? Math.max(0, r.deadline - r.clock) : null;
    return '<div class="oc-strip"><span class="oc-sev big">' + esc(shift.sev) + '</span><div><span class="small muted">Incident clock</span><strong class="mono">T+' + r.clock + 'm · ' + clockLabel(shift, r.clock) + '</strong></div>' +
      (left !== null && !mitigated ? '<div class="' + (left <= 10 ? 'oc-bad' : '') + '"><span class="small muted">Disk full in</span><strong class="mono">' + left + ' min</strong></div>' : '') +
      '<div class="' + (mitigated ? 'oc-good' : r.impact > 0 ? 'oc-bad' : '') + '"><span class="small muted">' + (mitigated ? 'Mitigated at T+' + r.mitigatedAt + 'm' : 'Customer impact so far') + '</span><strong class="mono">' + fmt(r.impact) + ' ' + esc(shift.impact.unit) + '</strong></div><div><span class="small muted">Par</span><strong class="mono">' + shift.par + ' min</strong></div></div>';
  }

  function board(shift, r) {
    return '<section class="card card-body oc-board"><div class="oc-board-head"><span class="aside-title">Evidence board</span><span class="pill">' + r.clues.length + ' / ' + shift.clues.length + '</span></div><ul>' +
      shift.clues.map(c => r.clues.includes(c.id) ? '<li class="found"><span>✓</span>' + esc(c.text) + '</li>' : '<li><span>?</span><em>Undiscovered clue</em></li>').join('') + '</ul></section>';
  }

  function brief(shift) {
    return '<section class="card card-body"><span class="aside-title">Situation</span><ul class="oc-brief">' + shift.brief.map(b => '<li>' + esc(b) + '</li>').join('') + '</ul>' +
      (Diagram ? Diagram.flow(shift.path, {title: 'Request path: ' + shift.path.join(' to '), caption: 'Where in this path could the symptom start? Which command would tell two stops apart?'}) : '') + '</section>';
  }

  function pager(shift, r) {
    if (r.startedAt) return '<section class="oc-pager acked compact"><span class="oc-dot" aria-hidden="true"></span><span class="mono small">' + esc(shift.page.at) + ' UTC</span><strong>' + esc(shift.page.title) + '</strong><span class="oc-sev big">' + esc(shift.sev) + '</span></section>';
    return '<section class="oc-pager"><div class="oc-pager-top"><span class="oc-dot" aria-hidden="true"></span><span class="mono">' + esc(shift.page.at) + ' UTC · PAGE</span><span class="oc-sev big">' + esc(shift.sev) + '</span></div><h2>' + esc(shift.page.title) + '</h2><p>' + esc(shift.page.body) + '</p></section>';
  }

  function debrief(shift, r) {
    const opts = (kind, list) => '<div class="mind-options">' + list.map((o, i) => '<div class="mind-option"><button class="answer ' + (r[kind] === i ? 'selected' : '') + '" aria-pressed="' + (r[kind] === i) + '" data-oc-action="' + kind + '" data-oc-id="' + esc(shift.id) + '" data-index="' + i + '"><span class="letter">' + String.fromCharCode(65 + i) + '</span><span>' + esc(o) + '</span></button></div>').join('') + '</div>';
    return '<section class="card card-body oc-debrief"><div class="eyebrow muted">Debrief · before the expert review opens</div><h2>Close the loop like an owner.</h2>' +
      (r.mitigatedAt === null ? '<div class="warning">You ended the shift with customers still affected. That will show in the score. In real life, hand over to the next on-call rather than walking away.</div>' : '') +
      '<h3>1. What was the root cause?</h3>' + opts('cause', shift.cause.options) +
      '<h3>2. Which follow-up most reduces the chance of a repeat?</h3>' + opts('followup', shift.followup.options) +
      '<h3>3. Write the status update for customers and stakeholders</h3><p class="small muted">Plain language: impact (who, what, since when), current state, what you did, and when the next update is. No internal jargon.</p><textarea data-oc-field="update" data-oc-id="' + esc(shift.id) + '" maxlength="' + MAX_TEXT + '" placeholder="HH:MM UTC: Mitigated. From … to …, about …% of … Cause: … We … at … Next update at …">' + esc(r.update) + '</textarea>' +
      '<div class="actions"><span class="small muted">' + MIN_UPDATE + '+ characters for the update. Your first submission is kept.</span><button class="btn primary" data-oc-action="submit" data-oc-id="' + esc(shift.id) + '">Submit debrief and open the review</button></div></section>';
  }

  function review(shift, r) {
    const sc = score(shift, r), st = stars(sc.total), weeks = shift.weeks || [];
    const usedIds = new Set(r.log.map(e => e.id));
    const timeline = r.log.filter(e => !['help'].includes(e.id)).map(e => {
      const c = shift.commands.find(x => x.id === e.id), tag = c ? (r.harms.includes(c.id) ? 'risky' : c.tag === 'risky' ? 'wasted' : c.tag) : e.id;
      return '<li class="t-' + esc(tag) + '"><span class="mono small">T+' + e.at + 'm</span><code>' + esc(e.in) + '</code><span class="oc-tag t-' + esc(tag) + '">' + esc(TAGS[tag] || tag) + '</span></li>';
    }).join('');
    return '<section class="oc-score"><div class="oc-ring" style="--p:' + sc.total + '"><strong>' + sc.total + '</strong><span>/ 100</span></div><div><div class="eyebrow muted">' + (r.first && r.tries > 1 ? 'Retry · first score ' + Math.round(r.first.score) + ' stays in your record' : 'First shift score') + '</div><h2>' + starRow(st) + ' ' + (st === 3 ? 'Calm, fast and safe.' : st === 2 ? 'Solid shift. Sharpen the order.' : 'You learned where it hides.') + '</h2><p class="muted">' + (r.mitigatedAt !== null ? 'Mitigated at T+' + r.mitigatedAt + 'm (par ' + shift.par + '). ' : 'Not mitigated. ') + fmt(r.impact) + ' ' + esc(shift.impact.unit) + '. ' + r.harms.length + ' risky action' + (r.harms.length === 1 ? '' : 's') + '. +' + xpFor(r.first ? r.first.score : sc.total) + ' XP.</p></div>' +
      '<ul class="oc-parts">' + sc.parts.map(([l, v, m]) => '<li><span>' + esc(l) + '</span><div class="track"><i style="width:' + Math.round(v / m * 100) + '%"></i></div><b class="mono">' + v + '/' + m + '</b></li>').join('') + (sc.hintCost ? '<li><span>Hints used</span><div class="track hot"><i style="width:' + Math.round(sc.hintCost / 12 * 100) + '%"></i></div><b class="mono">−' + sc.hintCost + '</b></li>' : '') + '</ul></section>' +
      '<div class="oc-review-grid"><section class="card card-body"><span class="aside-title">Your timeline</span><ol class="oc-timeline">' + (timeline || '<li>No commands run.</li>') + '</ol></section>' +
      '<section class="card card-body"><span class="aside-title">How a staff engineer ran it</span><ol class="oc-expert">' + shift.expert.path.map(([cid, why]) => { const c = shift.commands.find(x => x.id === cid); return '<li class="' + (usedIds.has(cid) ? 'yes' : '') + '"><code>' + esc(c.cmd) + '</code><span>' + esc(why) + '</span></li>'; }).join('') + '</ol><p class="small muted">Highlighted steps are ones you also ran.</p></section></div>' +
      '<section class="card card-body oc-explain"><div class="eyebrow muted">Root cause</div><h2>' + (r.cause === shift.cause.answer ? '✓ You named it.' : 'The cause was different.') + '</h2><p class="oc-answer">' + esc(shift.cause.options[shift.cause.answer]) + '</p>' + (r.cause !== shift.cause.answer && r.cause !== null ? '<p class="small muted">You chose: ' + esc(shift.cause.options[r.cause]) + '</p>' : '') +
      '<h3>The mechanism</h3><p>' + esc(shift.expert.mechanism) + '</p><div class="mind-contrast"><div><span class="eyebrow">The trap</span><p>' + esc(shift.expert.trap) + '</p></div><div><span class="eyebrow">The staff move</span><p>' + esc(shift.expert.staff) + '</p></div></div>' +
      '<h3>Prevention</h3><p>' + (r.followup === shift.followup.answer ? '✓ ' : '') + '<strong>' + esc(shift.followup.options[shift.followup.answer]) + '</strong></p><p class="muted">' + esc(shift.followup.why) + '</p></section>' +
      '<section class="oc-updates"><div class="card card-body"><span class="aside-title">Your update</span><p class="ops-note">' + esc(r.update) + '</p></div><div class="card card-body"><span class="aside-title">Expert update</span><p>' + esc(shift.expert.update) + '</p><p class="small muted">Check yours for impact with numbers and times, current state, what was done, and when the next update comes.</p></div></section>' +
      '<section class="card card-body oc-interview"><span class="aside-title">Interview transfer</span><p>' + esc(shift.expert.interview) + '</p><div class="backup">' + weeks.map(w => '<a class="btn small" href="#field-' + String(w).padStart(2, '0') + '">Field guide · week ' + (root.SQPath ? root.SQPath.week(w) : w) + '</a>').join('') + '</div></section>' +
      '<div class="actions"><button class="btn" data-oc-action="retry" data-oc-id="' + esc(shift.id) + '">Run this shift again</button>' + (next() ? '<a class="btn primary" href="#oncall-' + esc(next().id) + '">Next shift · ' + esc(next().title) + '</a>' : '<a class="btn primary" href="#oncall">All shifts</a>') + '</div>';
  }

  function shiftView(id) {
    const shift = byId[id], r = run(id), i = shifts.indexOf(shift);
    const head = '<div class="page-intro"><div><div class="eyebrow muted"><a href="#oncall">On-call</a> · Shift ' + String(i + 1).padStart(2, '0') + ' · ' + esc(shift.level) + '</div><h1>' + esc(shift.title) + '</h1><p class="muted">' + esc(shift.service) + ' · skills: ' + shift.skills.map(esc).join(', ') + '</p></div>' + statusOf(shift) + '</div>';
    if (!r.startedAt) {
      const early = ahead(shift) ? '<div class="callout"><strong>Preview: this shift is planned for week ' + P().intro(shift) + '.</strong><p class="small">It assumes the company map (weeks 1–4) and the topics before week ' + P().intro(shift) + '. Try it now if you are curious; use <code>help</code> and <code>hint</code> freely, and come back to it when the path reaches it.</p><div class="backup"><a class="btn small" href="#map">Open the company map</a></div></div>' : '';
      return head + early + pager(shift, r) + '<div class="oc-pre">' + brief(shift) + '<section class="card card-body"><span class="aside-title">Before you touch the terminal</span><label class="field" for="oc-prediction">Your first hypothesis, and what would disprove it</label><textarea id="oc-prediction" data-oc-field="prediction" data-oc-id="' + esc(id) + '" maxlength="' + MAX_TEXT + '" placeholder="My first guess is… The command that would prove me wrong is…">' + esc(r.prediction) + '</textarea>' +
        '<ul class="oc-rules small"><li><strong>Every command costs simulated minutes.</strong> Customers feel each one until you mitigate.</li><li><strong>Some actions make it worse.</strong> Prefer the safest reversible move.</li><li><strong>Verify</strong> recovery after you mitigate. Hope is not a signal.</li><li><code>help</code> lists the tools. <code>hint</code> costs 4 points.</li></ul>' +
        '<button class="btn primary oc-ack" data-oc-action="start" data-oc-id="' + esc(id) + '">Acknowledge page and start the shift</button></section></div>';
    }
    if (r.endedAt === null) {
      return head + pager(shift, r) + strip(shift, r) + '<div class="oc-live">' + terminal(shift, r, true) + '<aside class="oc-side">' + board(shift, r) +
        '<section class="card card-body"><span class="aside-title">When customers are safe</span><p class="small muted">' + (r.mitigatedAt !== null ? 'Impact stopped at T+' + r.mitigatedAt + 'm. ' + (r.verified ? 'Recovery verified. ' : 'Verify it with a read-only command before you leave. ') : 'You have not mitigated yet. ') + 'Ending the shift opens the debrief.</p><button class="btn ' + (r.mitigatedAt !== null ? 'primary' : '') + '" data-oc-action="end" data-oc-id="' + esc(id) + '">' + (r.mitigatedAt !== null ? 'End shift and debrief' : 'End shift (customers still affected)') + '</button></section>' +
        (r.prediction ? '<section class="card card-body"><span class="aside-title">Your first hypothesis</span><p class="small ops-note">' + esc(r.prediction) + '</p></section>' : '') + '</aside></div>';
    }
    if (!r.revealedAt) return head + strip(shift, r) + debrief(shift, r) + '<details class="card card-body oc-replay"><summary>Your terminal session</summary>' + terminal(shift, r, false) + '</details>';
    return head + review(shift, r) + '<details class="card card-body oc-replay"><summary>Replay your terminal session</summary>' + terminal(shift, r, false) + '</details>';
  }

  // ---------- events ----------
  function handle(target, rerender, notify) {
    const action = target.dataset && target.dataset.ocAction, id = target.dataset && target.dataset.ocId;
    if (!action || !byId[id]) return false;
    const shift = byId[id], r = run(id);
    if (action === 'fill') {
      const input = root.document && root.document.querySelector ? root.document.querySelector('[data-oc-input]') : null;
      if (input) { input.value = target.dataset.ocCmd; input.focus(); } else { exec(id, target.dataset.ocCmd); rerender(); }
      return true;
    }
    if (action === 'start' && !r.startedAt) { put(id, {startedAt: new Date().toISOString(), deadline: shift.impact.deadline ?? null}); pendingFocus = true; pendingTop = true; notify('Page acknowledged. The clock is running. Start with impact and “what changed?”'); rerender(); return true; }
    if (action === 'end' && r.startedAt && r.endedAt === null) { put(id, {endedAt: r.clock}); pendingTop = true; rerender(); return true; }
    if ((action === 'cause' || action === 'followup') && r.endedAt !== null && !r.revealedAt) { put(id, {[action]: Number(target.dataset.index)}); rerender(); return true; }
    if (action === 'submit' && r.endedAt !== null && !r.revealedAt) {
      const gaps = [];
      if (r.cause === null) gaps.push('Pick a root cause.');
      if (r.followup === null) gaps.push('Pick a follow-up.');
      if (r.update.trim().length < MIN_UPDATE) gaps.push('Write a status update (' + MIN_UPDATE + '+ characters).');
      if (gaps.length) { notify(gaps.join(' ')); return true; }
      const sc = score(shift, r), isFirst = !r.first;
      put(id, {revealedAt: new Date().toISOString(), score: sc, tries: r.tries + 1, ...(isFirst ? {first: {score: sc.total, mitigatedAt: r.mitigatedAt, harms: r.harms.length + (r.flags.dataloss ? 1 : 0), at: new Date().toISOString()}} : {})});
      pendingTop = true;
      notify(isFirst ? '+' + xpFor(sc.total) + ' XP · shift scored ' + sc.total + '/100. Compare your run with the expert’s.' : 'Retry scored ' + sc.total + '/100. Your first score stays in the record.');
      rerender(); return true;
    }
    if (action === 'retry' && r.revealedAt) { put(id, {...blankRun(), first: r.first, tries: r.tries, prediction: r.prediction}); pendingTop = true; rerender(); return true; }
    return true;
  }
  function input(target) {
    const field = target.dataset && target.dataset.ocField, id = target.dataset && target.dataset.ocId;
    if (!field || !byId[id]) return !!field;
    const r = run(id);
    if (field === 'prediction' && r.startedAt) return true;
    if (field === 'update' && r.revealedAt) return true;
    put(id, {[field]: String(target.value).slice(0, MAX_TEXT)});
    return true;
  }
  // Enter runs the command; ↑/↓ walk this shift's history.
  let cursor = null;
  function key(event, rerender) {
    const t = event.target;
    if (!t || !t.dataset || t.dataset.ocInput === undefined || !byId[t.dataset.ocId]) return false;
    const id = t.dataset.ocId, past = run(id).log.map(e => e.in).filter(Boolean);
    if (event.key === 'Enter') { event.preventDefault(); const v = t.value; cursor = null; if (v.trim()) { exec(id, v); pendingFocus = true; rerender(); } return true; }
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      if (!past.length) return true;
      event.preventDefault();
      cursor = cursor === null ? past.length : cursor;
      cursor = Math.max(0, Math.min(past.length, cursor + (event.key === 'ArrowUp' ? -1 : 1)));
      t.value = cursor === past.length ? '' : past[cursor];
      return true;
    }
    return false;
  }
  function after() {
    const doc = root.document; if (!doc || !doc.querySelector) return;
    const body = doc.querySelector('[data-oc-scroll]'); if (body) body.scrollTop = body.scrollHeight;
    if (pendingTop) { pendingTop = false; if (root.scrollTo) root.scrollTo({top: 0, behavior: 'instant'}); }
    if (pendingFocus) { pendingFocus = false; const el = doc.querySelector('[data-oc-input]'); if (el) { el.focus({preventScroll: true}); if (el.scrollIntoView) el.scrollIntoView({block: 'nearest'}); } }
  }

  function forWeek(week) {
    const list = shifts.filter(s => (s.weeks || []).includes(week));
    if (!list.length) return '';
    return '<section class="card card-body"><h2>On-call shifts that use this week</h2><p class="muted">Practise the same mechanism under a pager: real commands, a ticking clock, and an expert debrief.</p><div class="oc-grid">' + list.map(s => card(s, shifts.indexOf(s))).join('') + '</div></section>';
  }
  function summary() {
    const st = stats(), done = shifts.filter(s => run(s.id).first);
    return '<section class="card card-body" style="margin-bottom:24px"><h2>On-call shifts</h2><p>' + st.done + '/' + st.total + ' shifts · average first score ' + (st.avg ?? '—') + ' · ' + st.commands + ' commands in your toolbelt.</p><p class="small muted">A simulated shift trains the order of moves: impact, change, evidence, safe mitigation, verification and communication. Real on-call shadowing and reviewed incidents remain the stronger evidence.</p><div class="backup"><button class="btn" data-view="oncall">Open the simulator</button></div>' +
      done.map(s => { const r = run(s.id); return '<details class="ops-history"><summary>' + esc(s.title) + ' · first ' + Math.round(r.first.score) + '/100' + (r.first.mitigatedAt !== null ? ' · mitigated at T+' + r.first.mitigatedAt + 'm' : '') + '</summary><p class="ops-note">' + esc(r.update) + '</p></details>'; }).join('') + '</section>';
  }
  function journal() {
    const done = shifts.filter(s => run(s.id).first);
    if (!done.length) return [];
    return ['## On-call shifts', '', ...done.flatMap(s => { const r = run(s.id); return ['### ' + s.title, '', 'First score: ' + Math.round(r.first.score) + '/100; mitigated at ' + (r.first.mitigatedAt === null ? 'never' : 'T+' + r.first.mitigatedAt + 'm') + ' (par ' + s.par + '); risky actions: ' + r.first.harms + '; attempts: ' + r.tries, '', 'Hypothesis: ' + (r.prediction || '—'), '', 'Status update: ' + r.update, '']; })];
  }

  const isRoute = route => route === 'oncall' || (route.startsWith('oncall-') && !!byId[route.slice(7)]);
  const render = route => route === 'oncall' ? home() : shiftView(route.slice(7));

  root.SQOncall = {
    shifts, byId, isRoute, render, forWeek, isStarted: id => !!run(id).startedAt, handle, input, key, after, exec, match, score, stars, xpFor, stats, next, summary, journal, parse, blank,
    snapshot: () => JSON.parse(JSON.stringify(state)),
    restore: value => { state = parse(value); blocked = false; return save(); },
    hasRecords: () => Object.keys(state.runs).length > 0,
    status: () => ({blocked, failed})
  };
})(globalThis);
