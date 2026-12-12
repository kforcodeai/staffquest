import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = name => fs.readFileSync(new URL('./dist/' + name, import.meta.url), 'utf8');
const scripts = Array.from(source('index.html').matchAll(/<script defer src="([^"]+)"><\/script>/g), match => match[1]);

function setup(saved = {}) {
  const memory = new Map(Object.entries(saved));
  const events = {}, windowEvents = {}, blobs = [], notices = [];
  const element = () => ({innerHTML: '', textContent: '', value: '', dataset: {}, classList: {add() {}, remove() {}}, addEventListener() {}, focus() {}, scrollIntoView() {}, append() {}, remove() {}, click() {}});
  const app = element(); app.addEventListener = (name, fn) => { events[name] = fn; };
  const notice = element();
  Object.defineProperty(notice, 'textContent', {set(v) { notices.push(v); }, get() { return notices.at(-1) || ''; }});
  const nodes = new Map([['app', app], ['notice', notice]]);
  const storage = {getItem: k => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v)};
  const sandbox = {console, Date, JSON, Blob, URL: {createObjectURL: blob => { blobs.push(blob); return 'blob:test'; }, revokeObjectURL() {}}, setTimeout: () => 1, clearTimeout() {}, localStorage: storage, location: {hash: ''}, scrollTo() {}, confirm: () => true, addEventListener(name, fn) { windowEvents[name] = fn; },
    document: {getElementById: id => nodes.get(id) || element(), querySelector: () => null, createElement: () => ({...element(), click() {}}), body: {append() {}}}};
  sandbox.window = sandbox; vm.createContext(sandbox);
  for (const name of scripts.filter(name => name !== 'app.js')) vm.runInContext(source(name), sandbox);
  const click = dataset => events.click({target: {closest: () => ({dataset})}});
  const input = (dataset, value) => events.input({target: {dataset, value, type: 'text'}});
  const route = hash => { sandbox.location.hash = '#' + hash; windowEvents.hashchange(); };
  return {sandbox, C: sandbox.SQCompany, P: sandbox.SQPath, M: sandbox.SQModel, app, memory, notices, blobs, click, input, route, events, boot: () => vm.runInContext(source('app.js'), sandbox)};
}
const html = h => h.app.innerHTML;
const saved = h => JSON.parse(h.memory.get('staffquest.map.v1') || '{}');
// Answer a question correctly (or with the first wrong option) through the UI.
function answer(h, q, right = true) {
  if (q.kind === 'order') {
    const target = right ? q.items.map((_, i) => i) : q.items.map((_, i) => i).reverse();
    for (let pos = 0; pos < target.length; pos++) {
      const now = JSON.parse(h.memory.get('staffquest.map.v1') || '{"orders":{}}').orders?.[q.id] || h.C.displayOrder(q.items.length, q.id);
      let at = now.indexOf(target[pos]);
      while (at > pos) { h.click({cmAction: 'move', cmQ: q.id, index: String(at), dir: '-1'}); at--; }
    }
    if (q.rung !== 'test') h.click({cmAction: 'check', cmQ: q.id});
    return;
  }
  const size = q.kind === 'spot' ? (q.code || null) : q.options;
  const wrong = q.answer === 0 ? 1 : 0;
  h.click({cmAction: 'answer', cmQ: q.id, index: String(right ? q.answer : wrong)});
  void size;
}
const rungQs = (h, w, key) => Object.values(h.C.questions).filter(q => q.week === w && q.rung === key);

test('the path runs every module exactly once, in four contiguous stages, with shifts introduced after the map', () => {
  const {P, sandbox} = setup();
  assert.deepEqual([...P.ORDER].sort((a, b) => a - b), Array.from({length: 24}, (_, i) => i));
  assert.equal(P.TOTAL_WEEKS, 28);
  assert.equal(P.STAGES[0].from, 1);
  P.STAGES.forEach((s, i) => { if (i) assert.equal(s.from, P.STAGES[i - 1].to + 1); });
  assert.equal(P.STAGES.at(-1).to, P.TOTAL_WEEKS);
  for (let w = 5; w <= 28; w++) assert.equal(P.weekOfUnit(P.unitAt(w)), w);
  assert.equal(P.week(5), 7, 'module 5 (pods) is week 7');
  assert.equal(P.week(17), 11, 'identity comes in the platform stage');
  assert.equal(P.dayOrder.length, 120);
  assert.equal(new Set(P.dayOrder).size, 120);
  const ids = new Set(sandbox.SQOncall.shifts.map(s => s.id));
  for (const id of Object.keys(P.SHIFT_WEEKS)) assert.ok(ids.has(id), 'unknown shift ' + id);
  for (const s of sandbox.SQOncall.shifts) assert.ok(P.intro(s) > P.MAP_WEEKS, s.id + ' is offered before the map is done');
  assert.ok(P.intro(sandbox.SQOncall.byId['friday-deploy']) > P.intro(sandbox.SQOncall.byId['sawtooth']));
  for (const s of sandbox.SQOncall.shifts.filter(x => x.level === 'Advanced')) assert.ok(P.intro(s) >= 15, s.id + ' advanced shifts wait for stage 3');
  for (const d of sandbox.SQ_DECISIONS) assert.ok(Number.isInteger(P.week(d.week)), d.id + ' decision week maps onto the path');
});

test('company map content is well formed: unique ids, valid answers, notes on real lines, shuffled orders', () => {
  const {C, sandbox} = setup();
  const data = sandbox.SQ_COMPANY;
  assert.equal(data.weeks.length, 4);
  assert.equal(data.rungs.length, 5);
  const ids = Object.keys(C.questions);
  assert.equal(new Set(ids).size, ids.length);
  for (const w of data.weeks) {
    assert.ok(w.primer.length >= 3 && w.terms.length >= 8, 'week ' + w.n + ' primer and terms');
    assert.equal(w.learn.length, 3);
    assert.ok(w.see.artifacts.length >= 4 && w.practise.questions.length >= 5 && w.bridge.commands.length >= 4 && w.test.questions.length >= 5, 'week ' + w.n + ' rungs');
    for (const a of w.see.artifacts) for (const [line, note] of a.notes) { assert.ok(line < a.code.length, a.id + ' note on line ' + line); assert.ok(note.length > 10); }
    assert.ok(w.practise.questions.some(q => q.kind === 'order'), 'week ' + w.n + ' traces a journey');
  }
  assert.ok(data.weeks[3].test.questions.length >= 10, 'Gate 0 mixes all four weeks');
  for (const q of Object.values(C.questions)) {
    assert.ok(q.why && q.why.length > 30, q.id + ' explains why');
    if (q.rung !== 'test' && q.rung !== 'learn') assert.ok(q.hint || q.rung === 'bridge' || q.kind === 'spot' || q.kind === 'order' || q.kind === 'choice', q.id);
    if (q.kind === 'choice') { assert.ok(q.options.length >= 3); assert.ok(q.answer >= 0 && q.answer < q.options.length); }
    if (q.kind === 'spot') { const code = q.code || data.weeks.flatMap(w => w.see.artifacts).find(a => a.id === q.artifact).code; assert.ok(q.answer < code.length, q.id); }
    if (q.kind === 'order') { assert.ok(q.items.length >= 5, q.id); assert.ok(C.displayOrder(q.items.length, q.id).some((v, i) => v !== i), q.id + ' starts shuffled'); }
  }
  for (const j of data.journeys) assert.ok(j.week >= 1 && j.week <= 4 && j.path.length >= 5, j.title);
  assert.equal(data.journeys.filter(j => j.isNew).length, 3, 'infrastructure change, workload identity and human access are new');
});

test('a new learner starts on the company map; practice gives feedback at once and steps finish only when attempted', () => {
  const h = setup(); h.boot();
  assert.match(html(h), /Week 1 · Day 1 · Stage 1 · See the company/);
  assert.match(html(h), /href="#map-1-learn"/);
  assert.match(html(h), /<span class="location">See the company<\/span>/);
  h.route('map');
  assert.match(html(h), /See the company first/);
  assert.match(html(h), /ORGANISATION  acme\.example/);
  assert.match(html(h), /A person’s access/);
  h.route('map-1-learn');
  assert.match(html(h), /data-view="map" class="active"/);
  assert.match(html(h), /On the map:/);
  assert.ok(html(h).includes('<svg'), 'journey diagram');
  assert.match(html(h), /Answer 3 more to finish this step/);
  h.click({cmAction: 'done', cmWeek: '1', cmRung: 'learn'});
  assert.equal(saved(h).done?.['1-learn'], undefined, 'cannot finish before attempting');
  const [q1, q2, q3] = rungQs(h, 1, 'learn');
  answer(h, q1, false);
  assert.match(html(h), /Not quite\./);
  answer(h, q1, true);
  assert.match(html(h), /Your first attempt stays in your record/);
  assert.equal(saved(h).answers[q1.id].first, q1.answer === 0 ? 1 : 0, 'the first answer is kept');
  answer(h, q2); answer(h, q3);
  h.input({cmField: 'w1-predict'}, 'DNS, a load balancer, <b>pods</b>, the database');
  assert.equal(saved(h).text['w1-predict'], 'DNS, a load balancer, <b>pods</b>, the database');
  h.route('map'); h.route('map-1-learn');
  assert.ok(html(h).includes('&lt;b&gt;pods&lt;/b&gt;') && !html(h).includes('<b>pods</b>'), 'learner text is escaped');
  h.click({cmAction: 'done', cmWeek: '1', cmRung: 'learn'});
  assert.ok(saved(h).done['1-learn']);
  assert.match(html(h), /Next: See it/);
  // An order question: moving items and checking it.
  h.route('map-1-practise');
  const order = rungQs(h, 1, 'practise').find(q => q.kind === 'order');
  answer(h, order, true);
  assert.equal(saved(h).answers[order.id].latest, 1);
  assert.match(html(h), /Hint \(free\)/);
  h.click({view: 'today'});
  assert.match(html(h), /loop-step done k-map/);
  assert.match(html(h), /Up next/);
});

test('a test reveals nothing until submitted, keeps the first score, and Gate 0 opens the platform track', () => {
  const h = setup(); h.boot();
  h.route('map-1-test');
  assert.match(html(h), /Nothing is revealed until you submit/);
  const qs = rungQs(h, 1, 'test');
  for (const q of qs) if (q.kind !== 'order') answer(h, q, false);
  assert.doesNotMatch(html(h), /Not quite\.|Yes\./, 'no feedback before submitting');
  assert.doesNotMatch(html(h), /Hint \(free\)/, 'no hints in a test');
  h.click({cmAction: 'submit', cmWeek: '1'});
  const first = saved(h).tests['1'].first;
  assert.ok(first.score < 50);
  assert.match(html(h), /Not quite\./);
  h.click({cmAction: 'retake', cmWeek: '1'});
  for (const q of qs) answer(h, q, true);
  h.click({cmAction: 'submit', cmWeek: '1'});
  assert.deepEqual(saved(h).tests['1'].first, first, 'the first attempt is kept');
  assert.equal(saved(h).tests['1'].latest.score, 100);
  // Gate 0 below the pass mark does not complete the stage; at the pass mark it does.
  h.route('map-4-test');
  const gate = rungQs(h, 4, 'test');
  gate.forEach((q, i) => answer(h, q, i < 3));
  h.click({cmAction: 'submit', cmWeek: '4'});
  assert.equal(h.C.complete(), false);
  h.click({view: 'today'});
  assert.match(html(h), /Gate 0: \d+% \(pass mark 70%\)/);
  h.route('map-4-test');
  h.click({cmAction: 'retake', cmWeek: '4'});
  for (const q of gate) answer(h, q, true);
  h.click({cmAction: 'submit', cmWeek: '4'});
  assert.equal(h.C.complete(), true);
  assert.match(html(h), /You passed Gate 0/);
  h.click({view: 'today'});
  assert.match(html(h), /Week 5 · Day 1 · Zoom into the platform/);
  assert.match(html(h), /href="#oncall-sawtooth"/);
  h.click({view: 'progress'});
  assert.match(html(h), /Company map · \d+ of 20 steps · Gate 0/);
  assert.ok(h.sandbox.SQCompany.stats().xp > 0);
});

test('shifts ahead of the path are labelled and open as previews; the on-call home recommends the path’s next shift', () => {
  const h = setup(); h.boot();
  h.click({view: 'oncall'});
  assert.match(html(h), /Your first page is recommended from week 5, after the company map/);
  assert.match(html(h), /From week 7/);
  h.route('oncall-friday-deploy');
  assert.match(html(h), /Preview: this shift is planned for week 7/);
  h.click({cmAction: 'skip'});
  h.click({view: 'oncall'});
  assert.match(html(h), /Start · The 40-minute sawtooth/);
  h.route('oncall-sawtooth');
  assert.doesNotMatch(html(h), /Preview: this shift is planned/);
});

test('missions follow the path order, and retrieval questions come only from modules already met', () => {
  const {M, P, sandbox} = setup();
  const D = sandbox.SQ_DATA;
  let state = M.initial();
  for (let d = 0; d < 5; d++) state = M.update(state, d, {completedAt: '2026-12-12T00:00:00.000Z'});
  assert.equal(M.nextDay(state, 4, P.dayOrder), 15, 'after processes (module 1) comes containers (module 4)');
  assert.equal(M.nextDay(state, 4), 5, 'without a path, module order is unchanged');
  for (const unit of P.ORDER) for (let d = 0; d < 5; d++) {
    const met = new Set(P.ORDER.slice(0, P.ORDER.indexOf(unit) + 1));
    for (const q of M.questions(unit * 5 + d, D.units, P.ORDER)) assert.ok(met.has(Number(q.key.match(/^w(\d+)/)[1])), 'unit ' + unit + ' day ' + d + ' asks about ' + q.key);
  }
  const h = setup(); h.boot();
  h.click({day: '4'}); h.click({action: 'next'});
  assert.equal(JSON.parse(h.memory.get('staffquest.daily.v1')).cursor, 15);
  h.route('roadmap');
  assert.match(html(h), /Stage 1 · See the company/);
  assert.match(html(h), /Gate 1 · an unseen platform failure/);
  assert.match(html(h), /elective/);
  h.route('field');
  assert.match(html(h), /The company map/);
  h.route('field-17');
  assert.match(html(h), /Week 11 · Zoom into the platform/);
});

test('returning learners keep their missions on Today; backups carry the map and reject tampering', async () => {
  const done = {version: 1, cursor: 3, entries: {d0: {prediction: '', notes: 'kept', resource: '', minutes: 10, mode: 'reading', assistance: 'solo', learned: true, practiced: true, answers: {}, completedAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z'}}, visits: []};
  const r = setup({'staffquest.daily.v1': JSON.stringify(done)}); r.boot();
  assert.match(html(r), /New: start from the company map/);
  assert.match(html(r), /Today’s staff rep/);

  const h = setup(); h.boot();
  h.route('map-2-learn');
  for (const q of rungQs(h, 2, 'learn')) answer(h, q);
  h.click({cmAction: 'done', cmWeek: '2', cmRung: 'learn'});
  h.input({cmField: 'mine-identity'}, 'Workload Identity; grants reviewed in Terraform PRs');
  h.click({action: 'export'});
  const backup = JSON.parse(await h.blobs.at(-1).text());
  assert.ok(backup.company.done['2-learn']);
  assert.equal(backup.company.text['mine-identity'], 'Workload Identity; grants reviewed in Terraform PRs');
  const g = setup(); g.boot();
  assert.ok(g.C.parse(backup.company).done['2-learn']);
  const legacy = {...backup}; delete legacy.company;
  assert.doesNotThrow(() => g.C.parse(g.C.blank()));
  for (const bad of [{...backup.company, answers: {'w9-x': {first: 0, latest: 0, n: 1}}}, {...backup.company, text: {evil: 'x'}}, {...backup.company, tests: {1: {first: {score: 101, correct: 1, total: 1, at: '2026-12-01'}, latest: {score: 1, correct: 1, total: 1, at: '2026-12-01'}, open: false}}}, {...backup.company, orders: {'w1-p1': [0, 0, 1, 2, 3, 4, 5]}}])
    assert.throws(() => g.C.parse(bad), /Unsupported company-map backup/);
  assert.ok(legacy.notebook && !legacy.company, 'older backups have no company key and still parse through the app');
  const lines = h.C.journal().join('\n');
  assert.match(lines, /My company map/);
});
