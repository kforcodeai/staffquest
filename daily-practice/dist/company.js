/* Stage 1 · See the company (#map). Four weeks, five rungs each: Learn, See it, Practise, Bridge, Test.
   Practice gives feedback at once and hints are free. A test shows nothing until it is submitted; the first
   submission is kept and retakes are practice. Gate 0 (the week 4 test) at the pass mark, finishing every rung,
   or choosing to skip completes the stage. Stored in staffquest.map.v1. */
(function (root) {
  'use strict';
  const data = root.SQ_COMPANY, KEY = 'staffquest.map.v1';
  const weeks = data.weeks, rungs = data.rungs, RUNG_KEYS = rungs.map(r => r.key);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const isObject = v => v && typeof v === 'object' && !Array.isArray(v);
  const MAX_TEXT = 4000;

  // Every question, with the week and rung it belongs to.
  const questions = {}, rungQuestions = {}, artifacts = {}, fields = new Set();
  for (const w of weeks) {
    for (const key of RUNG_KEYS) {
      const list = key === 'learn' ? w.learn : (w[key] && w[key].questions) || [];
      rungQuestions[w.n + '-' + key] = list;
      for (const q of list) questions[q.id] = {...q, week: w.n, rung: key};
    }
    for (const a of w.see.artifacts) artifacts[a.id] = a;
    fields.add('w' + w.n + '-predict');
    for (const f of (w.bridge.fields || [])) fields.add(f.id);
  }
  const sizeOf = q => q.kind === 'order' ? 2 : q.kind === 'spot' ? (q.code || artifacts[q.artifact].code).length : q.options.length;
  const codeOf = q => q.code || artifacts[q.artifact].code;

  let storage, blocked = false;
  try { storage = root.localStorage; } catch { storage = null; }
  const blank = () => ({version: 1, answers: {}, orders: {}, done: {}, text: {}, tests: {}, skipped: null});

  function parse(value) {
    const raw = typeof value === 'string' ? JSON.parse(value) : value;
    const invalid = () => { throw new Error('Unsupported company-map backup. Your existing record was kept.'); };
    if (!isObject(raw) || raw.version !== 1) invalid();
    const date = v => typeof v === 'string' && v.length <= 40 && Number.isFinite(Date.parse(v));
    const out = blank();
    for (const name of ['answers', 'orders', 'done', 'text', 'tests']) if (raw[name] !== undefined && !isObject(raw[name])) invalid();
    for (const [id, a] of Object.entries(raw.answers || {})) {
      const q = questions[id], n = q && sizeOf(q);
      const ok = v => Number.isInteger(v) && v >= 0 && v < n;
      if (!q || !isObject(a) || !ok(a.first) || !ok(a.latest) || !Number.isSafeInteger(a.n) || a.n < 1 || a.n > 10000) invalid();
      out.answers[id] = {first: a.first, latest: a.latest, n: a.n};
    }
    for (const [id, list] of Object.entries(raw.orders || {})) {
      const q = questions[id];
      if (!q || q.kind !== 'order' || !Array.isArray(list) || list.length !== q.items.length || [...list].sort((a, b) => a - b).some((v, i) => v !== i)) invalid();
      out.orders[id] = list.slice();
    }
    for (const [key, at] of Object.entries(raw.done || {})) {
      if (!/^[1-4]-(learn|see|practise|bridge|test)$/.test(key) || !date(at)) invalid();
      out.done[key] = at;
    }
    for (const [id, text] of Object.entries(raw.text || {})) {
      if (!fields.has(id) || typeof text !== 'string' || text.length > MAX_TEXT) invalid();
      out.text[id] = text;
    }
    const result = r => isObject(r) && Number.isInteger(r.correct) && Number.isInteger(r.total) && r.total > 0 && r.correct >= 0 && r.correct <= r.total &&
      Number.isInteger(r.score) && r.score >= 0 && r.score <= 100 && date(r.at);
    for (const [w, t] of Object.entries(raw.tests || {})) {
      if (!/^[1-4]$/.test(w) || !isObject(t) || !result(t.first) || !result(t.latest) || typeof t.open !== 'boolean') invalid();
      out.tests[w] = {first: {...t.first}, latest: {...t.latest}, open: t.open};
    }
    if (!(raw.skipped === null || raw.skipped === undefined || date(raw.skipped))) invalid();
    out.skipped = raw.skipped || null;
    return out;
  }

  let state = blank();
  try { const saved = storage ? storage.getItem(KEY) : null; if (saved) state = parse(saved); } catch { blocked = true; }
  function save() {
    if (blocked || !storage) return false;
    try { storage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
  }

  // ---------- progress ----------
  const rungId = (w, key) => w + '-' + key;
  const isDone = (w, key) => !!state.done[rungId(w, key)];
  const gate = () => state.tests['4'] || null;
  const passed = () => !!gate() && (gate().first.score >= data.passMark || gate().latest.score >= data.passMark);
  const allDone = () => weeks.every(w => RUNG_KEYS.every(k => isDone(w.n, k)));
  const complete = () => !!state.skipped || passed() || allDone();
  function nextRung() {
    for (const w of weeks) for (const k of RUNG_KEYS) if (!isDone(w.n, k)) return {week: w.n, key: k};
    return {week: 4, key: 'test'};
  }
  const currentWeek = () => nextRung().week;
  function stats() {
    const done = Object.keys(state.done).length, firsts = Object.entries(state.tests).map(([, t]) => t.first);
    const xp = Object.keys(state.done).filter(k => !k.endsWith('-test')).length * 15 + firsts.reduce((n, f) => n + 20 + Math.round(f.score * 0.3), 0);
    return {done, total: weeks.length * RUNG_KEYS.length, xp, passed: passed(), gate: gate() ? gate().first.score : null,
      days: Object.values(state.done).concat(firsts.map(f => f.at)).map(d => String(d).slice(0, 10))};
  }

  // ---------- answering ----------
  function hash(text) { let h = 0; for (const c of String(text)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); }
  function displayOrder(n, seed) {
    const order = Array.from({length: n}, (_, i) => i);
    let h = hash(seed) || 1;
    for (let i = n - 1; i > 0; i--) { h = (h * 1103515245 + 12345) & 0x7fffffff; const j = h % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    if (order.every((v, i) => v === i)) order.push(order.shift());
    return order;
  }
  const arrangement = q => state.orders[q.id] || displayOrder(q.items.length, q.id);
  const orderCorrect = q => arrangement(q).every((v, i) => v === i);
  const isTest = q => q.rung === 'test';
  const testOpen = w => !state.tests[w] || state.tests[w].open;
  const showFeedback = q => !isTest(q) || !testOpen(q.week);
  const answered = q => q.kind === 'order' ? (isTest(q) ? true : !!state.answers[q.id]) : !!state.answers[q.id];
  const correct = q => q.kind === 'order' ? orderCorrect(q) : !!state.answers[q.id] && state.answers[q.id].latest === q.answer;
  function record(q, value) {
    const old = state.answers[q.id];
    state.answers[q.id] = {first: old ? old.first : value, latest: value, n: old ? old.n + 1 : 1};
  }

  // ---------- views ----------
  const diagram = d => root.SQDiagram ? '<div class="lesson-diagram">' + root.SQDiagram.flow(d.nodes, {title: 'Journey: ' + d.nodes.join(' to '), caption: d.caption}) + '</div>' : '';
  const route = (w, key) => '#map-' + w + (key ? '-' + key : '');
  const hint = q => !isTest(q) && q.hint ? '<details class="cm-hint"><summary>Hint (free)</summary><p>' + esc(q.hint) + '</p></details>' : '';
  function feedback(q) {
    if (!showFeedback(q) || !answered(q)) return '';
    if (q.kind === 'order' && !isTest(q) && !state.answers[q.id]) return '';
    const ok = correct(q), first = state.answers[q.id];
    return '<p class="feedback ' + (ok ? '' : 'wrong') + '" role="status"><strong>' + (ok ? 'Yes.' : 'Not quite.') + '</strong> ' + esc(q.why) + '</p>' +
      (!isTest(q) && first && first.first !== (q.kind === 'order' ? 1 : q.answer) && ok ? '<p class="small muted">Your first attempt stays in your record. Getting there is the point.</p>' : '');
  }
  function codeBlock(lines, opts = {}) {
    const noted = new Map((opts.notes || []).map(([i, note], k) => [i, k + 1]));
    return '<div class="rv-code cm-code" role="' + (opts.q ? 'group' : 'presentation') + '"' + (opts.q ? ' aria-label="Code lines: choose one"' : '') + '>' + lines.map((text, i) => {
      const a = opts.q && state.answers[opts.q.id], picked = a && a.latest === i, reveal = opts.q && showFeedback(opts.q) && a;
      const cls = 'rv-line' + (noted.has(i) ? ' cm-noted' : '') + (picked ? ' flagged' : '') + (reveal && i === opts.q.answer ? ' cm-right' : '');
      const inner = '<span class="rv-num">' + (i + 1) + '</span><code>' + esc(text) + '</code>' + (noted.has(i) ? '<span class="cm-mark" aria-hidden="true">' + noted.get(i) + '</span>' : '');
      return opts.q ? '<button class="' + cls + '" data-cm-action="answer" data-cm-q="' + esc(opts.q.id) + '" data-index="' + i + '" aria-pressed="' + !!picked + '">' + inner + '</button>' : '<div class="' + cls + '">' + inner + '</div>';
    }).join('') + '</div>';
  }
  function question(q, n) {
    const head = '<fieldset class="question cm-q"><legend>' + n + '. ' + esc(q.ask) + '</legend>';
    if (q.kind === 'choice') {
      const a = state.answers[q.id];
      return head + displayOrder(q.options.length, q.id + 'o').map((idx, d) => {
        const sel = a && a.latest === idx;
        return '<button class="answer ' + (sel ? 'selected' : '') + '" data-cm-action="answer" data-cm-q="' + esc(q.id) + '" data-index="' + idx + '" aria-pressed="' + !!sel + '"><span class="letter">' + String.fromCharCode(65 + d) + '</span><span>' + esc(q.options[idx]) + '</span></button>';
      }).join('') + feedback(q) + hint(q) + '</fieldset>';
    }
    if (q.kind === 'spot') return head + codeBlock(codeOf(q), {q}) + '<p class="small muted">Click a line to choose it.</p>' + feedback(q) + hint(q) + '</fieldset>';
    // order: move items up and down, then check (practice) or submit with the test.
    const list = arrangement(q), checked = showFeedback(q) && (isTest(q) || !!state.answers[q.id]);
    return head + '<ol class="cm-order">' + list.map((item, pos) => '<li class="' + (checked ? (item === pos ? 'ok' : 'off') : '') + '"><span class="cm-order-n">' + (pos + 1) + '</span><span class="cm-order-text">' + esc(q.items[item]) + '</span>' +
      '<span class="cm-order-moves"><button class="btn small quiet" data-cm-action="move" data-cm-q="' + esc(q.id) + '" data-index="' + pos + '" data-dir="-1" aria-label="Move up: ' + esc(q.items[item]) + '"' + (pos === 0 ? ' disabled' : '') + '>↑</button>' +
      '<button class="btn small quiet" data-cm-action="move" data-cm-q="' + esc(q.id) + '" data-index="' + pos + '" data-dir="1" aria-label="Move down: ' + esc(q.items[item]) + '"' + (pos === list.length - 1 ? ' disabled' : '') + '>↓</button></span></li>').join('') + '</ol>' +
      (isTest(q) ? '' : '<div class="actions"><button class="btn small" data-cm-action="check" data-cm-q="' + esc(q.id) + '">' + (state.answers[q.id] ? 'Check again' : 'Check my order') + '</button></div>') +
      feedback(q) + (checked && !correct(q) ? '<details class="cm-hint"><summary>Show the order</summary><ol>' + q.items.map(t => '<li>' + esc(t) + '</li>').join('') + '</ol></details>' : '') + hint(q) + '</fieldset>';
  }
  const questionList = list => list.map((q, i) => question(questions[q.id], i + 1)).join('');

  function ladder(w, active) {
    return '<ol class="cm-ladder" aria-label="This week’s steps">' + rungs.map((r, i) => {
      const done = isDone(w, r.key);
      return '<li class="' + (r.key === active ? 'active ' : '') + (done ? 'done' : '') + '"><a href="' + route(w, r.key) + '"' + (r.key === active ? ' aria-current="step"' : '') + '><span class="cm-ladder-n">' + (done ? '✓' : i + 1) + '</span><span><strong>' + esc(r.label) + '</strong><span class="small muted">' + esc(r.day) + ' · ' + r.minutes + ' min</span></span></a></li>';
    }).join('') + '</ol>';
  }
  function finishBar(w, key) {
    const list = rungQuestions[rungId(w, key)].map(q => questions[q.id]);
    const i = RUNG_KEYS.indexOf(key), nextKey = RUNG_KEYS[i + 1];
    const next = nextKey ? route(w, nextKey) : w < weeks.length ? route(w + 1, 'learn') : '#today';
    const nextLabel = nextKey ? 'Next: ' + rungs[i + 1].label : w < weeks.length ? 'Next: week ' + (w + 1) : 'Back to Today';
    if (key === 'test') {
      const t = state.tests[w], missing = list.filter(q => !answered(q)).length;
      if (t && !t.open) return '<section class="card card-body cm-result"><div class="eyebrow muted">' + (w === 4 ? 'Gate 0' : 'Week ' + w + ' test') + '</div><h2>' + t.latest.correct + ' of ' + t.latest.total + ' · ' + t.latest.score + '%</h2>' +
        '<p class="muted">First attempt: ' + t.first.score + '%' + (t.latest.at !== t.first.at ? ' · latest retake: ' + t.latest.score + '%' : '') + '. ' + (w === 4 ? (passed() ? 'You passed Gate 0. The platform track starts at week 5.' : 'The pass mark is ' + data.passMark + '%. Revisit the weeks behind the questions you missed, then retake it.') : 'Each answer below shows why.') + '</p>' +
        '<div class="actions"><button class="btn" data-cm-action="retake" data-cm-week="' + w + '">Retake (practice)</button><a class="btn primary" href="' + (w === 4 && complete() ? '#today' : next) + '">' + (w === 4 && complete() ? 'Continue to week 5' : esc(nextLabel)) + ' →</a></div></section>';
      return '<div class="actions cm-finish"><span class="small muted">' + (missing ? missing + ' unanswered. ' : '') + 'Nothing is revealed until you submit. Your first submission is kept.</span><button class="btn primary" data-cm-action="submit" data-cm-week="' + w + '"' + (missing ? ' disabled' : '') + '>Submit test</button></div>';
    }
    const missing = list.filter(q => !answered(q)).length;
    return '<div class="actions cm-finish">' + (isDone(w, key) ? '<span class="pill green">Done</span><a class="btn primary" href="' + next + '">' + esc(nextLabel) + ' →</a>' :
      '<span class="small muted">' + (missing ? 'Answer ' + missing + ' more to finish this step. Wrong answers are fine.' : 'Ready when you are.') + '</span><button class="btn primary" data-cm-action="done" data-cm-week="' + w + '" data-cm-rung="' + key + '"' + (missing ? ' disabled' : '') + '>Finish ' + esc(rungs[i].label.toLowerCase()) + '</button>') + '</div>';
  }

  function learnView(w) {
    return '<section class="card card-body"><span class="eyebrow muted">Predict first</span><h2>' + esc(w.hook) + '</h2>' +
      '<label class="field" for="cm-predict">Your answer, before reading on</label><textarea id="cm-predict" data-cm-field="w' + w.n + '-predict" maxlength="' + MAX_TEXT + '" placeholder="Write a list. Guesses are fine: you will compare it with the map at the end of the week.">' + esc(state.text['w' + w.n + '-predict'] || '') + '</textarea></section>' +
      '<section class="card card-body lesson"><span class="eyebrow muted">The mental model</span><h2>' + esc(w.title) + '</h2>' + w.primer.map(p => '<p>' + esc(p) + '</p>').join('') + diagram(w.diagram) +
      '<h3>Terms, and where they sit on the map</h3><dl class="terms">' + w.terms.map(([t, d, where]) => '<div class="term"><dt>' + esc(t) + '</dt><dd>' + esc(d) + ' <span class="cm-where">On the map: ' + esc(where) + '</span></dd></div>').join('') + '</dl></section>' +
      '<section class="card card-body"><span class="eyebrow muted">Check yourself</span><h2>Three quick questions</h2><p class="muted">Feedback appears as soon as you answer.</p>' + questionList(w.learn) + '</section>';
  }
  function seeView(w) {
    const s = w.see, g = s.graph && root.SQSignals && root.SQSignals.byId[s.graph];
    return '<section class="card card-body"><span class="eyebrow muted">Worked example</span><h2>Follow it through real artifacts</h2><p>' + esc(s.intro) + '</p></section>' +
      s.artifacts.map(a => '<section class="card cm-artifact"><header class="cm-artifact-head"><span class="eyebrow muted">' + esc(a.hop) + '</span><strong>' + esc(a.title) + '</strong></header>' + codeBlock(a.code, {notes: a.notes}) +
        '<ol class="cm-notes">' + a.notes.map(([line, note], k) => '<li><span class="cm-mark" aria-hidden="true">' + (k + 1) + '</span><span><strong>Line ' + (line + 1) + '.</strong> ' + esc(note) + '</span></li>').join('') + '</ol></section>').join('') +
      '<section class="card card-body"><span class="eyebrow muted">Two checks</span><h2>Spot the line</h2>' + questionList(s.questions) + '</section>' +
      (g ? '<a class="card ready-link" href="#signals-' + esc(g.id) + '"><span><strong>Two-minute warm-up: ' + esc(g.title) + '</strong><span class="small muted">Read a dashboard for the journey you just followed.</span></span><span class="go">Open →</span></a>' : '');
  }
  function practiseView(w) {
    return '<section class="card card-body"><span class="eyebrow muted">Guided practice</span><h2>Trace it, then place each failure</h2><p>' + esc(w.practise.intro) + '</p><p class="small muted">Ask the five connection questions as you go: ' + esc(data.connections.join(' · ')) + '</p></section>' +
      '<section class="card card-body">' + questionList(w.practise.questions) + '</section>';
  }
  function bridgeView(w) {
    const b = w.bridge;
    return '<section class="card card-body"><span class="eyebrow muted">From question to command</span><h2>The real commands behind this week</h2><p>' + esc(b.intro) + '</p>' +
      '<div class="cm-table-wrap"><table class="cm-table"><thead><tr><th scope="col">The question</th><th scope="col">The command</th><th scope="col">What it tells you</th></tr></thead><tbody>' +
      b.commands.map(([q, cmd, tells]) => '<tr><td>' + esc(q) + '</td><td><code>' + esc(cmd) + '</code></td><td class="small muted">' + esc(tells) + '</td></tr>').join('') + '</tbody></table></div>' +
      '<div class="backup">' + b.labs.map(([label, url]) => '<a class="btn small" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a>').join('') + '</div></section>' +
      (b.fields ? '<section class="card card-body"><span class="eyebrow muted">Transfer · the most useful hour of this stage</span><h2>Map the company you work for</h2><p class="muted">Answer from what you can see or ask about. Write “unknown” where you do not know: those are your questions for the owners. Then ask an owner of each part to review it. Never paste secrets, credentials or customer data here.</p>' +
        b.fields.map(f => '<label class="field" for="cm-' + esc(f.id) + '">' + esc(f.label) + '</label><textarea id="cm-' + esc(f.id) + '" data-cm-field="' + esc(f.id) + '" maxlength="' + MAX_TEXT + '" placeholder="' + esc(f.placeholder) + '">' + esc(state.text[f.id] || '') + '</textarea>').join('') + '</section>' : '') +
      '<section class="card card-body"><span class="eyebrow muted">Choose the command</span>' + questionList(b.questions) + '</section>';
  }
  function testView(w) {
    const t = state.tests[w.n];
    return '<section class="card card-body"><span class="eyebrow muted">' + (w.gate ? 'Gate 0 · unseen company' : 'Test · unseen company') + '</span><h2>' + (w.gate ? 'Map a company you have never seen' : 'Same journeys, new company') + '</h2><p>' + esc(w.test.intro) + '</p>' +
      (t && !t.open ? '' : '<p class="small muted">No hints and no feedback until you submit. Take it when you are ready; retakes are practice.</p>') + '</section>' +
      '<section class="card card-body">' + questionList(w.test.questions) + '</section>';
  }

  function home() {
    const st = stats(), nx = nextRung();
    return '<section class="cm-hero card card-body"><div class="eyebrow">Stage 1 · weeks 1–4 · no terminal</div><h1>See the company first.</h1><p>Before you debug a pod, know where it lives. Four weeks build one map of how a large company runs: its projects and network, clusters and pods, the identities that connect them, how changes reach production, and where signals and data go. Every later week zooms into a box on this map.</p>' +
      '<div class="backup">' + (complete() && !state.skipped ? '<span class="pill green">Stage 1 complete</span><a class="btn" href="#today">Continue on Today</a>' :
        '<a class="btn primary" href="' + route(nx.week, nx.key) + '">' + (st.done ? 'Continue' : 'Start') + ' · week ' + nx.week + ', ' + esc(rungs[RUNG_KEYS.indexOf(nx.key)].label) + '</a>' + (state.skipped ? '<button class="btn" data-cm-action="resume">Put stage 1 back on Today</button>' : '<a class="btn" href="#map-4-test">Know this already? Take Gate 0</a>')) + '</div></section>' +
      '<section class="card card-body"><span class="eyebrow muted">The one-screen map</span><h2>Acme, the company in every exercise</h2><pre class="cm-map" tabindex="0" aria-label="Acme’s organisation, projects, cluster and teams">' + esc(data.map.join('\n')) + '</pre>' +
      '<p class="small muted">Each week fills in more of this picture. The on-call shifts later in the path happen inside these boxes.</p></section>' +
      '<section class="card card-body"><span class="eyebrow muted">Seven journeys</span><h2>How the boxes connect</h2><ol class="cm-journeys">' + data.journeys.map(j => '<li><strong>' + esc(j.title) + '</strong> <span class="pill">' + 'Week ' + j.week + '</span>' + (j.isNew ? ' <span class="pill blue">New</span>' : '') + '<p class="small muted">' + esc(j.path.join(' → ')) + '</p></li>').join('') + '</ol>' +
      '<h3>Ask these five questions of every journey</h3><ol>' + data.connections.map(c => '<li>' + esc(c) + '</li>').join('') + '</ol></section>' +
      '<div class="phase-head"><h2>Four weeks</h2><span class="pill">' + st.done + '/' + st.total + ' steps</span></div><div class="week-list">' + weekRows() + '</div>' +
      '<p class="footer">Fictional companies (Acme, Tidewell) and real artifact formats, trimmed for teaching. A map you build of your own company, reviewed by its owners, is the evidence that counts.</p>';
  }
  function weekRows() {
    return weeks.map(w => {
      const n = RUNG_KEYS.filter(k => isDone(w.n, k)).length, t = state.tests[w.n];
      return '<article class="card week-row"><div class="week-number">' + String(w.n).padStart(2, '0') + '</div><div><h3><a href="' + route(w.n) + '">' + esc(w.title) + '</a></h3><p>' + n + '/5 steps' + (t ? ' · test ' + t.first.score + '%' : '') + (w.gate ? ' · Gate 0' : '') + '</p></div><div class="days" aria-label="Week ' + w.n + ' steps">' +
        rungs.map((r, i) => '<a class="day-button ' + (isDone(w.n, r.key) ? 'complete' : '') + '" href="' + route(w.n, r.key) + '" aria-label="Week ' + w.n + ', ' + esc(r.label) + (isDone(w.n, r.key) ? ', done' : '') + '" title="' + esc(r.label) + '">' + (isDone(w.n, r.key) ? '✓' : i + 1) + '</a>').join('') + '</div></article>';
    }).join('');
  }
  function weekView(n, key) {
    const w = weeks[n - 1], r = rungs[RUNG_KEYS.indexOf(key)];
    const body = {learn: learnView, see: seeView, practise: practiseView, bridge: bridgeView, test: testView}[key](w);
    return '<div class="page-intro"><div><a href="#map">Stage 1 · See the company</a><h1>' + esc(w.title) + '</h1><p class="muted">Week ' + n + ' · ' + esc(r.day) + ' · ' + esc(r.label) + ' · about ' + r.minutes + ' min. ' + esc(r.what) + '</p></div></div>' +
      ladder(n, key) + '<div class="field-stack">' + body + finishBar(n, key) + '</div>';
  }
  function render(view) {
    const m = /^map-([1-4])(?:-(learn|see|practise|bridge|test))?$/.exec(view);
    if (!m) return home();
    const n = Number(m[1]), key = m[2] || RUNG_KEYS.find(k => !isDone(n, k)) || 'learn';
    return weekView(n, key);
  }

  // Today, while stage 1 is in progress: this week's five steps, one of them up next.
  function today() {
    const nx = nextRung(), w = weeks[nx.week - 1], g = gate();
    return '<section class="today-head"><div><div class="eyebrow muted">Week ' + w.n + ' · ' + esc(rungs[RUNG_KEYS.indexOf(nx.key)].day) + ' · Stage 1 · See the company</div><h1>Today’s practice</h1><p class="muted">' + esc(w.title) + '. One step a day, about an hour. No terminal yet: first learn how the company fits together.</p></div></section>' +
      (g && !passed() ? '<div class="callout"><strong>Gate 0: ' + g.first.score + '% (pass mark ' + data.passMark + '%).</strong><p class="small">Work through the weeks below, then retake it. The questions you missed point to the week to revisit.</p></div>' : '') +
      '<ol class="loop five" aria-label="This week’s steps">' + rungs.map((r, i) => {
        const done = isDone(w.n, r.key), up = r.key === nx.key;
        return '<li class="loop-step ' + (done ? 'done' : up ? 'next' : 'todo') + ' k-map"><a class="card loop-card" href="' + route(w.n, r.key) + '"><span class="loop-top"><span class="loop-n">' + (done ? '✓' : i + 1) + '</span><span class="eyebrow muted">' + esc(r.label) + '</span></span><strong>' + esc(r.what) + '</strong><span class="small muted loop-sub">' + esc(w.short) + ' · ' + r.minutes + ' min</span><span class="loop-foot"><span class="go">' + (done ? 'Review' : up ? 'Start' : 'Open') + ' →</span><span class="xp">' + (r.key === 'test' ? '+20–50 XP' : '+15 XP') + '</span></span>' + (up ? '<span class="up-next">Up next</span>' : '') + '</a></li>';
      }).join('') + '</ol>' +
      '<div class="callout cm-skip"><strong>Already work with cloud, Kubernetes and IAM?</strong><p class="small">Take Gate 0 now: pass it and the platform track starts. Or skip ahead; the company map stays in the menu.</p><div class="backup"><a class="btn small primary" href="#map-4-test">Take Gate 0 · 20 min</a><button class="btn small" data-cm-action="skip">Skip to week 5</button><a class="btn small" href="#map">See the whole map</a></div></div>';
  }

  // ---------- events ----------
  function handle(target, rerender, notify) {
    const action = target.dataset.cmAction;
    if (!action) return false;
    const q = questions[target.dataset.cmQ];
    if (action === 'answer' && q) {
      if (isTest(q) && !testOpen(q.week)) return true;
      record(q, Number(target.dataset.index));
    }
    if (action === 'move' && q) {
      if (isTest(q) && !testOpen(q.week)) return true;
      const list = arrangement(q).slice(), i = Number(target.dataset.index), j = i + Number(target.dataset.dir);
      if (j >= 0 && j < list.length) { [list[i], list[j]] = [list[j], list[i]]; state.orders[q.id] = list; }
    }
    if (action === 'check' && q && q.kind === 'order' && !isTest(q)) record(q, orderCorrect(q) ? 1 : 0);
    if (action === 'done') {
      const w = Number(target.dataset.cmWeek), key = target.dataset.cmRung;
      if (!rungQuestions[rungId(w, key)] || key === 'test') return true;
      if (rungQuestions[rungId(w, key)].some(x => !answered(questions[x.id]))) { notify('Answer each question first. Wrong answers are fine.'); return true; }
      state.done[rungId(w, key)] = state.done[rungId(w, key)] || new Date().toISOString();
      notify(save() ? 'Step done. +15 XP.' : 'Done in memory. Storage is unavailable; export a backup.');
    }
    if (action === 'submit') {
      const w = Number(target.dataset.cmWeek), list = (rungQuestions[rungId(w, 'test')] || []).map(x => questions[x.id]);
      if (!list.length || !testOpen(w)) return true;
      if (list.some(x => !answered(x))) { notify('Answer every question before submitting.'); return true; }
      const now = new Date().toISOString(), right = list.filter(correct).length;
      for (const x of list) if (x.kind === 'order') record(x, orderCorrect(x) ? 1 : 0);
      const result = {correct: right, total: list.length, score: Math.round(100 * right / list.length), at: now};
      const old = state.tests[w];
      state.tests[w] = {first: old ? old.first : result, latest: result, open: false};
      state.done[rungId(w, 'test')] = state.done[rungId(w, 'test')] || now;
      notify((save() ? '' : 'Not saved. ') + 'Test submitted: ' + result.score + '%.');
    }
    if (action === 'retake') {
      const w = Number(target.dataset.cmWeek), t = state.tests[w];
      if (!t) return true;
      for (const x of rungQuestions[rungId(w, 'test')]) { delete state.answers[x.id]; delete state.orders[x.id]; }
      t.open = true;
    }
    if (action === 'skip') { state.skipped = new Date().toISOString(); notify('Skipped to week 5. The company map stays in the menu.'); }
    if (action === 'resume') state.skipped = null;
    save(); rerender();
    return true;
  }
  function input(target) {
    const id = target.dataset && target.dataset.cmField;
    if (!id || !fields.has(id)) return false;
    state.text[id] = String(target.value).slice(0, MAX_TEXT);
    save();
    return true;
  }

  function summary() {
    const st = stats();
    return '<a class="card ready-link" href="#map"><span><strong>Company map · ' + st.done + ' of ' + st.total + ' steps' + (st.gate !== null ? ' · Gate 0 ' + st.gate + '%' : '') + '</strong><span class="small muted">Stage 1: how a large company runs, and how the parts connect.</span></span><span class="go">Open →</span></a>';
  }
  function journal() {
    const lines = [];
    for (const w of weeks) {
      const predict = state.text['w' + w.n + '-predict'], t = state.tests[w.n];
      if (!predict && !t) continue;
      lines.push('## Company map, week ' + w.n + ' — ' + w.title, '');
      if (predict) lines.push('Prediction: ' + predict, '');
      if (t) lines.push((w.gate ? 'Gate 0' : 'Test') + ': first ' + t.first.score + '%, latest ' + t.latest.score + '%', '');
    }
    const mine = (weeks[3].bridge.fields || []).filter(f => state.text[f.id]);
    if (mine.length) { lines.push('## My company map', ''); for (const f of mine) lines.push('### ' + f.label, '', state.text[f.id], ''); }
    return lines;
  }
  const isRoute = view => view === 'map' || /^map-[1-4](?:-(learn|see|practise|bridge|test))?$/.test(view);
  const snapshot = () => JSON.parse(JSON.stringify(state));
  const hasRecords = () => Object.keys(state.answers).length + Object.keys(state.done).length + Object.keys(state.text).length > 0 || !!state.skipped;
  function restore(next) { state = parse(next); blocked = false; return save(); }

  root.SQCompany = {weeks, questions, isRoute, render, today, handle, input, complete, currentWeek, stats, summary, journal, weekRows, snapshot, parse, restore, hasRecords, blank, displayOrder};
})(globalThis);
