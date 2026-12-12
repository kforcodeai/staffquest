/* Read the graph: two-minute dashboard reps. Look at simulated panels, decide what is happening, then see the
   tell, the next query to run and the common misread. First answers (and how long they took) are kept.
   Stored in staffquest.signals.v1. Charts are dependency-free SVG coloured by theme tokens. */
(function (root) {
  'use strict';
  const KEY = 'staffquest.signals.v1';
  const rounds = root.SQ_SIGNALS ? root.SQ_SIGNALS.rounds : [], byId = Object.fromEntries(rounds.map(r => [r.id, r]));
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const isObject = v => v && typeof v === 'object' && !Array.isArray(v);
  const hash = text => { let h = 2166136261; for (const c of String(text)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  // Display order is shuffled per round (stable), so the right answer isn't always in the same slot.
  const order = r => r.options.map((_, i) => i).sort((a, b) => hash(r.id + ':' + a) - hash(r.id + ':' + b));
  const FAST_MS = 30000;

  let storage, blocked = false, failed = false;
  try { storage = root.localStorage; } catch { storage = null; }
  const blank = () => ({version: 1, rounds: {}});
  function parse(value) {
    const raw = typeof value === 'string' ? JSON.parse(value) : value;
    const invalid = () => { throw new Error('Unsupported graph-reading backup. Your existing record was kept.'); };
    if (!isObject(raw) || raw.version !== 1 || !isObject(raw.rounds)) invalid();
    const out = blank();
    for (const [id, a] of Object.entries(raw.rounds)) {
      const r = byId[id];
      if (!r || !isObject(a)) invalid();
      const idx = v => v === null || (Number.isInteger(v) && v >= 0 && v < r.options.length);
      if (!idx(a.latest) || !Number.isSafeInteger(a.tries) || a.tries < 0 || a.tries > 10000) invalid();
      const f = a.first;
      if (!(f === null || (isObject(f) && idx(f.choice) && f.choice !== null && typeof f.correct === 'boolean' && f.correct === (f.choice === r.answer) && Number.isFinite(f.ms) && f.ms >= 0 && f.ms < 864e5 && typeof f.at === 'string' && Number.isFinite(Date.parse(f.at))))) invalid();
      out.rounds[id] = {first: f ? {...f} : null, latest: a.latest, tries: a.tries};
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
  const attempt = id => state.rounds[id] || {first: null, latest: null, tries: 0};
  const shownAt = {};

  // ---------- numbers ----------
  function fmt(v, unit) {
    const a = Math.abs(v), n = a >= 1000 ? Math.round(v).toLocaleString('en-US') : a >= 100 ? String(Math.round(v)) : a >= 10 ? String(Math.round(v * 10) / 10) : String(Math.round(v * 100) / 100);
    return unit ? (unit === '%' ? n + '%' : n + ' ' + unit) : n;
  }
  const tick = v => Math.abs(v) >= 10000 ? (v / 1000).toLocaleString('en-US') + 'K' : Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-US') : String(Math.round(v * 100) / 100);
  function niceMax(max) {
    if (max <= 0) return 1;
    const raw = max / 4, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw);
    return {step, top: Math.ceil(max / step) * step};
  }
  function timeLabel(i, n, every) {
    const back = (n - 1 - i) * every;
    if (back === 0) return 'now';
    if (n * every >= 2880) return '−' + Math.round(back / 1440) + 'd';
    if (n * every >= 180) return '−' + Math.round(back / 60) + 'h';
    return '−' + back + 'm';
  }

  // ---------- chart ----------
  const W = 640, H = 190, L = 54, R = 112, T = 18, B = 26, PW = W - L - R, PH = H - T - B;
  function chart(round, ci, revealed) {
    const c = round.charts[ci], n = c.series[0].pts.length, every = c.every || 1;
    const all = c.series.flatMap(s => s.pts).concat(c.limit ? [c.limit.value] : []);
    const {step, top} = niceMax(Math.max(...all) * 1.08);
    const x = i => L + (n === 1 ? 0 : i / (n - 1) * PW), y = v => T + PH - v / top * PH;
    const ticks = []; for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v);
    let svg = '';
    svg += ticks.map(v => '<line x1="' + L + '" x2="' + (L + PW) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '" class="sg-grid"/><text x="' + (L - 8) + '" y="' + y(v).toFixed(1) + '" class="sg-tick" text-anchor="end" dominant-baseline="middle">' + esc(tick(v)) + '</text>').join('');
    const xt = n * every >= 2880 ? [0, Math.round((n - 1) / 3), Math.round(2 * (n - 1) / 3), n - 1] : [0, Math.round((n - 1) / 2), n - 1];
    svg += xt.map(i => '<text x="' + x(i).toFixed(1) + '" y="' + (H - 6) + '" class="sg-tick" text-anchor="' + (i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle') + '">' + esc(timeLabel(i, n, every)) + '</text>').join('');
    if (revealed && round.band && round.band.chart === ci) {
      const x0 = x(round.band.from), x1 = x(round.band.to);
      svg += '<rect x="' + x0.toFixed(1) + '" y="' + T + '" width="' + Math.max(4, x1 - x0).toFixed(1) + '" height="' + PH + '" class="sg-band"/><text x="' + ((x0 + x1) / 2).toFixed(1) + '" y="' + (T + 12) + '" class="sg-band-label" text-anchor="middle">the tell</text>';
    }
    for (const m of c.marks || []) svg += '<line x1="' + x(m.at).toFixed(1) + '" x2="' + x(m.at).toFixed(1) + '" y1="' + (T - 4) + '" y2="' + (T + PH) + '" class="sg-mark"/><text x="' + (x(m.at) + 5).toFixed(1) + '" y="' + (T + 4) + '" class="sg-mark-label">' + esc(m.label) + '</text>';
    if (c.limit) svg += '<line x1="' + L + '" x2="' + (L + PW) + '" y1="' + y(c.limit.value).toFixed(1) + '" y2="' + y(c.limit.value).toFixed(1) + '" class="sg-limit"/><text x="' + (L + PW + 6) + '" y="' + y(c.limit.value).toFixed(1) + '" class="sg-limit-label" dominant-baseline="middle">' + esc(c.limit.label) + '</text>';
    const ends = [];
    c.series.forEach((s, si) => {
      const pts = s.pts.map((v, i) => [x(i), y(v)]);
      const d = c.stepped ? pts.map(([px, py], i) => (i ? 'H' + px.toFixed(1) + 'V' + py.toFixed(1) : 'M' + px.toFixed(1) + ' ' + py.toFixed(1))).join('') : pts.map(([px, py], i) => (i ? 'L' : 'M') + px.toFixed(1) + ' ' + py.toFixed(1)).join('');
      if (c.series.length === 1) svg += '<path d="' + d + 'L' + x(n - 1).toFixed(1) + ' ' + y(0).toFixed(1) + 'L' + L + ' ' + y(0).toFixed(1) + 'Z" class="sg-area s' + (si + 1) + '"/>';
      svg += '<path d="' + d + '" class="sg-line s' + (si + 1) + '"/>';
      const last = s.pts[n - 1];
      svg += '<circle cx="' + x(n - 1).toFixed(1) + '" cy="' + y(last).toFixed(1) + '" r="4" class="sg-dot s' + (si + 1) + '"/>';
      ends.push([y(last), fmt(last, c.unit)]);
    });
    // End labels only where they don't collide; the legend and tooltip carry the rest.
    const clash = ends.some((e, i) => ends.some((f, j) => i !== j && Math.abs(e[0] - f[0]) < 14));
    if (!clash) svg += ends.map(([py, label]) => '<text x="' + (L + PW + 10) + '" y="' + py.toFixed(1) + '" class="sg-end" dominant-baseline="middle">' + esc(label) + '</text>').join('');
    svg += '<line class="sg-cross" x1="0" x2="0" y1="' + T + '" y2="' + (T + PH) + '" visibility="hidden"/>';
    const range = c.series.map(s => s.name + ' from ' + fmt(Math.min(...s.pts), c.unit) + ' to ' + fmt(Math.max(...s.pts), c.unit) + ', ending at ' + fmt(s.pts[n - 1], c.unit)).join('; ');
    const legend = c.series.length > 1 ? '<ul class="sg-legend">' + c.series.map((s, si) => '<li><i class="s' + (si + 1) + '"></i>' + esc(s.name) + '</li>').join('') + '</ul>' : '';
    const sample = Math.max(1, Math.round(n / 12)), rows = []; for (let i = 0; i < n; i += sample) rows.push(i); if (rows[rows.length - 1] !== n - 1) rows.push(n - 1);
    const table = '<details class="sg-table"><summary>Data table</summary><div class="table-scroll"><table><thead><tr><th>Time</th>' + c.series.map(s => '<th>' + esc(s.name) + '</th>').join('') + '</tr></thead><tbody>' + rows.map(i => '<tr><td>' + esc(timeLabel(i, n, every)) + '</td>' + c.series.map(s => '<td>' + esc(fmt(s.pts[i], c.unit)) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div></details>';
    return '<figure class="sg-chart" data-sg-chart="' + esc(round.id) + ':' + ci + '"><figcaption><strong>' + esc(c.title) + '</strong>' + (c.unit ? '<span class="small muted"> · ' + esc(c.unit) + '</span>' : '') + legend + '</figcaption><div class="sg-plot"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(c.title + ': ' + range + (c.limit ? '; ' + c.limit.label : '') + ((c.marks || []).length ? '; marker: ' + c.marks.map(m => m.label + ' at ' + timeLabel(m.at, n, every)).join(', ') : '')) + '">' + svg + '</svg><div class="sg-tip" hidden></div></div>' + table + '</figure>';
  }
  function spark(round) {
    const c = round.charts[0], pts = c.series[c.series.length - 1].pts, max = Math.max(...pts, c.limit ? c.limit.value : 0) || 1, n = pts.length;
    const d = pts.map((v, i) => (i ? 'L' : 'M') + (i / (n - 1) * 120).toFixed(1) + ' ' + (34 - v / max * 30).toFixed(1)).join('');
    return '<svg class="sg-spark" viewBox="0 0 120 36" aria-hidden="true"><path d="' + d + '"/></svg>';
  }

  // Crosshair + tooltip, attached once. Pointer anywhere over the plot snaps to the nearest point.
  function onMove(event) {
    const fig = event.target && event.target.closest ? event.target.closest('[data-sg-chart]') : null;
    const doc = root.document;
    doc.querySelectorAll('.sg-chart .sg-tip:not([hidden])').forEach(tip => { if (!fig || !fig.contains(tip)) { tip.hidden = true; const cross = tip.parentNode.querySelector('.sg-cross'); if (cross) cross.setAttribute('visibility', 'hidden'); } });
    if (!fig) return;
    const [rid, ci] = fig.dataset.sgChart.split(':'), round = byId[rid], c = round && round.charts[Number(ci)];
    const svg = fig.querySelector('svg'), tip = fig.querySelector('.sg-tip'), cross = fig.querySelector('.sg-cross');
    if (!c || !svg || !tip) return;
    const box = svg.getBoundingClientRect(), sx = (event.clientX - box.left) / box.width * W;
    if (sx < L - 6 || sx > L + PW + 6) { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); return; }
    const n = c.series[0].pts.length, i = Math.max(0, Math.min(n - 1, Math.round((sx - L) / PW * (n - 1)))), px = L + i / (n - 1) * PW;
    cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible');
    tip.innerHTML = '<strong>' + esc(timeLabel(i, n, c.every || 1)) + '</strong>' + c.series.map((s, si) => '<span><i class="s' + (si + 1) + '"></i>' + esc(s.name) + ' <b>' + esc(fmt(s.pts[i], c.unit)) + '</b></span>').join('');
    tip.hidden = false;
    const left = px / W * box.width;
    tip.style.left = Math.min(Math.max(left, 70), box.width - 70) + 'px';
  }
  if (root.document && root.document.addEventListener) root.document.addEventListener('pointermove', onMove, {passive: true});

  // ---------- game ----------
  function stats() {
    const done = rounds.filter(r => attempt(r.id).first), firsts = done.map(r => attempt(r.id).first);
    const ms = firsts.map(f => f.ms).sort((a, b) => a - b);
    return {
      done: done.length, total: rounds.length,
      correct: firsts.filter(f => f.correct).length,
      fast: firsts.filter(f => f.correct && f.ms <= FAST_MS).length,
      median: ms.length ? ms[Math.floor(ms.length / 2)] : null,
      xp: firsts.reduce((n, f) => n + xpFor(f), 0),
      days: firsts.map(f => String(f.at).slice(0, 10)),
      has: id => !!attempt(id).first
    };
  }
  const xpFor = f => 10 + (f.correct ? 10 : 0) + (f.correct && f.ms <= FAST_MS ? 5 : 0);
  function next(after) {
    const start = after ? rounds.findIndex(r => r.id === after) + 1 : 0;
    return rounds.slice(start).concat(rounds.slice(0, start)).find(r => !attempt(r.id).first && r.id !== after) || null;
  }
  // Today's warm-up: the next unread graph, or a rotating replay once all are read.
  function daily(day) { return next() || rounds[day % rounds.length]; }
  const secs = ms => ms < 60000 ? Math.round(ms / 1000) + ' s' : Math.floor(ms / 60000) + ' min ' + Math.round(ms % 60000 / 1000) + ' s';

  const levelClass = {Starter: 'green', Core: 'blue', Advanced: 'hot'};
  function card(r) {
    const a = attempt(r.id), status = a.first ? (a.first.correct ? '<span class="oc-status done">✓ Read in ' + secs(a.first.ms) + '</span>' : '<span class="oc-status">✗ Misread · review it</span>') : '<span class="oc-status">Unread</span>';
    return '<a class="card sg-card" href="#signals-' + esc(r.id) + '"><div class="oc-card-top"><span class="pill ' + levelClass[r.level] + '">' + esc(r.level) + '</span>' + status + '</div>' + spark(r) + '<h3>' + esc(r.title) + '</h3><p class="small muted">' + esc(r.service) + '</p></a>';
  }
  function home() {
    const st = stats(), nx = next();
    return '<section class="oc-hero sg-hero"><div><div class="eyebrow">Read the graph · ' + rounds.length + ' dashboards</div><h1>Read the graph like on-call does.</h1><p>Two-minute reps. A dashboard, a little context, one question: what is happening? On a real page you decide your first move from a few panels in under a minute. Train the shapes: sawtooth, step, cliff, a tail without CPU, backlog, metastable retries, runway and the seasonal false alarm.</p><div class="backup">' +
      (nx ? '<a class="btn primary" href="#signals-' + esc(nx.id) + '">Read the next graph · 2 min</a>' : '<span class="pill green">All graphs read</span>') + '</div></div>' +
      '<div class="sg-hero-chart" aria-hidden="true">' + chart(rounds[0], 0, true).replace(/<details[\s\S]*<\/details>/, '') + '</div></section>' +
      '<div class="stats">' + [[st.done + '/' + st.total, 'Graphs read'], [st.done ? Math.round(st.correct / st.done * 100) + '%' : '—', 'First-read accuracy'], [st.median === null ? '—' : secs(st.median), 'Median time to answer'], [st.xp, 'Signal XP']].map(([v, l]) => '<div class="card stat"><strong>' + v + '</strong><span>' + l + '</span></div>').join('') + '</div>' +
      '<div class="sg-grid">' + rounds.map(card).join('') + '</div>' +
      '<p class="footer">Simulated data: each panel is generated to show a real failure shape from a fictional service. Accuracy uses your first answer; time is measured from opening the graph. Under 30 seconds and right earns a speed bonus.</p>';
  }
  function roundView(id) {
    const r = byId[id], a = attempt(id), revealed = a.latest !== null, idx = byId[id] ? rounds.indexOf(r) : 0;
    if (!revealed && !shownAt[id]) shownAt[id] = Date.now();
    const correct = revealed && a.latest === r.answer;
    const nx = next(id);
    return '<div class="page-intro"><div><div class="eyebrow muted"><a href="#signals">Read the graph</a> · ' + (idx + 1) + ' of ' + rounds.length + ' · ' + esc(r.level) + '</div><h1>' + esc(r.title) + '</h1><p class="muted">' + esc(r.service) + ' · ' + esc(r.window) + '</p></div>' + (a.first ? '<span class="pill ' + (a.first.correct ? 'green' : 'hot') + '">First read: ' + (a.first.correct ? 'right' : 'missed') + ' · ' + secs(a.first.ms) + '</span>' : '<span class="pill">⏱ the clock is running</span>') + '</div>' +
      '<section class="card card-body sg-board"><p class="sg-context"><span class="eyebrow muted">Context</span> ' + esc(r.context) + '</p><div class="sg-panels' + (r.charts.length > 1 ? ' two' : '') + '">' + r.charts.map((_, ci) => chart(r, ci, revealed)).join('') + '</div><p class="small muted sg-sim">Simulated data · hover a panel for values</p></section>' +
      '<section class="card card-body sg-question"><h2>' + esc(r.ask) + '</h2><div class="mind-options">' + order(r).map((i, k) => {
        const cls = revealed ? (i === r.answer ? ' best' : i === a.latest ? ' chosen' : '') : '';
        return '<div class="mind-option' + cls + '"><button class="answer' + (revealed && i === a.latest ? ' selected' : '') + '" data-sg-action="answer" data-sg-id="' + esc(id) + '" data-index="' + i + '"' + (revealed ? ' disabled' : '') + '><span class="letter">' + String.fromCharCode(65 + k) + '</span><span>' + esc(r.options[i]) + '</span>' + (revealed && i === r.answer ? '<span class="sg-tag ok">✓ Best read</span>' : revealed && i === a.latest ? '<span class="sg-tag no">✗ Your answer</span>' : '') + '</button></div>';
      }).join('') + '</div></section>' +
      (revealed ? '<section class="card card-body sg-reveal ' + (correct ? 'right' : 'wrong') + '"><div class="sg-verdict"><span class="sg-verdict-icon" aria-hidden="true">' + (correct ? '✓' : '✗') + '</span><div><h2>' + (correct ? 'Good read.' : 'Not quite. Here is the tell.') + '</h2>' + (a.first && a.tries === 1 ? '<p class="small muted">Answered in ' + secs(a.first.ms) + (a.first.correct && a.first.ms <= FAST_MS ? ' · speed bonus' : '') + ' · +' + xpFor(a.first) + ' XP</p>' : '<p class="small muted">Practice attempt. Your first read stays on record.</p>') + '</div></div>' +
        '<p>' + esc(r.why) + '</p><dl class="rv-dl"><dt>Check next</dt><dd><code class="sg-check">' + esc(r.check) + '</code></dd><dt>The common misread</dt><dd>' + esc(r.misread) + '</dd></dl><div class="backup">' + (r.shift ? '<a class="btn small" href="#oncall-' + esc(r.shift) + '">Work this incident: on-call shift</a>' : '') + (r.weeks || []).map(w => '<a class="btn small" href="#field-' + String(w).padStart(2, '0') + '">Field guide · week ' + (root.SQPath ? root.SQPath.week(w) : w) + '</a>').join('') + '</div></section>' +
        '<div class="actions"><button class="btn" data-sg-action="retry" data-sg-id="' + esc(id) + '">Answer again</button>' + (nx ? '<a class="btn primary" href="#signals-' + esc(nx.id) + '">Next graph →</a>' : '<a class="btn primary" href="#signals">All graphs read · back to the board</a>') + '</div>' : '<p class="small muted">Your first answer and its time are kept. Take a breath, read the axes, then commit.</p>');
  }
  function handle(target, rerender, notify) {
    const action = target.dataset.sgAction; if (!action) return false;
    const id = target.dataset.sgId, r = byId[id]; if (!r) return true;
    const a = attempt(id);
    if (action === 'answer' && a.latest === null) {
      const choice = Number(target.dataset.index); if (!Number.isInteger(choice) || choice < 0 || choice >= r.options.length) return true;
      const ms = Math.max(0, Date.now() - (shownAt[id] || Date.now()));
      const first = a.first || {choice, correct: choice === r.answer, ms, at: new Date().toISOString()};
      state.rounds[id] = {first, latest: choice, tries: a.tries + 1}; save();
      if (!a.first) notify(first.correct ? 'Good read · +' + xpFor(first) + ' XP' : 'Misread. The tell is highlighted on the chart.');
    }
    if (action === 'retry') { state.rounds[id] = {...a, latest: null}; save(); shownAt[id] = Date.now(); }
    rerender();
    return true;
  }
  function summary() {
    const st = stats();
    return '<section class="card card-body" style="margin-bottom:24px"><h2>Graph reading</h2><p>' + st.done + '/' + st.total + ' dashboards read · ' + st.correct + ' right on the first read · ' + st.fast + ' under 30 seconds' + (st.median !== null ? ' · median ' + secs(st.median) : '') + '.</p><div class="backup"><button class="btn" data-view="signals">Read the next graph</button></div></section>';
  }
  function journal() {
    const done = rounds.filter(r => attempt(r.id).first);
    if (!done.length) return [];
    return ['## Graph reading', '', ...done.map(r => { const f = attempt(r.id).first; return '- ' + r.title + ': ' + (f.correct ? 'right' : 'missed') + ' in ' + secs(f.ms) + ' (answered: ' + r.options[f.choice] + ')'; }), ''];
  }
  function forWeek(week) {
    const list = rounds.filter(r => (r.weeks || []).includes(week));
    if (!list.length) return '';
    return '<section class="card card-body"><h2>Dashboards that show this week’s failure</h2><p class="muted">Two-minute reps: recognise the shape before you open a terminal.</p><div class="sg-grid">' + list.map(card).join('') + '</div></section>';
  }

  const isRoute = route => route === 'signals' || (route.startsWith('signals-') && !!byId[route.slice(8)]);
  const render = route => route === 'signals' ? home() : roundView(route.slice(8));
  root.SQSignals = {
    rounds, byId, isRoute, render, handle, stats, next, daily, order, chart, summary, journal, forWeek, parse, blank, xpFor,
    snapshot: () => JSON.parse(JSON.stringify(state)),
    restore: value => { state = parse(value); blocked = false; return save(); },
    hasRecords: () => Object.keys(state.rounds).length > 0,
    status: () => ({blocked, failed})
  };
})(globalThis);
