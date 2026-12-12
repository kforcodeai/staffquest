/* Staff Mindset Gym: commit reasoning first, then compare with an expert analysis. */
(function (root) {
  'use strict';
  const data = root.SQ_MINDSET, Diagram = root.SQDiagram, KEY = 'staffquest.mindset.v1';
  const items = [...data.skills.map(s => ({...s, kind: 'skill'})), ...data.calls.map(c => ({...c, kind: 'call'}))];
  const byId = Object.fromEntries(items.map(item => [item.id, item]));
  const formats = {choose: 'Make the call', sort: 'Sort it', spot: 'Review the doc', rank: 'Prioritise', estimate: 'Estimate'};
  const levelWords = ['', 'Low', 'Med', 'High'];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // Escape, then render `inline code` spans.
  const rich = value => esc(value).replace(/`([^`]+)`/g, '<code>$1</code>');
  const isObject = value => value && typeof value === 'object' && !Array.isArray(value);
  const MIN_REASON = 40, MAX_TEXT = 4000;
  let storage, blocked = false, failed = false;
  try { storage = root.localStorage; } catch { storage = null; }

  const blank = () => ({version: 1, attempts: {}});
  const blankAttempt = () => ({choice: null, confidence: '', reasoning: '', assign: {}, flags: [], order: null, estimate: '', revealedAt: null, firstScore: null, firstConfidence: '', firstChoice: null, tries: 0});

  function hash(text) { let h = 7; for (const c of text) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h; }
  function startOrder(item) {
    const n = item.drill.items.length, order = Array.from({length: n}, (_, i) => i);
    let seed = hash(item.id);
    for (let i = n - 1; i > 0; i--) { seed = (seed * 1103515245 + 12345) >>> 0; const j = seed % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    if (order.every((v, i) => v === i)) order.reverse();
    return order;
  }

  function parse(value) {
    const raw = typeof value === 'string' ? JSON.parse(value) : value;
    const invalid = () => { throw new Error('Unsupported mindset backup. Your existing record was kept.'); };
    if (!isObject(raw) || raw.version !== 1 || !isObject(raw.attempts)) invalid();
    const result = blank();
    for (const [id, a] of Object.entries(raw.attempts)) {
      const item = byId[id];
      if (!item || !isObject(a)) invalid();
      const d = item.drill, out = blankAttempt();
      const text = v => typeof v === 'string' && v.length <= MAX_TEXT;
      const date = v => v === null || (typeof v === 'string' && Number.isFinite(Date.parse(v)));
      const optIndex = v => v === null || (Number.isInteger(v) && d.options && v >= 0 && v < d.options.length);
      if (!text(a.reasoning) || !text(a.estimate ?? '') || !date(a.revealedAt) || !['', 'low', 'medium', 'high'].includes(a.confidence) || !['', 'low', 'medium', 'high'].includes(a.firstConfidence ?? '')) invalid();
      if (!optIndex(a.choice) || !optIndex(a.firstChoice ?? null)) invalid();
      if (!(a.firstScore === null || (typeof a.firstScore === 'number' && a.firstScore >= 0 && a.firstScore <= 1))) invalid();
      if (!Number.isSafeInteger(a.tries) || a.tries < 0 || a.tries > 10000) invalid();
      if (!isObject(a.assign) || Object.entries(a.assign).some(([k, v]) => !d.items || !d.buckets || !/^\d+$/.test(k) || Number(k) >= d.items.length || !Number.isInteger(v) || v < 0 || v >= d.buckets.length)) invalid();
      if (!Array.isArray(a.flags) || a.flags.some(v => !d.doc || !Number.isInteger(v) || v < 0 || v >= d.doc.lines.length)) invalid();
      if (!(a.order === null || (Array.isArray(a.order) && d.type === 'rank' && a.order.length === d.items.length && new Set(a.order).size === d.items.length && a.order.every(v => Number.isInteger(v) && v >= 0 && v < d.items.length)))) invalid();
      Object.assign(out, {choice: a.choice, confidence: a.confidence, reasoning: a.reasoning, assign: {...a.assign}, flags: [...new Set(a.flags)], order: a.order ? [...a.order] : null, estimate: a.estimate ?? '', revealedAt: a.revealedAt, firstScore: a.firstScore, firstConfidence: a.firstConfidence ?? '', firstChoice: a.firstChoice ?? null, tries: a.tries});
      result.attempts[id] = out;
    }
    return result;
  }

  let state = blank();
  try {
    const raw = storage ? storage.getItem(KEY) : null;
    if (raw) state = parse(raw);
  } catch { blocked = true; failed = true; }
  function save() {
    if (blocked) return false;
    try { storage.setItem(KEY, JSON.stringify(state)); failed = false; } catch { failed = true; }
    return !failed;
  }
  const attempt = id => state.attempts[id] || blankAttempt();
  const put = (id, patch) => { state.attempts[id] = {...attempt(id), ...patch}; save(); };
  const revealed = id => !!attempt(id).revealedAt;

  function score(item, a) {
    const d = item.drill;
    if (d.type === 'choose') return a.choice === d.best ? 1 : 0;
    if (d.type === 'sort') return d.items.filter((it, i) => a.assign[i] === it.bucket).length / d.items.length;
    if (d.type === 'spot') {
      const flaws = d.doc.lines.map((l, i) => l.flaw ? i : -1).filter(i => i >= 0);
      const hits = a.flags.filter(i => flaws.includes(i)).length, false_ = a.flags.length - hits;
      return Math.max(0, Math.min(1, (hits - 0.5 * false_) / flaws.length));
    }
    if (d.type === 'rank') {
      const order = a.order || startOrder(item); let good = 0, pairs = 0;
      for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) { pairs++; if (order[i] < order[j]) good++; }
      return good / pairs;
    }
    if (d.type === 'estimate') {
      const v = Number(a.estimate);
      if (v >= d.range[0] && v <= d.range[1]) return 1;
      return v >= d.answer / 2 && v <= d.answer * 2 ? 0.5 : 0;
    }
    return 0;
  }
  function missing(item, a) {
    const d = item.drill, out = [];
    if (d.type === 'choose') { if (a.choice === null) out.push('Pick an option.'); if (!a.confidence) out.push('Set your confidence.'); }
    if (d.type === 'sort' && Object.keys(a.assign).length < d.items.length) out.push('Sort every item.');
    if (d.type === 'spot' && !a.flags.length) out.push('Flag at least one line.');
    if (d.type === 'estimate' && !(String(a.estimate).trim() !== '' && Number.isFinite(Number(a.estimate)))) out.push('Enter a number.');
    if (a.reasoning.trim().length < MIN_REASON) out.push('Write at least a couple of sentences of reasoning (' + MIN_REASON + '+ characters).');
    return out;
  }

  // ---------- views ----------
  const badge = item => '<span class="mind-format f-' + item.drill.type + '">' + esc(formats[item.drill.type]) + '</span>';
  const statusPill = item => {
    const a = attempt(item.id);
    if (!a.revealedAt && a.firstScore === null) return '<span class="small muted">Ready</span>';
    const s = a.firstScore ?? 0;
    return '<span class="pill ' + (s >= 0.75 ? 'green' : '') + '">✓ ' + (s >= 0.75 ? 'Strong' : s >= 0.4 ? 'Partial' : 'Learning') + ' first call</span>';
  };
  const card = item => '<a class="card mind-card" href="#mindset-' + esc(item.id) + '"><div class="mind-card-top">' + badge(item) + statusPill(item) + '</div><h3>' + esc(item.title) + '</h3><p class="small muted">' + esc(item.kind === 'call' ? item.question : item.move) + '</p></a>';

  function counts() {
    const done = list => list.filter(i => attempt(i.id).firstScore !== null).length;
    const chooses = items.filter(i => i.drill.type === 'choose' && attempt(i.id).firstScore !== null);
    const calibrated = chooses.filter(i => { const a = attempt(i.id); return (a.firstConfidence === 'high' && a.firstScore === 1) || (a.firstConfidence === 'low' && a.firstScore === 0); }).length;
    return {skills: done(data.skills), calls: done(data.calls), total: items.length, chooses: chooses.length, calibrated};
  }

  function home() {
    const c = counts();
    return '<div class="page-intro"><div><div class="eyebrow muted">Staff Mindset Gym · 30 reps</div><h1>Think like the engineer people call.</h1><p class="muted">Short, realistic situations where several answers are technically valid. Commit your call and your reasoning <strong>before</strong> the expert analysis opens. That is where the learning happens.</p></div><span class="pill blue">' + (c.skills + c.calls) + ' / ' + c.total + ' reps</span></div>' +
      '<div class="mind-how">' + [['1', 'Read the move', '2 minutes. One idea, one diagram.'], ['2', 'Commit', 'Pick, sort, flag or estimate, then write why.'], ['3', 'Compare', 'Expert analysis, trade-offs and what would flip it.'], ['4', 'Transfer', 'Use it this week at work or in a field-guide lab.']].map(([n, t, d]) => '<div class="card mind-step"><span class="step-num">' + n + '</span><strong>' + t + '</strong><span class="small muted">' + d + '</span></div>').join('') + '</div>' +
      '<section class="card card-body mind-loop"><div><span class="eyebrow muted">The habit underneath every rep</span><h2>The Staff thinking loop</h2><p class="muted">Staff engineers don’t know more answers. They run this loop faster and more honestly: clarify the business goal, map the system, say their assumptions out loud, test cheaply, size the bet by how reversible it is, verify with a customer metric, and write it down so others can reuse it.</p><p class="small muted">Calibration so far: ' + (c.chooses ? c.calibrated + ' of ' + c.chooses + ' calls had confidence that matched the outcome.' : 'make your first call to start tracking it.') + ' Calibrated means you were confident when right, or cautious when wrong.</p></div>' + Diagram.loop(data.loop, {center: 'Simplest thing that meets the goal', title: 'The Staff thinking loop'}) + '</section>' +
      data.groups.map(g => '<section><div class="phase-head"><h2>' + esc(g.title) + '</h2><span class="pill">' + data.skills.filter(s => s.group === g.id).length + ' reps</span></div><p class="muted">' + esc(g.blurb) + '</p><div class="mind-grid">' + items.filter(i => i.kind === 'skill' && i.group === g.id).map(card).join('') + '</div></section>').join('') +
      '<section><div class="phase-head"><h2>Judgment calls</h2><span class="pill">' + data.calls.length + ' reps</span></div><p class="muted">The “when should we…?” questions that decide architecture. Each has a context where the fashionable answer is wrong.</p><div class="mind-grid">' + data.calls.map(c2 => card({...c2, kind: 'call'})).join('') + '</div></section>' +
      '<section class="card card-body"><h2>Numbers worth knowing</h2><p class="muted small">Rough orders of magnitude for quick estimates. Measure your own system before you rely on them.</p><dl class="mind-numbers">' + data.numbers.map(([k, v]) => '<div><dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd></div>').join('') + '</dl></section>';
  }

  function chooseUI(item, a, open) {
    const d = item.drill;
    return '<div class="mind-options" role="group" aria-label="Options">' + d.options.map((o, i) => {
      const picked = a.choice === i, best = open && i === d.best;
      return '<div class="mind-option ' + (picked ? 'picked ' : '') + (best ? 'best' : '') + '"><button class="answer ' + (picked ? 'selected' : '') + '" data-mind-action="choose" data-mind-id="' + item.id + '" data-index="' + i + '" aria-pressed="' + picked + '"' + (open ? ' disabled' : '') + '><span class="letter">' + String.fromCharCode(65 + i) + '</span><span>' + rich(o.label) + '</span></button>' +
        (open ? '<div class="mind-analysis"><div class="tradeoff">' + [['Cost', o.cost], ['Complexity', o.complexity], ['Risk', o.risk]].map(([k, v]) => '<span class="lv lv' + v + '">' + k + ': ' + levelWords[v] + '</span>').join('') + (best ? '<span class="lv best-tag">Strongest for this context</span>' : '') + (picked ? '<span class="lv you-tag">Your call</span>' : '') + '</div><p class="small">' + rich(o.analysis) + '</p></div>' : '') + '</div>';
    }).join('') + '</div>' +
      (open ? '' : '<fieldset class="mind-confidence"><legend class="field">How confident are you?</legend>' + ['low', 'medium', 'high'].map(v => '<button class="btn small ' + (a.confidence === v ? 'primary' : '') + '" data-mind-action="confidence" data-mind-id="' + item.id + '" data-value="' + v + '" aria-pressed="' + (a.confidence === v) + '">' + v[0].toUpperCase() + v.slice(1) + '</button>').join('') + '</fieldset>');
  }
  function sortUI(item, a, open) {
    const d = item.drill;
    return '<ul class="mind-sort">' + d.items.map((it, i) => {
      const chosen = a.assign[i], right = open && chosen === it.bucket;
      return '<li class="' + (open ? (right ? 'right' : 'wrong') : '') + '"><p>' + rich(it.text) + '</p><div class="seg" role="group" aria-label="Sort item ' + (i + 1) + '">' + d.buckets.map((b, bi) => '<button class="btn small ' + (chosen === bi ? 'primary' : '') + '" data-mind-action="assign" data-mind-id="' + item.id + '" data-item="' + i + '" data-bucket="' + bi + '" aria-pressed="' + (chosen === bi) + '"' + (open ? ' disabled' : '') + '>' + esc(b) + '</button>').join('') + '</div>' +
        (open ? '<p class="small mind-why"><strong>' + (right ? '✓ ' : '✗ Expert: ' + esc(d.buckets[it.bucket]) + '. ') + '</strong>' + rich(it.why) + '</p>' : '') + '</li>';
    }).join('') + '</ul>';
  }
  function spotUI(item, a, open) {
    const d = item.drill;
    return '<div class="mind-doc"><div class="mind-doc-title">' + esc(d.doc.title) + '</div>' + d.doc.lines.map((l, i) => {
      const flagged = a.flags.includes(i), cls = open ? (l.flaw && flagged ? 'right' : l.flaw ? 'missed' : flagged ? 'wrong' : '') : '';
      return '<div class="mind-line ' + cls + '"><button class="flag ' + (flagged ? 'on' : '') + '" data-mind-action="flag" data-mind-id="' + item.id + '" data-line="' + i + '" aria-pressed="' + flagged + '" aria-label="Flag line ' + (i + 1) + '"' + (open ? ' disabled' : '') + '>' + (flagged ? '⚑' : '⚐') + '</button><div><p>' + rich(l.text) + '</p>' +
        (open && l.flaw ? '<p class="small mind-why"><strong>' + (flagged ? '✓ Good catch. ' : 'Missed: ') + '</strong>' + rich(l.flaw) + '</p>' : '') + (open && !l.flaw && flagged ? '<p class="small mind-why"><strong>This one is reasonable as written.</strong></p>' : '') + '</div></div>';
    }).join('') + '</div>';
  }
  function rankUI(item, a, open) {
    const d = item.drill, order = a.order || startOrder(item);
    return '<ol class="mind-rank">' + order.map((idx, pos) => {
      const delta = Math.abs(pos - idx);
      return '<li class="' + (open ? (delta === 0 ? 'right' : delta === 1 ? 'near' : 'wrong') : '') + '"><span class="rank-pos">' + (pos + 1) + '</span><div><p>' + rich(d.items[idx].text) + '</p>' + (open ? '<p class="small mind-why"><strong>Expert position: ' + (idx + 1) + '.</strong> ' + rich(d.items[idx].why) + '</p>' : '') + '</div>' +
        (open ? '' : '<span class="rank-moves"><button class="btn small" data-mind-action="up" data-mind-id="' + item.id + '" data-pos="' + pos + '" aria-label="Move up"' + (pos === 0 ? ' disabled' : '') + '>↑</button><button class="btn small" data-mind-action="down" data-mind-id="' + item.id + '" data-pos="' + pos + '" aria-label="Move down"' + (pos === order.length - 1 ? ' disabled' : '') + '>↓</button></span>') + '</li>';
    }).join('') + '</ol>';
  }
  function estimateUI(item, a, open) {
    const d = item.drill;
    return '<label class="field" for="mind-estimate">Your estimate (' + esc(d.unit) + ')</label><input id="mind-estimate" class="mind-estimate" type="number" step="any" data-mind-field="estimate" data-mind-id="' + item.id + '" value="' + esc(a.estimate) + '"' + (open ? ' disabled' : '') + '>' +
      (open ? '<div class="callout"><strong>Expert answer: about ' + esc(d.answer) + ' ' + esc(d.unit) + '</strong> (anything from ' + d.range[0] + ' to ' + d.range[1] + ' is a good estimate).<ol class="small">' + d.work.map(w => '<li>' + rich(w) + '</li>').join('') + '</ol></div>' : '');
  }

  const reasonLabel = {choose: ['Your reasoning', 'Why this option? What are you trading away? What would change your mind?'], sort: ['Your reasoning', 'Which item was hardest to place, and why?'], spot: ['Your review comment', ''], rank: ['Your reasoning', 'Why is your #1 first, and what did you put last?'], estimate: ['Show your working', 'Write the steps: rate, time, size. Round boldly.']};

  function drill(id) {
    const item = byId[id];
    if (!item) return home();
    const a = attempt(id), d = item.drill, open = !!a.revealedAt, all = items, idx = all.indexOf(item), next = all[(idx + 1) % all.length];
    const [rl, rp] = reasonLabel[d.type];
    const s = open ? score(item, a) : 0;
    const weeks = (item.weeks || []).filter(w => w >= 1 && w <= 24);
    return '<div class="page-intro"><div><a href="#mindset">Staff Mindset Gym</a><h1>' + esc(item.title) + '</h1><p class="muted">' + (item.kind === 'call' ? 'Judgment call' : esc((data.groups.find(g => g.id === item.group) || {}).title)) + ' · ' + badge(item) + ' · about 8 minutes</p></div><a class="btn" href="#mindset-' + esc(next.id) + '">Next rep →</a></div>' +
      '<div class="mind-layout"><div class="field-stack">' +
      '<section class="card card-body"><span class="eyebrow muted">The move</span><p class="mind-move">' + esc(item.move) + '</p>' + (item.why ? '<p class="muted">' + esc(item.why) + '</p>' : '') + Diagram.render(item.diagram) +
      (item.junior ? '<div class="mind-contrast"><div><span class="eyebrow">Sounds like a junior</span><p>' + rich(item.junior) + '</p></div><div><span class="eyebrow">Sounds like staff</span><p>' + rich(item.staff) + '</p></div></div>' : '') +
      '</section>' +
      '<section class="card card-body mind-drill"><span class="eyebrow muted">' + esc(formats[d.type]) + ' · your turn</span><h2>The situation</h2><p>' + rich(d.scenario) + '</p>' + (d.facts ? '<ul class="mind-facts">' + d.facts.map(f => '<li>' + rich(f) + '</li>').join('') + '</ul>' : '') +
      '<p class="mind-ask"><strong>' + esc(d.ask) + '</strong></p>' +
      ({choose: chooseUI, sort: sortUI, spot: spotUI, rank: rankUI, estimate: estimateUI})[d.type](item, a, open) +
      '<label class="field" for="mind-reasoning">' + esc(rl) + '</label>' + ((d.prompt || rp) ? '<p class="small muted">' + esc(d.prompt || rp) + '</p>' : '') +
      '<textarea id="mind-reasoning" data-mind-field="reasoning" data-mind-id="' + item.id + '" maxlength="' + MAX_TEXT + '" placeholder="Commit before you compare. Rough is fine. Honest is what matters."' + (open ? ' readonly' : '') + '>' + esc(a.reasoning) + '</textarea>' +
      (open ? '' : '<div class="actions"><span class="small muted">The expert analysis opens after you commit. Your first attempt is kept, even if you retry.</span><button class="btn primary" data-mind-action="reveal" data-mind-id="' + item.id + '">Lock in &amp; reveal</button></div>') +
      '</section>' +
      (open ? '<section class="card card-body mind-reveal"><div class="mind-score"><strong>' + (s >= 0.75 ? 'Strong call.' : s >= 0.4 ? 'Partly there.' : 'A useful miss.') + '</strong> <span class="muted">' + (d.type === 'choose' ? (s === 1 ? 'You matched the strongest option for this context.' : 'Compare your reasoning with the analysis below. What did the expert weigh differently?') : 'Score ' + Math.round(s * 100) + '%.') + (a.firstScore !== null && a.tries > 1 ? ' First attempt: ' + Math.round(a.firstScore * 100) + '%.' : '') + '</span></div>' +
        '<h2>Expert analysis</h2><p>' + rich(d.expert) + '</p>' + (d.flip ? '<div class="callout"><strong>What would flip the answer</strong><p>' + rich(d.flip) + '</p></div>' : '') +
        '<div class="mind-trade"><strong>Check yourself against the trade-off lens:</strong> reliability · latency · consistency · security · cost · operational complexity · team skills · time to value · reversibility · migration risk.</div>' +
        '<div class="actions"><button class="btn quiet" data-mind-action="retry" data-mind-id="' + item.id + '">Retry (keeps your first attempt)</button><a class="btn primary" href="#mindset-' + esc(next.id) + '">Next rep →</a></div></section>' : '') +
      '</div><aside class="aside">' +
      (item.questions ? '<section class="card"><div class="card-body"><span class="aside-title">Questions staff engineers ask</span><ul class="mind-qs">' + item.questions.map(q => '<li>' + esc(q) + '</li>').join('') + '</ul></div></section>' : '') +
      (item.interview ? '<section class="card"><div class="card-body"><span class="aside-title">Interview transfer</span><p class="small muted">' + esc(item.interview) + '</p></div></section>' : '') +
      (weeks.length ? '<section class="card"><div class="card-body"><span class="aside-title">Practise it for real</span><p class="small muted">The same reasoning in a production topic:</p>' + weeks.map(w => '<p><a class="btn small" href="#field-' + String(w).padStart(2, '0') + '">Week ' + (root.SQPath ? root.SQPath.week(w) : w) + ' · ' + esc(root.SQ_DATA.units[w - 1].title) + '</a></p>').join('') + '</div></section>' : '') +
      '</aside></div>';
  }

  // ---------- events ----------
  function handle(target, rerender, notify) {
    const action = target.dataset.mindAction, id = target.dataset.mindId;
    if (!action || !byId[id]) return false;
    const item = byId[id], a = attempt(id);
    if (action === 'retry') { put(id, {choice: null, confidence: '', assign: {}, flags: [], order: null, estimate: '', revealedAt: null}); rerender(); return true; }
    if (a.revealedAt) return true;
    if (action === 'choose') put(id, {choice: Number(target.dataset.index)});
    if (action === 'confidence') put(id, {confidence: target.dataset.value});
    if (action === 'assign') put(id, {assign: {...a.assign, [target.dataset.item]: Number(target.dataset.bucket)}});
    if (action === 'flag') { const line = Number(target.dataset.line); put(id, {flags: a.flags.includes(line) ? a.flags.filter(x => x !== line) : [...a.flags, line]}); }
    if (action === 'up' || action === 'down') {
      const order = (a.order || startOrder(item)).slice(), pos = Number(target.dataset.pos), to = action === 'up' ? pos - 1 : pos + 1;
      if (to >= 0 && to < order.length) { [order[pos], order[to]] = [order[to], order[pos]]; put(id, {order}); }
    }
    if (action === 'reveal') {
      const gaps = missing(item, a);
      if (gaps.length) { notify(gaps.join(' ')); return true; }
      const s = score(item, a), first = a.firstScore === null;
      put(id, {revealedAt: new Date().toISOString(), tries: a.tries + 1, order: a.order || (item.drill.type === 'rank' ? startOrder(item) : null), ...(first ? {firstScore: s, firstConfidence: a.confidence, firstChoice: a.choice} : {})});
      notify(first ? '+' + xpFor(s) + ' XP · reasoning committed. Compare it with the expert analysis.' : 'Retry recorded. Your first attempt stays in the record.');
    }
    rerender();
    return true;
  }
  function input(target) {
    const field = target.dataset && target.dataset.mindField, id = target.dataset && target.dataset.mindId;
    if (!field || !byId[id] || attempt(id).revealedAt) return !!field;
    put(id, {[field]: String(target.value).slice(0, MAX_TEXT)});
    return true;
  }

  // ---------- integration ----------
  const xpFor = s => 30 + Math.round(20 * s);
  function stats() {
    const done = Object.entries(state.attempts).filter(([, a]) => a.firstScore !== null);
    return {
      xp: done.reduce((n, [, a]) => n + xpFor(a.firstScore), 0),
      reps: done.length,
      skills: done.filter(([id]) => byId[id].kind === 'skill').length,
      calls: done.filter(([id]) => byId[id].kind === 'call').length,
      days: done.map(([, a]) => a.revealedAt).filter(Boolean).map(d => d.slice(0, 10)),
      calibrated: counts().calibrated,
      perfect: id => (state.attempts[id] || {}).firstScore === 1,
      done: id => (state.attempts[id] || {}).firstScore != null
    };
  }
  function daily(week) {
    const pool = items.filter(i => (i.weeks || []).includes(week + 1));
    return pool.find(i => attempt(i.id).firstScore === null) || items.find(i => attempt(i.id).firstScore === null) || pool[0] || items[week % items.length];
  }
  function forWeek(week) {
    const list = items.filter(i => (i.weeks || []).includes(week));
    if (!list.length) return '';
    return '<section class="card card-body"><h2>Staff mindset reps for this week</h2><p class="muted">Short reasoning drills that use this week’s mechanisms. Commit first, then compare.</p><div class="mind-grid">' + list.map(card).join('') + '</div></section>';
  }
  function summary() {
    const s = stats(), done = items.filter(i => attempt(i.id).firstScore !== null);
    return '<section class="card card-body" style="margin-bottom:24px"><h2>Staff mindset reps</h2><p>' + s.skills + '/18 mindset reps · ' + s.calls + '/12 judgment calls · ' + s.calibrated + ' calibrated calls.</p><p class="small muted">A first score compares your call with one expert analysis in one context. It is practice in reasoning, not proof of judgment. Reviewed real decisions are the stronger evidence.</p><div class="backup"><button class="btn" data-view="mindset">Open the gym</button></div>' +
      done.map(i => '<details class="ops-history"><summary>' + esc(i.title) + ' · first ' + Math.round(attempt(i.id).firstScore * 100) + '%</summary><p class="ops-note">' + esc(attempt(i.id).reasoning) + '</p></details>').join('') + '</section>';
  }
  function journal() {
    const done = items.filter(i => attempt(i.id).firstScore !== null);
    if (!done.length) return [];
    return ['## Staff mindset reps', '', ...done.flatMap(i => { const a = attempt(i.id); return ['### ' + i.title, '', 'First score: ' + Math.round(a.firstScore * 100) + '%' + (a.firstConfidence ? '; confidence: ' + a.firstConfidence : '') + '; attempts: ' + a.tries, '', a.reasoning, '']; })];
  }
  const isRoute = route => route === 'mindset' || (route.startsWith('mindset-') && !!byId[route.slice(8)]);
  function render(route) { return route === 'mindset' ? home() : drill(route.slice(8)); }

  root.SQMindset = {
    items, byId, isRoute, render, handle, input, stats, daily, forWeek, summary, journal, score, missing, startOrder, parse, blank,
    snapshot: () => JSON.parse(JSON.stringify(state)),
    restore: value => { state = parse(value); blocked = false; return save(); },
    hasRecords: () => Object.keys(state.attempts).length > 0,
    status: () => ({blocked, failed})
  };
})(globalThis);
