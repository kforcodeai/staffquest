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
  const key = (dataset, value, k = 'Enter') => events.keydown({key: k, preventDefault() {}, target: {dataset, value, matches: () => false}});
  return {sandbox, O: sandbox.SQOncall, app, memory, notices, blobs, click, input, route, key, events, boot: () => vm.runInContext(source('app.js'), sandbox)};
}
const UPDATE = '10:00 UTC: Mitigated. About 4% of requests failed from 09:40 to 09:52. We rolled back and verified recovery. Next update at 11:00.';
function debrief(h, id, cause, followup) {
  h.click({ocAction: 'end', ocId: id});
  h.click({ocAction: 'cause', ocId: id, index: String(cause)});
  h.click({ocAction: 'followup', ocId: id, index: String(followup)});
  h.input({ocField: 'update', ocId: id}, UPDATE);
  h.click({ocAction: 'submit', ocId: id});
}

test('every shift is well formed: reachable clues, a safe fix, a tempting trap, valid answers and an expert path', () => {
  const {O} = setup();
  assert.ok(O.shifts.length >= 8);
  assert.equal(new Set(O.shifts.map(s => s.id)).size, O.shifts.length);
  for (const s of O.shifts) {
    const ids = new Set(s.commands.map(c => c.id));
    assert.equal(ids.size, s.commands.length, s.id + ' duplicate command ids');
    assert.ok(s.clues.length >= 4, s.id);
    for (const clue of s.clues) assert.ok(s.commands.some(c => c.clue === clue.id), s.id + ' clue unreachable: ' + clue.id);
    assert.ok(s.commands.some(c => c.tag === 'fix' && (c.sets || []).includes('mitigated') && !c.harm), s.id + ' needs a safe mitigation');
    assert.ok(s.commands.some(c => c.tag === 'risky'), s.id + ' needs a tempting trap');
    assert.ok(s.commands.some(c => c.verify), s.id + ' needs a verification command');
    for (const [cid, why] of s.expert.path) { assert.ok(ids.has(cid), s.id + ' expert step ' + cid); assert.ok(why.length > 20); }
    for (const cmd of s.starter) assert.ok(O.match(s, cmd), s.id + ' starter does not match: ' + cmd);
    for (const c of s.commands) {
      assert.equal(O.match(s, c.cmd)?.id, c.id, s.id + ' canonical command routes elsewhere: ' + c.id);
      assert.ok(c.out && c.out.length > 1, s.id + ':' + c.id);
      for (const v of Object.values(c.when || {})) assert.ok(v.length > 1);
    }
    for (const q of [s.cause, s.followup]) { assert.equal(q.options.length, 4); assert.ok(q.options[q.answer]); }
    assert.ok(s.followup.why.length > 60);
    for (const field of ['update', 'mechanism', 'trap', 'staff', 'interview']) assert.ok(s.expert[field].length > 80, s.id + ' ' + field);
    for (const w of s.weeks) assert.ok(Number.isInteger(w) && w >= 1 && w <= 24);
    assert.ok(s.par > 0 && s.impact.unit);
  }
});

test('following the expert path mitigates within par, verifies, and earns three stars on every shift', () => {
  const h = setup(); h.boot();
  for (const s of h.O.shifts) {
    h.click({ocAction: 'start', ocId: s.id});
    for (const [cid] of s.expert.path) h.O.exec(s.id, s.commands.find(c => c.id === cid).cmd);
    const run = h.O.snapshot().runs[s.id];
    assert.ok(run.mitigatedAt !== null && run.mitigatedAt <= s.par, s.id + ' mitigated at ' + run.mitigatedAt);
    assert.equal(run.verified, true, s.id + ' verified');
    assert.deepEqual(run.harms, [], s.id + ' expert path is safe');
    debrief(h, s.id, s.cause.answer, s.followup.answer);
    const after = h.O.snapshot().runs[s.id];
    assert.ok(after.first.score >= 85, s.id + ' scored ' + after.first.score);
    assert.equal(h.O.stars(after.first.score), 3);
  }
  assert.equal(h.O.stats().done, h.O.shifts.length);
  assert.equal(h.O.next(), null);
});

test('the review stays hidden until the debrief is complete; the terminal ignores input before the page and after the shift', () => {
  const h = setup(); h.boot();
  const id = 'pool-starvation';
  h.O.exec(id, 'dash orders-service');
  assert.equal(h.O.snapshot().runs[id], undefined, 'commands before acknowledging are ignored');
  h.route('oncall-' + id);
  assert.match(h.app.innerHTML, /Acknowledge page and start the shift/);
  assert.match(h.app.innerHTML, /data-view="oncall" class="active" aria-current="page"/);
  h.click({ocAction: 'start', ocId: id});
  h.key({ocInput: '', ocId: id}, 'dash orders-service');
  h.key({ocInput: '', ocId: id}, 'kubectl get crd');
  h.key({ocInput: '', ocId: id}, 'rm -rf /');
  let run = h.O.snapshot().runs[id];
  assert.deepEqual(run.log.map(e => e.id), ['dash', 'tool', 'unknown']);
  assert.equal(run.clock, 2, 'a known tool costs a minute; an unknown command costs nothing');
  assert.match(h.app.innerHTML, /zsh: command not found: rm/);
  assert.match(h.app.innerHTML, /Evidence board/);
  h.click({ocAction: 'end', ocId: id});
  assert.match(h.app.innerHTML, /customers still affected/);
  h.click({ocAction: 'submit', ocId: id});
  assert.match(h.notices.at(-1), /Pick a root cause/);
  assert.doesNotMatch(h.app.innerHTML, /How a staff engineer ran it/);
  h.O.exec(id, 'flags set orders.defer_payment_capture on');
  assert.equal(h.O.snapshot().runs[id].mitigatedAt, null, 'the shift is over: no late mitigation');
  h.click({ocAction: 'cause', ocId: id, index: '1'});
  h.click({ocAction: 'followup', ocId: id, index: '0'});
  h.input({ocField: 'update', ocId: id}, 'Too short.');
  h.click({ocAction: 'submit', ocId: id});
  assert.match(h.notices.at(-1), /status update/);
  h.input({ocField: 'update', ocId: id}, '<img src=x onerror=alert(1)> ' + UPDATE);
  h.click({ocAction: 'submit', ocId: id});
  assert.match(h.app.innerHTML, /How a staff engineer ran it/);
  assert.match(h.app.innerHTML, /&lt;img src=x/);
  assert.ok(!h.app.innerHTML.includes('<img src=x'));
  run = h.O.snapshot().runs[id];
  assert.ok(run.first.score < 40, 'not mitigated, wrong cause and follow-up: ' + run.first.score);
});

test('harmful moves cost safety, data loss zeroes the mitigation, and consulting the owner makes a one-way move legitimate', () => {
  const {O} = setup();
  const play = (id, cmds) => { O.handle({dataset: {ocAction: 'start', ocId: id}}, () => {}, () => {}); cmds.forEach(c => O.exec(id, c)); return O.snapshot().runs[id]; };
  const flush = play('cache-cliff', ['redis-cli FLUSHALL', 'redis-cli UNLINK export:prices:2026-12-04:all-regions export:prices:2026-12-05:all-regions']);
  assert.deepEqual(flush.harms, ['flush']);
  assert.equal(flush.rate, 3);
  assert.equal(O.score(O.byId['cache-cliff'], flush).parts.find(p => p[0] === 'Safe actions')[1], 7);
  const seek = play('poison-message', ['gcloud pubsub subscriptions seek order-events-fulfillment --time=2026-12-05T09:58:00Z', 'dash fulfillment-worker']);
  assert.ok(seek.flags.dataloss && seek.impact >= 182400);
  const sc = O.score(O.byId['poison-message'], {...seek, cause: 1, followup: 2});
  assert.equal(sc.parts[0][1], 0, 'no mitigation credit for data loss');
  assert.equal(sc.parts[2][1], 0, 'no verification credit for data loss');
  assert.equal(sc.parts[3][1], 0);
  const alone = play('wal-slot', [`psql -c "select pg_drop_replication_slot('debezium_analytics')"`]);
  assert.deepEqual(alone.harms, ['drop'], 'dropping another team’s slot alone is a harmful one-way move');
  const {O: O2} = setup();
  O2.handle({dataset: {ocAction: 'start', ocId: 'wal-slot'}}, () => {}, () => {});
  O2.exec('wal-slot', 'page analytics-oncall "ok to drop the slot?"');
  O2.exec('wal-slot', `psql -c "select pg_drop_replication_slot('debezium_analytics')"`);
  assert.deepEqual(O2.snapshot().runs['wal-slot'].harms, []);
  const partial = play('sawtooth', ['kubectl set resources deployment/agent-runtime -n agents --limits=memory=2Gi --requests=memory=2Gi']);
  assert.ok(partial.mitigatedAt !== null && !partial.flags.full, 'raising the limit is only a stopgap');
  const timeout = play('retry-storm', ['flags set llm.request_timeout_ms 5000']);
  assert.equal(timeout.mitigatedAt, null, 'a still-too-short timeout is not the revert');
});

test('the disk countdown turns into customer impact, and making it worse brings the deadline closer', () => {
  const {O} = setup();
  O.handle({dataset: {ocAction: 'start', ocId: 'wal-slot'}}, () => {}, () => {});
  O.exec('wal-slot', `psql -c "delete from orders where created_at < now() - interval '2 years'"`);
  let run = O.snapshot().runs['wal-slot'];
  assert.equal(run.deadline, 42);
  assert.equal(run.impact, 0);
  for (let i = 0; i < 45; i++) O.exec('wal-slot', 'dash orders-db');
  run = O.snapshot().runs['wal-slot'];
  assert.ok(run.flags.diskfull && run.impact > 0, 'orders fail after the disk fills');
});

test('retries keep the first score, hints cost points, and the toolbelt remembers useful commands', () => {
  const h = setup(); h.boot();
  const s = h.O.byId['retry-storm'];
  h.click({ocAction: 'start', ocId: s.id});
  h.O.exec(s.id, 'hint'); h.O.exec(s.id, 'hint');
  const run = h.O.snapshot().runs[s.id];
  assert.equal(run.hints, 2);
  assert.match(h.O.render('oncall-' + s.id), /Hint: /);
  for (const [cid] of s.expert.path) h.O.exec(s.id, s.commands.find(c => c.id === cid).cmd);
  debrief(h, s.id, s.cause.answer, s.followup.answer);
  const first = h.O.snapshot().runs[s.id].first.score;
  assert.equal(h.O.score(s, h.O.snapshot().runs[s.id]).hintCost, 8);
  h.click({ocAction: 'retry', ocId: s.id});
  h.click({ocAction: 'start', ocId: s.id});
  h.O.exec(s.id, 'kubectl scale deployment/llm-gateway --replicas=20 -n ai');
  debrief(h, s.id, 0, 0);
  const after = h.O.snapshot().runs[s.id];
  assert.equal(after.first.score, first);
  assert.equal(after.tries, 2);
  assert.match(h.notices.at(-1), /first score stays/);
  h.route('oncall');
  assert.match(h.app.innerHTML, /The commands that told you something/);
  assert.match(h.app.innerHTML, /flags set llm.request_timeout_ms 30000/);
});

test('backups carry on-call runs, reject tampered records, and older backups still import', async () => {
  const h = setup(); h.boot();
  const s = h.O.byId['friday-deploy'];
  h.click({ocAction: 'start', ocId: s.id});
  for (const [cid] of s.expert.path) h.O.exec(s.id, s.commands.find(c => c.id === cid).cmd);
  debrief(h, s.id, s.cause.answer, s.followup.answer);
  h.click({view: 'progress'});
  assert.match(h.app.innerHTML, /On-call shifts/);
  assert.match(h.app.innerHTML, /First page/);
  h.click({action: 'export'});
  const backup = JSON.parse(await h.blobs.at(-1).text());
  assert.ok(backup.oncall.runs['friday-deploy'].first.score >= 85);
  const file = obj => ({id: 'import-file', files: [{size: 100, text: async () => JSON.stringify(obj)}], dataset: {}, value: ''});

  const fresh = setup(); fresh.boot();
  await fresh.events.change({target: file(backup)});
  assert.equal(JSON.parse(fresh.memory.get('staffquest.oncall.v1')).runs['friday-deploy'].first.score, backup.oncall.runs['friday-deploy'].first.score);

  const legacy = {...backup}; delete legacy.oncall;
  const old = setup(); old.boot();
  await old.events.change({target: file(legacy)});
  assert.match(old.notices.at(-1), /restored/i);

  for (const bad of [
    {...backup.oncall, version: 2},
    {...backup.oncall, runs: {'not-a-shift': backup.oncall.runs['friday-deploy']}},
    {...backup.oncall, runs: {'friday-deploy': {...backup.oncall.runs['friday-deploy'], log: [{in: 'x', id: 'made-up', v: '', at: 0}]}}},
    {...backup.oncall, runs: {'friday-deploy': {...backup.oncall.runs['friday-deploy'], clues: ['nope']}}},
    {...backup.oncall, runs: {'friday-deploy': {...backup.oncall.runs['friday-deploy'], flags: {mitigated: 'yes'}}}},
    {...backup.oncall, runs: {'friday-deploy': {...backup.oncall.runs['friday-deploy'], first: {score: 900, mitigatedAt: 1, harms: 0, at: null}}}}
  ]) {
    const t = setup(); t.boot();
    await t.events.change({target: file({...backup, oncall: bad})});
    assert.match(t.notices.at(-1), /Unsupported on-call backup/);
    assert.equal(t.memory.get('staffquest.oncall.v1'), undefined);
  }
});

test('Today shows the daily loop and the welcome; the theme toggle and field guide link into the simulator', () => {
  const h = setup(); h.boot();
  assert.match(h.app.innerHTML, /Welcome to StaffQuest/);
  // A new learner starts with the company map, not a terminal: no shift is offered on day 1.
  assert.match(h.app.innerHTML, /class="loop five"/);
  assert.match(h.app.innerHTML, /href="#map-1-learn"/);
  assert.doesNotMatch(h.app.innerHTML, /href="#oncall-/);
  h.click({cmAction: 'skip'});
  assert.match(h.app.innerHTML, /class="loop"/);
  assert.match(h.app.innerHTML, /href="#oncall-sawtooth"/, 'the first page after the map is the week 5 shift');
  assert.doesNotMatch(h.app.innerHTML, /href="#oncall-friday-deploy"/, 'the Friday deploy waits for week 7');
  assert.match(h.app.innerHTML, /Today’s staff rep/);
  assert.match(h.app.innerHTML, /data-action="theme"/);
  h.click({action: 'dismiss-welcome'});
  assert.doesNotMatch(h.app.innerHTML, /Welcome to StaffQuest/);
  assert.equal(h.memory.get('staffquest.welcome'), 'dismissed');
  h.click({view: 'oncall'});
  assert.match(h.app.innerHTML, /Take the pager/);
  for (const s of h.O.shifts) { h.route('oncall-' + s.id); assert.ok(h.app.innerHTML.includes('<h1>' + s.title + '</h1>'), s.id); assert.ok(h.app.innerHTML.includes('<svg'), s.id + ' path diagram'); }
  h.route('field-10');
  assert.match(h.app.innerHTML, /On-call shifts that use this week/);
  assert.match(h.app.innerHTML, /#oncall-cache-cliff/);
  h.route('oncall-not-a-shift');
  assert.match(h.app.innerHTML, /On-call shifts that use this week/, 'unknown shift routes are ignored');
});
