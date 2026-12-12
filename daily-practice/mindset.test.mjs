import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = name => fs.readFileSync(new URL('./dist/' + name, import.meta.url), 'utf8');
const scripts = Array.from(source('index.html').matchAll(/<script defer src="([^"]+)"><\/script>/g), match => match[1]);

function setup(saved = {}) {
  const memory = new Map(Object.entries(saved));
  const events = {}, windowEvents = {}, downloads = [], blobs = [], notices = [];
  const element = () => ({innerHTML: '', textContent: '', value: '', dataset: {}, classList: {add() {}, remove() {}}, addEventListener() {}, focus() {}, append() {}, remove() {}, click() {}});
  const app = element(); app.addEventListener = (name, fn) => { events[name] = fn; };
  const notice = element();
  Object.defineProperty(notice, 'textContent', {set(v) { notices.push(v); }, get() { return notices.at(-1) || ''; }});
  const nodes = new Map([['app', app], ['notice', notice]]);
  const storage = {getItem: k => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v)};
  const sandbox = {console, Date, JSON, Blob, URL: {createObjectURL: blob => { blobs.push(blob); return 'blob:test'; }, revokeObjectURL() {}}, setTimeout: () => 1, clearTimeout() {}, localStorage: storage, location: {hash: ''}, scrollTo() {}, confirm: () => true, addEventListener(name, fn) { windowEvents[name] = fn; },
    document: {getElementById: id => nodes.get(id) || element(), querySelector: () => null, createElement: () => ({...element(), click() { downloads.push(this.download); }}), body: {append() {}}}};
  sandbox.window = sandbox; vm.createContext(sandbox);
  for (const name of scripts.filter(name => name !== 'app.js')) vm.runInContext(source(name), sandbox);
  const click = dataset => events.click({target: {closest: () => ({dataset})}});
  const input = (dataset, value) => events.input({target: {dataset, value, type: 'text'}});
  const route = hash => { sandbox.location.hash = '#' + hash; windowEvents.hashchange(); };
  return {sandbox, app, memory, notices, blobs, click, input, route, events, boot: () => vm.runInContext(source('app.js'), sandbox)};
}

const SPEC_SKILLS = ['Reason from first principles', 'Ask the right diagnostic questions', 'Identify hidden assumptions', 'Separate symptoms from root causes', 'Decide with incomplete information', 'Think in second-order consequences', 'Recognise common failure patterns', 'Evaluate trade-offs systematically', 'Distinguish reversible from irreversible decisions', 'Reduce unnecessary architectural complexity', 'Prioritise work by business impact', 'Quantify reliability, performance and cost', 'Write architecture decision records', 'Review technical design documents', 'Challenge engineering proposals constructively', 'Lead incident investigations', 'Plan migrations without disrupting customers', 'Build systems others can operate confidently'];

test('the gym covers every staff mindset skill and every judgment question with well-formed drills', () => {
  const {sandbox} = setup();
  const data = sandbox.SQ_MINDSET, units = sandbox.SQ_DATA.units;
  assert.deepEqual(JSON.parse(JSON.stringify(data.skills.map(s => s.title))), SPEC_SKILLS);
  assert.equal(data.calls.length, 12);
  const spec = fs.readFileSync(new URL('../growth-platform-engineer.md', import.meta.url), 'utf8');
  const section9 = spec.split('## 9.')[1].split('Teach how to systematically')[0];
  const questions = Array.from(section9.matchAll(/^- (.+\?)$/gm), m => m[1]);
  assert.equal(questions.length, 12);
  assert.deepEqual(JSON.parse(JSON.stringify(data.calls.map(c => c.question).sort())), questions.sort());
  const ids = new Set();
  for (const item of [...data.skills, ...data.calls]) {
    assert.ok(!ids.has(item.id), item.id); ids.add(item.id);
    assert.ok(item.move.length > 30, item.id);
    assert.ok(item.weeks.every(w => w >= 1 && w <= units.length), item.id);
    assert.ok(sandbox.SQDiagram.render(item.diagram).includes('<svg'), item.id + ' diagram');
    const d = item.drill;
    assert.ok(d.scenario.length > 60 && d.ask && d.expert.length > 80, item.id);
    if (d.type === 'choose') {
      assert.ok(d.options.length >= 3 && d.options[d.best] && d.flip, item.id);
      for (const o of d.options) { assert.ok([o.cost, o.complexity, o.risk].every(v => [1, 2, 3].includes(v)), item.id); assert.ok(o.analysis.length > 40, item.id); }
    } else if (d.type === 'sort') {
      assert.ok(d.items.length >= 6 && d.items.every(i => d.buckets[i.bucket] && i.why), item.id);
      assert.ok(d.buckets.every((_, b) => d.items.some(i => i.bucket === b)), item.id + ' every bucket used');
    } else if (d.type === 'spot') {
      assert.ok(d.doc.lines.some(l => l.flaw) && d.doc.lines.some(l => !l.flaw) && d.prompt, item.id);
    } else if (d.type === 'rank') {
      assert.ok(d.items.length >= 5 && d.items.every(i => i.why), item.id);
    } else if (d.type === 'estimate') {
      assert.ok(d.range[0] <= d.answer && d.answer <= d.range[1] && d.work.length >= 2 && d.unit, item.id);
    } else assert.fail('unknown drill type ' + d.type);
  }
  const types = new Set([...data.skills, ...data.calls].map(i => i.drill.type));
  assert.deepEqual([...types].sort(), ['choose', 'estimate', 'rank', 'sort', 'spot']);
});

test('expert analysis stays hidden until a call, confidence and reasoning are committed; first attempt survives retry', () => {
  const h = setup(); h.boot();
  h.route('mindset-first-principles');
  assert.match(h.app.innerHTML, /Lock in &amp; reveal/);
  assert.ok(!h.app.innerHTML.includes('Expert analysis'));
  h.click({mindAction: 'reveal', mindId: 'first-principles'});
  assert.ok(!h.app.innerHTML.includes('Expert analysis'));
  assert.match(h.notices.at(-1), /Pick an option/);
  h.click({mindAction: 'choose', mindId: 'first-principles', index: '0'});
  h.click({mindAction: 'confidence', mindId: 'first-principles', value: 'high'});
  h.input({mindField: 'reasoning', mindId: 'first-principles'}, 'too short');
  h.click({mindAction: 'reveal', mindId: 'first-principles'});
  assert.ok(!h.app.innerHTML.includes('Expert analysis'));
  h.input({mindField: 'reasoning', mindId: 'first-principles'}, 'Cluster spreads load across shards, so the spikes should shrink. <script>x</script>');
  h.click({mindAction: 'reveal', mindId: 'first-principles'});
  assert.match(h.app.innerHTML, /Expert analysis/);
  assert.match(h.app.innerHTML, /What would flip the answer/);
  assert.match(h.app.innerHTML, /Strongest for this context/);
  assert.ok(!h.app.innerHTML.includes('<script>x'));
  const saved = JSON.parse(h.memory.get('staffquest.mindset.v1')).attempts['first-principles'];
  assert.equal(saved.firstScore, 0); assert.equal(saved.firstChoice, 0); assert.equal(saved.firstConfidence, 'high');
  h.click({mindAction: 'choose', mindId: 'first-principles', index: '2'});
  assert.equal(JSON.parse(h.memory.get('staffquest.mindset.v1')).attempts['first-principles'].choice, 0, 'locked after reveal');
  h.click({mindAction: 'retry', mindId: 'first-principles'});
  h.click({mindAction: 'choose', mindId: 'first-principles', index: '2'});
  h.click({mindAction: 'confidence', mindId: 'first-principles', value: 'medium'});
  h.click({mindAction: 'reveal', mindId: 'first-principles'});
  const after = JSON.parse(h.memory.get('staffquest.mindset.v1')).attempts['first-principles'];
  assert.equal(after.firstScore, 0); assert.equal(after.tries, 2); assert.equal(after.choice, 2);
  assert.match(h.app.innerHTML, /First attempt: 0%/);
});

test('sort, spot, rank and estimate drills score sensibly', () => {
  const {sandbox} = setup();
  const plain = v => JSON.parse(JSON.stringify(v));
  const M = sandbox.SQMindset, blank = {choice: null, confidence: '', reasoning: '', assign: {}, flags: [], order: null, estimate: ''};
  const sort = M.byId['reversibility'];
  assert.equal(M.score(sort, {...blank, assign: Object.fromEntries(sort.drill.items.map((it, i) => [i, it.bucket]))}), 1);
  const spot = M.byId['review-design'], flaws = spot.drill.doc.lines.map((l, i) => l.flaw ? i : -1).filter(i => i >= 0);
  assert.equal(M.score(spot, {...blank, flags: flaws}), 1);
  assert.equal(M.score(spot, {...blank, flags: spot.drill.doc.lines.map((_, i) => i)}) < 1, true, 'flagging everything is penalised');
  const rank = M.byId['plan-migrations'];
  assert.equal(M.score(rank, {...blank, order: rank.drill.items.map((_, i) => i)}), 1);
  assert.equal(M.score(rank, {...blank, order: rank.drill.items.map((_, i) => i).reverse()}), 0);
  assert.notDeepEqual(plain(M.startOrder(rank)), plain(rank.drill.items.map((_, i) => i)), 'starting order is shuffled');
  const est = M.byId['quantify'];
  assert.equal(M.score(est, {...blank, estimate: '400'}), 1);
  assert.equal(M.score(est, {...blank, estimate: '220'}), 0.5);
  assert.equal(M.score(est, {...blank, estimate: '20'}), 0);
  assert.deepEqual(plain(M.missing(est, {...blank, reasoning: 'x'.repeat(50)})), ['Enter a number.']);
});

test('every gym route renders; rank moves and flags work; field weeks and today link into the gym', () => {
  const h = setup(); h.boot();
  h.click({view: 'mindset'});
  assert.match(h.app.innerHTML, /Think like the engineer people call/);
  assert.match(h.app.innerHTML, /Numbers worth knowing/);
  for (const item of h.sandbox.SQMindset.items) { h.route('mindset-' + item.id); assert.match(h.app.innerHTML, new RegExp('<h1>')); assert.ok(h.app.innerHTML.includes('<svg'), item.id); }
  h.route('mindset-plan-migrations');
  const before = JSON.parse(JSON.stringify(h.sandbox.SQMindset.startOrder(h.sandbox.SQMindset.byId['plan-migrations'])));
  h.click({mindAction: 'down', mindId: 'plan-migrations', pos: '0'});
  const moved = JSON.parse(h.memory.get('staffquest.mindset.v1')).attempts['plan-migrations'].order;
  assert.deepEqual(moved, [before[1], before[0], ...before.slice(2)]);
  h.click({mindAction: 'flag', mindId: 'operable-systems', line: '0'});
  h.click({mindAction: 'flag', mindId: 'operable-systems', line: '0'});
  assert.deepEqual(JSON.parse(h.memory.get('staffquest.mindset.v1')).attempts['operable-systems'].flags, []);
  h.route('field-10');
  assert.match(h.app.innerHTML, /Staff mindset reps for this week/);
  assert.ok(h.app.innerHTML.includes('<svg'), 'field guide path is a diagram');
  h.click({cmAction: 'skip'}); // past the company map, Today runs the mission loop
  h.click({view: 'today'});
  assert.match(h.app.innerHTML, /Today’s staff rep/);
  assert.match(h.app.innerHTML, /The system behind the symptom/);
  h.route('mindset-not-a-rep');
  assert.match(h.app.innerHTML, /Today’s practice/, 'unknown rep routes are ignored');
});

test('XP, rank and badges reflect committed reps; backups carry the gym and older backups still import', async () => {
  const h = setup(); h.boot();
  h.route('mindset-quantify');
  h.input({mindField: 'estimate', mindId: 'quantify'}, '400');
  h.input({mindField: 'reasoning', mindId: 'quantify'}, 'Misses go from 10% to 20% of 2,000 reads, so 200 becomes 400.');
  h.click({mindAction: 'reveal', mindId: 'quantify'});
  assert.match(h.notices.at(-1), /\+50 XP/);
  h.click({view: 'progress'});
  assert.match(h.app.innerHTML, /50 XP/);
  assert.match(h.app.innerHTML, /class="got"[^>]*><span aria-hidden="true">★<\/span><strong>First staff rep/);
  assert.match(h.app.innerHTML, /Staff mindset reps/);
  h.click({action: 'export'});
  const backup = JSON.parse(await h.blobs.at(-1).text());
  assert.equal(backup.mindset.attempts.quantify.firstScore, 1);

  const fresh = setup(); fresh.boot();
  const file = (obj) => ({id: 'import-file', files: [{size: 100, text: async () => JSON.stringify(obj)}], dataset: {}, value: ''});
  await fresh.events.change({target: file(backup)});
  assert.equal(JSON.parse(fresh.memory.get('staffquest.mindset.v1')).attempts.quantify.firstScore, 1);

  const legacy = {...backup}; delete legacy.mindset;
  const third = setup(); third.boot();
  await third.events.change({target: file(legacy)});
  assert.match(third.notices.at(-1), /restored/i);

  const bad = {...backup, mindset: {version: 1, attempts: {quantify: {...backup.mindset.attempts.quantify, firstScore: 7}}}};
  const fourth = setup(); fourth.boot();
  await fourth.events.change({target: file(bad)});
  assert.match(fourth.notices.at(-1), /Unsupported mindset backup/);
  assert.equal(fourth.memory.get('staffquest.mindset.v1'), undefined);
});
