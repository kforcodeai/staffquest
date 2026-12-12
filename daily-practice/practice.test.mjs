import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Review queue, Read the graph, Job readiness and the four-step Today loop.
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
  return {sandbox, R: sandbox.SQReview, S: sandbox.SQSignals, Y: sandbox.SQReadiness, app, memory, notices, blobs, click, input, route, events, boot: () => vm.runInContext(source('app.js'), sandbox)};
}
const file = obj => ({id: 'import-file', files: [{size: 100, text: async () => JSON.stringify(obj)}], dataset: {}, value: ''});
const COMMENT = 'Blocking: this holds a pooled connection during an external HTTP call. Could we use an outbox?';

test('every pull request is well formed: issues and decoys are on real lines, verdicts are valid and the explanations are substantive', () => {
  const {R, sandbox} = setup();
  assert.ok(R.prs.length >= 10);
  assert.equal(new Set(R.prs.map(p => p.id)).size, R.prs.length);
  assert.ok(R.prs.some(p => p.verdict.includes('approve')), 'at least one PR should be approved: calibration matters');
  for (const p of R.prs) {
    const tagged = new Set(p.lines.flatMap(l => l.issues)), decoys = new Set(p.lines.flatMap(l => l.decoys));
    assert.ok(p.issues.length >= 1 && p.decoys.length >= 1, p.id);
    for (const i of p.issues) {
      assert.ok(tagged.has(i.id), p.id + ' issue not on any line: ' + i.id);
      assert.ok(['blocker', 'major', 'minor'].includes(i.severity), p.id);
      for (const field of ['incident', 'fix', 'comment']) assert.ok(i[field].length > 60, p.id + ':' + i.id + ' ' + field);
    }
    for (const d of p.decoys) { assert.ok(decoys.has(d.id), p.id + ' decoy not on any line: ' + d.id); assert.ok(d.why.length > 60); }
    for (const t of tagged) assert.ok(p.issues.some(i => i.id === t), p.id + ' unknown issue tag ' + t);
    for (const t of decoys) assert.ok(p.decoys.some(d => d.id === t), p.id + ' unknown decoy tag ' + t);
    assert.ok(p.verdict.length && p.verdict.every(v => ['approve', 'comment', 'request'].includes(v)));
    for (const field of ['verdictWhy', 'staff', 'interview', 'atWork', 'summary']) assert.ok(p[field].length > 60, p.id + ' ' + field);
    for (const w of p.weeks) assert.ok(Number.isInteger(w) && w >= 1 && w <= 24);
    for (const s of p.shifts) assert.ok(sandbox.SQOncall.byId[s], p.id + ' links a missing shift ' + s);
    assert.ok(p.lines.every(l => !/⟦|⟧/.test(l.text)), p.id + ' markers must be stripped');
    const perfect = R.score(p, {flags: p.lines.filter(l => l.issues.length).map(l => l.n), verdict: p.verdict[0]});
    assert.equal(perfect.total, 100, p.id);
    const decoyOnly = R.score(p, {flags: p.lines.filter(l => l.decoys.length).map(l => l.n), verdict: p.verdict[0]});
    assert.ok(decoyOnly.total < 40, p.id + ' flagging only decoys must score low');
  }
});

test('a review is committed before the staff review opens, the first score is kept, and user text is escaped', () => {
  const h = setup(); h.boot();
  const p = h.R.byId['receipt-in-transaction'], tx = p.lines.find(l => l.issues.includes('net-in-tx')), decoy = p.lines.find(l => l.decoys.length);
  h.route('review-' + p.id);
  assert.match(h.app.innerHTML, /<h1>Email the receipt as part of order creation<\/h1>/);
  assert.match(h.app.innerHTML, /data-view="review" class="active" aria-current="page"/);
  assert.doesNotMatch(h.app.innerHTML, /What a staff engineer flagged/);
  assert.doesNotMatch(h.app.innerHTML, /⟦/);
  h.click({rvAction: 'flag', rvId: p.id, line: String(tx.n)});
  h.click({rvAction: 'flag', rvId: p.id, line: String(decoy.n)});
  h.click({rvAction: 'flag', rvId: p.id, line: '999'});
  h.click({rvAction: 'submit', rvId: p.id});
  assert.match(h.notices.at(-1), /verdict/);
  h.click({rvAction: 'verdict', rvId: p.id, verdict: 'request'});
  h.input({rvField: 'comment', rvId: p.id}, COMMENT + ' <img src=x onerror=alert(1)>');
  h.click({rvAction: 'submit', rvId: p.id});
  assert.match(h.app.innerHTML, /What a staff engineer flagged/);
  assert.match(h.app.innerHTML, /Looked risky, was fine/);
  assert.match(h.app.innerHTML, /&lt;img src=x/);
  assert.ok(!h.app.innerHTML.includes('<img src=x'));
  const saved = JSON.parse(h.memory.get('staffquest.review.v1')).runs[p.id];
  assert.deepEqual(saved.first.caught, ['net-in-tx']);
  assert.equal(saved.first.falseFlags, 1);
  const first = saved.first.score;
  assert.ok(first > 40 && first < 85, 'one blocker, one decoy: ' + first);
  h.click({rvAction: 'retry', rvId: p.id});
  for (const l of p.lines.filter(x => x.issues.length)) h.click({rvAction: 'flag', rvId: p.id, line: String(l.n)});
  h.click({rvAction: 'verdict', rvId: p.id, verdict: 'request'});
  h.click({rvAction: 'submit', rvId: p.id});
  assert.match(h.app.innerHTML, /Practice attempt · first score/);
  assert.equal(JSON.parse(h.memory.get('staffquest.review.v1')).runs[p.id].first.score, first, 'first attempt is kept');
  h.click({view: 'progress'});
  assert.match(h.app.innerHTML, /Code reviews/);
  assert.match(h.app.innerHTML, /First review/);
});

test('graph rounds are well formed: valid answers, consistent series, shuffled options and real links', () => {
  const {S, sandbox} = setup();
  assert.ok(S.rounds.length >= 12);
  const positions = new Set();
  for (const r of S.rounds) {
    assert.equal(r.options.length, 4, r.id);
    assert.ok(Number.isInteger(r.answer) && r.options[r.answer], r.id);
    for (const c of r.charts) {
      const n = c.series[0].pts.length;
      assert.ok(n >= 24 && c.series.length <= 3, r.id + ' at most three series per chart');
      for (const s of c.series) { assert.equal(s.pts.length, n, r.id + ' ' + s.name); assert.ok(s.pts.every(Number.isFinite), r.id); }
      for (const m of c.marks || []) assert.ok(m.at >= 0 && m.at < n);
    }
    const band = r.charts[r.band.chart]; assert.ok(band && r.band.from >= 0 && r.band.to < band.series[0].pts.length && r.band.from < r.band.to, r.id + ' band');
    for (const field of ['why', 'check', 'misread', 'context']) assert.ok(r[field].length > 40, r.id + ' ' + field);
    if (r.shift) assert.ok(sandbox.SQOncall.byId[r.shift], r.id + ' links a missing shift');
    const order = S.order(r);
    assert.deepEqual([...order].sort(), [0, 1, 2, 3]);
    positions.add(order.indexOf(r.answer));
    for (let ci = 0; ci < r.charts.length; ci++) { const svg = S.chart(r, ci, true); assert.match(svg, /role="img" aria-label="/); assert.match(svg, /Data table/); }
  }
  assert.ok(positions.size >= 3, 'the right answer must not sit in the same slot every time');
});

test('a graph read records the first answer and its time, reveals the tell, and backups validate it', async () => {
  const h = setup(); h.boot();
  const r = h.S.byId['tail-not-cpu'], wrong = (r.answer + 1) % 4;
  h.route('signals-' + r.id);
  assert.match(h.app.innerHTML, /the clock is running/);
  assert.doesNotMatch(h.app.innerHTML, /Check next/);
  h.click({sgAction: 'answer', sgId: r.id, index: String(wrong)});
  assert.match(h.app.innerHTML, /Check next/);
  assert.match(h.app.innerHTML, /the tell/);
  assert.match(h.app.innerHTML, /✗ Your answer/);
  assert.match(h.app.innerHTML, /✓ Best read/);
  h.click({sgAction: 'retry', sgId: r.id});
  h.click({sgAction: 'answer', sgId: r.id, index: String(r.answer)});
  const saved = JSON.parse(h.memory.get('staffquest.signals.v1')).rounds[r.id];
  assert.equal(saved.first.choice, wrong);
  assert.equal(saved.first.correct, false);
  assert.equal(saved.latest, r.answer);
  assert.equal(h.S.stats().xp, 10);
  h.click({action: 'export'});
  const backup = JSON.parse(await h.blobs.at(-1).text());
  assert.equal(backup.signals.rounds[r.id].first.choice, wrong);
  const fresh = setup(); fresh.boot();
  await fresh.events.change({target: file(backup)});
  assert.equal(JSON.parse(fresh.memory.get('staffquest.signals.v1')).rounds[r.id].first.choice, wrong);
  for (const bad of [
    {...backup.signals, version: 9},
    {...backup.signals, rounds: {'made-up': backup.signals.rounds[r.id]}},
    {...backup.signals, rounds: {[r.id]: {...backup.signals.rounds[r.id], first: {...backup.signals.rounds[r.id].first, correct: true}}}},
    {...backup.signals, rounds: {[r.id]: {...backup.signals.rounds[r.id], latest: 7}}}
  ]) {
    const t = setup(); t.boot();
    await t.events.change({target: file({...backup, signals: bad})});
    assert.match(t.notices.at(-1), /Unsupported graph-reading backup/);
    assert.equal(t.memory.get('staffquest.signals.v1'), undefined);
  }
});

test('review backups round-trip, older backups without the new keys still import, and tampered reviews are rejected', async () => {
  const h = setup(); h.boot();
  const p = h.R.byId['payment-retries'];
  for (const l of p.lines.filter(x => x.issues.length)) h.click({rvAction: 'flag', rvId: p.id, line: String(l.n)});
  h.click({rvAction: 'verdict', rvId: p.id, verdict: 'request'});
  h.input({rvField: 'comment', rvId: p.id}, COMMENT);
  h.click({rvAction: 'submit', rvId: p.id});
  h.click({action: 'export'});
  const backup = JSON.parse(await h.blobs.at(-1).text());
  assert.equal(backup.review.runs[p.id].first.score, 100);
  const fresh = setup(); fresh.boot();
  await fresh.events.change({target: file(backup)});
  assert.equal(JSON.parse(fresh.memory.get('staffquest.review.v1')).runs[p.id].first.score, 100);
  const legacy = {...backup}; delete legacy.review; delete legacy.signals;
  const old = setup(); old.boot();
  await old.events.change({target: file(legacy)});
  assert.match(old.notices.at(-1), /restored/i);
  for (const bad of [
    {...backup.review, version: 2},
    {...backup.review, runs: {'not-a-pr': backup.review.runs[p.id]}},
    {...backup.review, runs: {[p.id]: {...backup.review.runs[p.id], flags: [9999]}}},
    {...backup.review, runs: {[p.id]: {...backup.review.runs[p.id], verdict: 'merge-it'}}},
    {...backup.review, runs: {[p.id]: {...backup.review.runs[p.id], first: {...backup.review.runs[p.id].first, caught: ['invented']}}}}
  ]) {
    const t = setup(); t.boot();
    await t.events.change({target: file({...backup, review: bad})});
    assert.match(t.notices.at(-1), /Unsupported review backup/);
    assert.equal(t.memory.get('staffquest.review.v1'), undefined);
  }
});

test('job readiness links only to reps that exist and reflects practice', () => {
  const h = setup(); h.boot();
  const ids = {oncall: id => h.sandbox.SQOncall.byId[id], signals: id => h.S.byId[id], review: id => h.R.byId[id], mindset: id => h.sandbox.SQMindset.items.find(i => i.id === id), decision: id => h.sandbox.SQ_DECISIONS.find(d => d.id === id)};
  assert.equal(h.Y.items.length, 12);
  for (const item of h.Y.items) for (const [kind, id] of item.reps) assert.ok(ids[kind] && ids[kind](id), item.id + ' links a missing ' + kind + ': ' + id);
  h.route('ready');
  assert.match(h.app.innerHTML, /Could you own this on Monday\?/);
  assert.match(h.app.innerHTML, /0<\/strong><span>of 12 practised/);
  for (const id of ['tail-not-cpu', 'one-bad-pod', 'cpu-throttling', 'cache-miss-storm']) h.click({sgAction: 'answer', sgId: id, index: '0'});
  assert.equal(h.Y.summary().practised, 1);
  h.route('ready');
  assert.match(h.app.innerHTML, /● Practised/);
});

test('Today runs a four-step loop with one next step, and alternates the hands-on rep between a page and a pull request', () => {
  const h = setup(); h.boot();
  h.click({cmAction: 'skip'});
  assert.match(h.app.innerHTML, /Today’s practice/);
  assert.match(h.app.innerHTML, /Week 5 · Day 1 · Zoom into the platform/);
  assert.equal((h.app.innerHTML.match(/class="loop-step /g) || []).length, 4);
  assert.equal((h.app.innerHTML.match(/class="up-next"/g) || []).length, 1);
  assert.match(h.app.innerHTML, /href="#signals-sawtooth"/);
  assert.match(h.app.innerHTML, /href="#oncall-sawtooth"/);
  assert.match(h.app.innerHTML, /More ways to practise/);
  h.click({day: 1});
  assert.match(h.app.innerHTML, /k-oncall/, 'no pull request is reached in week 5, so the page stays');
  h.click({day: 37}); // Timeouts, retries & idempotency: week 16, where pull requests and shifts are both reached
  assert.match(h.app.innerHTML, /Week 16 · Day 3/);
  assert.match(h.app.innerHTML, /k-review/, 'odd days offer a pull request');
  h.click({day: 36});
  assert.match(h.app.innerHTML, /k-oncall/, 'even days offer a page');
  h.click({sgAction: 'answer', sgId: 'sawtooth', index: '1'});
  h.click({view: 'today'});
  assert.match(h.app.innerHTML, /loop-step done k-warmup/);
  for (const view of ['review', 'signals', 'ready']) { h.click({view}); assert.ok(h.app.innerHTML.includes('<h1>'), view); }
  h.route('field-10');
  assert.match(h.app.innerHTML, /Pull requests that hide this week’s failure/);
  assert.match(h.app.innerHTML, /Dashboards that show this week’s failure/);
});
