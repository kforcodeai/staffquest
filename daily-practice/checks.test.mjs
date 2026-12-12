import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source = name => fs.readFileSync(new URL('./dist/' + name, import.meta.url), 'utf8');
const scripts = Array.from(source('index.html').matchAll(/<script defer src="([^"]+)"><\/script>/g), match => match[1]);
function setup(saved = null, unavailable = false) {
  const memory = new Map(saved ? [['staffquest.daily.v1', saved]] : []);
  const events = {}, windowEvents = {}, downloads = [], blobs = [];
  const element = () => ({innerHTML:'', textContent:'', value:'', dataset:{}, classList:{add(){},remove(){}}, addEventListener(){}, focus(){}, scrollIntoView(){}, append(){}, remove(){}, click(){}});
  const app = element(); app.addEventListener = (name,fn) => {events[name]=fn;};
  const nodes = new Map([['app',app],['notice',element()],['main',element()],['import-file',element()],['field-results',element()]]);
  const storage = {getItem:k => {if(unavailable)throw Error('blocked');return memory.get(k)??null;},setItem:(k,v)=>{if(unavailable)throw Error('blocked');memory.set(k,v);}};
  const sandbox = {console, Date, JSON, Blob, URL:{createObjectURL:blob=>{blobs.push(blob);return 'blob:test';},revokeObjectURL(){}}, setTimeout:()=>1,clearTimeout(){}, localStorage:storage, location:{hash:''},scrollTo(){},confirm:()=>true,addEventListener(name,fn){windowEvents[name]=fn;},
    document:{getElementById:id => nodes.get(id)||element(),querySelector:selector=>selector==='[data-save-label]'?element():selector==='.storage-banner'&&app.innerHTML.includes('storage-banner')?element():null,
      createElement:()=>({...element(),click(){downloads.push(this.download);}}),body:{append(){}}}};
  sandbox.window=sandbox; vm.createContext(sandbox);
  for (const name of scripts.filter(name => name !== 'app.js')) vm.runInContext(source(name),sandbox);
  const click=dataset=>events.click({target:{closest:()=>({dataset})}});
  const input=(field,value,type='text')=>events.input({target:{dataset:{field},value,type,checked:!!value}});
  const route = hash => {
    sandbox.location.hash = '#' + hash;
    windowEvents.hashchange();
  };
  return {sandbox,M:sandbox.SQModel,D:sandbox.SQ_DATA,app,memory,storage,events,downloads,blobs,click,input,route,boot:()=>vm.runInContext(source('app.js'),sandbox)};
}
test('curriculum covers 24 topics, 120 missions and 48 explained questions',()=>{
  const {M,D}=setup(); assert.equal(D.units.length,24); assert.equal(M.TOTAL,120);
  assert.equal(D.units.reduce((n,u)=>n+u.questions.length,0),48);
  for(const u of D.units) {
    for(const field of ['title','hook','practice','incident','decision','proof','sourceLabel','labLabel'])assert.ok(u[field].length>5,field);
    assert.equal(u.lesson.length,2); assert.ok(u.terms.length>=2);
    for(const url of [u.source,u.labUrl])assert.equal(new URL(url).protocol,'https:');
    for(const q of u.questions){assert.equal(q.options.length,3);assert.ok(q.why.length>25);assert.ok(q.options[q.answer]);}
  }
  for(let d=0;d<120;d++){
    const questions=M.questions(d,D.units);
    assert.ok(questions.length>=1);assert.equal(new Set(questions.map(q=>q.key)).size,questions.length);
  }
});
test('completion requires attempted work, checks and a useful note; wrong answers remain useful',()=>{
  const {M,D}=setup(); const original=M.initial(); let state=original;
  assert.equal(M.finish(state,0,M.questions(0,D.units)).errors.length,4);
  state=M.update(state,0,{learned:true,practiced:true,notes:'I ruled out DNS by resolving the same name from the failing client.',mode:'reading',assistance:'mentor',minutes:25});
  for(const q of M.questions(0,D.units))state=M.answer(state,0,q.key,1);
  const result=M.finish(state,0,M.questions(0,D.units),'2026-12-05T10:00:00.000Z');
  assert.equal(result.errors.length,0);assert.equal(Object.keys(original.entries).length,0);
  assert.equal(M.entry(result.state,0).mode,'reading');assert.equal(M.entry(result.state,0).assistance,'mentor');
  assert.equal(M.stats(result.state,D.units).firstCorrect,0);
  assert.equal(M.stats(result.state,D.units).handsOn,0);
  const twice=M.finish(result.state,0,M.questions(0,D.units),'2026-12-06T10:00:00.000Z');
  assert.equal(M.entry(twice.state,0).completedAt,'2026-12-05T10:00:00.000Z');
});
test('retry preserves first answer and increments attempts without inflating completion',()=>{
  const {M,D}=setup();let state=M.answer(M.initial(),0,'w0q0',2);
  state=M.answer(state,0,'w0q0',0);
  assert.equal(M.entry(state,0).answers.w0q0.first,2);assert.equal(M.entry(state,0).answers.w0q0.latest,0);
  assert.equal(M.entry(state,0).answers.w0q0.attempts,2);assert.equal(M.stats(state,D.units).firstCorrect,0);assert.equal(M.stats(state,D.units).done,0);
});
test('backup round-trip preserves notes, evidence, scope, help and first attempts',()=>{
  const {M}=setup();let state=M.update(M.initial(),17,{notes:'A literal <script> is notebook text, not executable HTML.',prediction:'A route is missing.',resource:'https://example.com/evidence',mode:'simulation',assistance:'ai',minutes:37});
  state=M.answer(state,17,'w3q1',1); state=M.visit(state,'2026-12-05');
  assert.equal(JSON.stringify(M.parse(JSON.stringify(state))),JSON.stringify(state));
  assert.equal(M.visit(state,'2026-12-05').visits.length,1);
});
test('malformed backups are rejected rather than silently replacing progress',()=>{
  const {M}=setup();
  for(const raw of ['{}','[]','null','{oops',JSON.stringify({...M.initial(),version:2}),JSON.stringify({...M.initial(),cursor:120}),JSON.stringify({...M.initial(),entries:{__invalid:{}}})])assert.throws(()=>M.parse(raw));
  const state=M.update(M.initial(),0,{minutes:10});state.entries.d0.minutes=-1;assert.throws(()=>M.parse(state));
});
test('load and save report unavailable/corrupt storage',()=>{
  const {M}=setup();
  const broken={getItem(){throw Error();},setItem(){throw Error();}};
  assert.ok(M.load(broken).error);assert.equal(M.save(broken,M.initial()),false);
  const corrupt={getItem:()=>'{invalid',setItem(){throw Error('must not run');}};
  assert.ok(M.load(corrupt).error);
});
test('next mission skips completed work, wraps and allows revisiting after full completion',()=>{
  const {M}=setup();let state=M.initial();
  state=M.update(state,1,{completedAt:'2026-12-05T10:00:00Z'});
  assert.equal(M.nextDay(state,0),2);assert.equal(M.nextDay(state,119),0);
  for(let n=0;n<120;n++)state=M.update(state,n,{completedAt:'2026-12-05T10:00:00Z'});
  assert.equal(M.nextDay(state,9),9);
});
test('all mission panels and primary views render without framework or network dependencies',()=>{
  const h=setup();h.boot();
  assert.match(h.app.innerHTML,/Today’s practice/);
  for(let day=0;day<120;day++){
    h.click({day:String(day)});
    for(const step of ['learn','practice','check','log']){h.click({step});assert.ok(h.app.innerHTML.includes('step-panel'));}
  }
  for(const view of ['roadmap','system','drills','decisions','workplace','progress','today']){h.click({view});assert.ok(h.app.innerHTML.includes('id="main"'));}
});
test('daily flow persists, escapes notebook content, completes and survives reload',()=>{
  const h=setup();h.boot();h.click({action:'learned'});h.click({action:'practiced'});
  h.click({answer:'1',question:'w0q0'});h.click({step:'log'});
  h.input('notes','I observed <img src=x onerror=alert(1)> as literal text; I still need a new lab.');
  h.input('resource','Exact exercise and command evidence');h.input('minutes','34');
  h.click({action:'finish'});
  const raw=h.memory.get('staffquest.daily.v1');assert.ok(JSON.parse(raw).entries.d0.completedAt);
  h.click({view:'progress'});assert.match(h.app.innerHTML,/&lt;img/);assert.ok(!h.app.innerHTML.includes('<img src=x'));
  h.click({action:'export'});assert.equal(h.downloads.length,1);
  const restored=setup(raw);restored.boot();assert.match(restored.app.innerHTML,/Field note complete/);
});
test('corrupt stored data is not overwritten on boot or subsequent edits',()=>{
  const h=setup('{not-valid');h.boot();h.click({step:'log'});h.input('notes','A new note in memory.');
  assert.equal(h.memory.get('staffquest.daily.v1'),'{not-valid');assert.match(h.app.innerHTML,/could not be read/);
});

test('incident decisions require inspected evidence and preserve first mistakes through completion',()=>{
  const h=setup();h.boot();h.click({view:'drills'});h.click({case:'routing'});
  h.click({decision:'1'});
  assert.equal(h.sandbox.SQOps.snapshot().runs[0].answers.length,0);
  assert.match(h.app.innerHTML,/Inspect the relevant evidence first/);
  h.click({clue:'impact'});h.click({clue:'endpoints'});
  h.click({decision:'0'});h.click({decision:'1'});
  let r=h.sandbox.SQOps.snapshot().runs[0];
  assert.equal(r.answers[0].first,0);assert.equal(r.answers[0].latest,1);assert.equal(r.answers[0].attempts,2);
  h.click({clue:'diff'});h.click({decision:'0'});h.click({decision:'2'});
  h.click({ops:'complete'});assert.equal(h.sandbox.SQOps.snapshot().runs[0].completedAt,null);
  h.sandbox.SQOps.input({id:'incident-note',value:'The selector selected no pods. Restore its intended mapping, then verify endpoints and repeated checkout success.',dataset:{}});
  h.click({ops:'complete'});r=h.sandbox.SQOps.snapshot().runs[0];
  assert.ok(r.completedAt);assert.match(h.app.innerHTML,/2\/3 first decisions supported/);
  const O=h.sandbox.SQOps;
  assert.equal(JSON.stringify(O.parse(O.snapshot())),JSON.stringify(O.snapshot()));
  assert.equal(O.due(Date.parse(r.completedAt)+8*86400000).length,1);
});

test('every incident can be completed from its packet; retries and hints are not independent operational evidence',()=>{
  const h=setup();h.boot();h.click({view:'drills'});
  for(const c of h.sandbox.SQ_OPS_DATA.cases){
    h.click({case:c.id});for(const clue of c.clues)h.click({clue:clue.id});
    h.click({ops:'hint'});
    for(const stage of c.stages)h.click({decision:String(stage.correct)});
    h.sandbox.SQOps.input({id:'incident-note',value:'Packet evidence supported a scoped change, customer verification, and a follow-up experiment in a real lab.',dataset:{}});
    h.click({ops:'complete'});assert.match(h.app.innerHTML,/thinking prompts used/);
    h.click({ops:'back'});
  }
  assert.equal(h.sandbox.SQOps.snapshot().runs.filter(r=>r.completedAt).length,h.sandbox.SQ_OPS_DATA.cases.length);
});

test('operations imports reject impossible progress and unsafe fields before restoring',()=>{
  const h=setup(),O=h.sandbox.SQOps;
  for(const value of [null,{}, {...O.blank(),runs:[null]}, {...O.blank(),fieldwork:{w25:{}}}])assert.throws(()=>O.parse(value));
  const impossible={caseId:'routing',startedAt:new Date().toISOString(),completedAt:new Date().toISOString(),note:'A long enough note is not sufficient proof of completed decisions.',hinted:false,opened:[],answers:[]};
  assert.throws(()=>O.restore({...O.blank(),runs:[impossible]}));
  assert.equal(O.snapshot().runs.length,0);
});

test('platform navigation, term lookup, and workplace evidence remain escaped and export together',()=>{
  const h=setup();h.boot();h.click({view:'system'});
  h.click({journey:'event'});assert.match(h.app.innerHTML,/transaction reaches analytics/);
  assert.deepEqual([...h.app.innerHTML.matchAll(/data-journey="([a-z]+)"/g)].map(m=>m[1]),['request','identity','access','release','infra','signal','event'],'the same seven journeys, in the company map order');
  assert.match(h.app.innerHTML,/href="#map"/);
  h.click({journey:'access'});assert.match(h.app.innerHTML,/SSO, groups &amp; just-in-time access/);
  h.click({stop:'iac'});assert.match(h.app.innerHTML,/must be replaced/);assert.match(h.app.innerHTML,/A change reaches the cloud itself<\/h2>/);
  h.click({term:'egress'});assert.match(h.app.innerHTML,/VPC, egress/);
  h.sandbox.SQOps.input({id:'term-search',value:'NAT',dataset:{}});
  h.click({view:'workplace'});assert.match(h.app.innerHTML,/Week 24/);
  h.sandbox.SQOps.input({id:'work-note-0',value:'Literal <script> text; describe observations without internal identifiers.',dataset:{work:'1',workField:'note'}});
  h.click({view:'workplace'});assert.match(h.app.innerHTML,/&lt;script&gt;/);
  assert.ok(!h.app.innerHTML.includes('Literal <script>'));
  assert.ok(h.memory.has('staffquest.ops.v1'));
  h.click({action:'export'});assert.equal(h.downloads.length,1);
});

test('operations storage failures preserve corrupt data and render a recovery route',()=>{
  const h=setup();h.memory.set('staffquest.ops.v1','{corrupt');h.boot();
  // Operations loads before boot, so use a fresh isolated context to exercise its failed read.
  vm.runInContext(source('operations.js'),h.sandbox);h.click({view:'drills'});
  assert.match(h.app.innerHTML,/not been overwritten/);
  h.click({case:'redis'});h.click({clue:'memory'});
  assert.equal(h.memory.get('staffquest.ops.v1'),'{corrupt');
});

test('combined backup restores daily and workplace evidence atomically, and legacy backups remain supported',async()=>{
  const h=setup();h.boot();h.input('notes','Daily note retained through the combined backup.');
  h.sandbox.SQOps.input({id:'work-note-0',value:'A generic pool-wait observation with no internal details.',dataset:{work:'1',workField:'note'}});
  h.click({action:'export'});
  const backup=JSON.parse(await h.blobs[0].text());
  assert.equal(backup.version,2);assert.equal(backup.operations.fieldwork.w1.note,'A generic pool-wait observation with no internal details.');
  const next=setup();next.boot();
  const restore=raw=>next.events.change({target:{id:'import-file',dataset:{},files:[{size:raw.length,text:async()=>raw}],value:''}});
  await restore(JSON.stringify(backup));
  assert.equal(next.sandbox.SQOps.snapshot().fieldwork.w1.note,backup.operations.fieldwork.w1.note);
  assert.equal(JSON.parse(next.memory.get('staffquest.daily.v1')).entries.d0.notes,backup.notebook.entries.d0.notes);
  const beforeDaily=next.memory.get('staffquest.daily.v1'),beforeOps=next.memory.get('staffquest.ops.v1');
  await restore(JSON.stringify({...backup,operations:{invalid:true}}));
  assert.equal(next.memory.get('staffquest.daily.v1'),beforeDaily);assert.equal(next.memory.get('staffquest.ops.v1'),beforeOps);
  await restore(JSON.stringify(backup.notebook));
  assert.equal(next.sandbox.SQOps.snapshot().fieldwork.w1.note,backup.operations.fieldwork.w1.note);
});

test('decision reviews open only after reasoning is recorded and backups retain the first attempt', async () => {
  const h = setup();
  const O = h.sandbox.SQOps;
  h.boot();
  h.click({view: 'decisions'});
  h.click({judgmentCase: 'ambiguous-charge'});
  assert.doesNotMatch(h.app.innerHTML, /Define the invariant|New constraint/);
  h.click({judgment: 'submit'});
  assert.match(h.app.innerHTML, /15 characters/);
  const write = (field, value) => h.events.input({target: {dataset: {judgmentField: field}, value}});
  const original = 'The provider could have accepted the request. <img src=x>';
  write('diagnosis', original);
  write('plan', 'Keep the operation pending and reconcile with the provider.');
  write('tradeoff', 'An asynchronous contract needs a usable status endpoint.');
  write('verification', 'Replay the same key and check that the provider charges once.');
  write('assistance', 'docs');
  assert.doesNotMatch(h.app.innerHTML, /Define the invariant/);
  h.click({judgment: 'submit'});
  assert.match(h.app.innerHTML, /Define the invariant/);
  assert.match(h.app.innerHTML, /Return for a new constraint/);
  assert.match(h.app.innerHTML, /&lt;img src=x&gt;/);
  write('diagnosis', 'Attempted edit after reviewing the case.');
  assert.equal(O.snapshot().decisions['ambiguous-charge'].first.diagnosis, original);
  h.click({view: 'progress'});
  assert.match(h.app.innerHTML, /1 first decision\(s\) recorded/);
  h.click({action: 'export'});
  h.click({action: 'journal'});
  const backup = JSON.parse(await h.blobs[0].text());
  assert.deepEqual(JSON.parse(JSON.stringify(O.parse(backup.operations))), backup.operations);
  assert.match(await h.blobs[1].text(), /Assistance: Reference material/);

  const {decisions, ...legacyOperations} = backup.operations;
  assert.deepEqual(Object.keys(O.parse(legacyOperations).decisions), []);
  const oldAttempt = decisions['ambiguous-charge'].first;
  const variant = h.sandbox.SQ_DECISIONS.find(item => item.id === 'ambiguous-charge').variant;
  const forged = {...oldAttempt};
  assert.throws(() => O.parse({...backup.operations, decisions: {'ambiguous-charge': {first: oldAttempt, transfer: forged}}}));

  const next = setup();
  next.memory.set('staffquest.ops.v1', JSON.stringify(backup.operations));
  vm.runInContext(source('operations.js'), next.sandbox);
  next.boot();
  next.click({view: 'decisions'});
  next.click({judgmentCase: 'ambiguous-charge'});
  assert.match(next.app.innerHTML, /Define the invariant/);
  assert.doesNotMatch(next.app.innerHTML, /The provider’s lookup endpoint is unavailable/);

  oldAttempt.submittedAt = '2000-01-01T00:00:00.000Z';
  O.restore(backup.operations);
  h.click({view: 'progress'});
  assert.match(h.app.innerHTML, /1 changed constraint\(s\) due/);
  h.click({view: 'decisions', openJudgment: 'ambiguous-charge'});
  assert.ok(h.app.innerHTML.includes(variant.question));
  assert.doesNotMatch(h.app.innerHTML, /Expert review of the changed constraint/);
  for (const field of ['diagnosis', 'plan', 'tradeoff', 'verification']) {
    write(field, 'The expired provider window makes resending unsafe without reconciliation.');
  }
  h.click({judgment: 'submit'});
  assert.match(h.app.innerHTML, /Expert review of the changed constraint/);
  assert.equal(O.snapshot().decisions['ambiguous-charge'].first.diagnosis, original);
  assert.ok(O.parse(O.snapshot()).decisions['ambiguous-charge'].transfer.submittedAt);
});

test('field guide search, week routes, failure links and decision handoffs work through the app', () => {
  const h = setup();
  h.sandbox.location.hash = '#field-24';
  h.boot();
  assert.match(h.app.innerHTML, /Capstone: restore, improve, explain/);
  assert.match(h.app.innerHTML, /guides\/ownership\.html/);
  assert.match(h.app.innerHTML, /data-view="field" class="active" aria-current="page"/);
  assert.doesNotMatch(h.app.innerHTML, /curriculum\.html#m23/);

  h.route('field');
  const search = query => {
    h.events.input({target: {id: 'field-search', value: query, dataset: {}}});
    return h.sandbox.document.getElementById('field-results').innerHTML;
  };
  assert.match(search('CDC'), /#field-19/);
  assert.match(search('connection pool'), /#field-09/);
  assert.match(search('corruption'), /divergence and suspected data corruption/);
  assert.match(search('<script>unknown</script>'), /No matches/);

  const referenced = new Set();
  const cases = h.sandbox.SQ_DECISIONS;
  assert.equal(new Set(cases.map(item => item.id)).size, cases.length);
  assert.equal(h.sandbox.SQ_FIELD.length, 24);
  for (const [i, lesson] of h.sandbox.SQ_FIELD.entries()) {
    h.route(h.sandbox.SQField.weekRoute(i + 1));
    assert.match(h.app.innerHTML, /Predict first/);
    assert.match(h.app.innerHTML, /System path/);
    assert.match(h.app.innerHTML, /Bring to review/);
    for (const fault of lesson.failures) {
      referenced.add(fault);
      assert.ok(h.sandbox.SQ_FIELD_FAILURES[fault], fault);
    }
    if (lesson.decision) assert.ok(cases.some(item => item.id === lesson.decision), lesson.decision);
    for (const [, href] of lesson.links) {
      const [page, fragment] = href.split('#');
      const html = source(page);
      if (fragment) assert.ok(html.includes('id="' + fragment + '"'), href);
    }
  }
  assert.deepEqual([...referenced].sort(), Object.keys(h.sandbox.SQ_FIELD_FAILURES).sort());
  for (const failure of Object.values(h.sandbox.SQ_FIELD_FAILURES)) {
    if (failure.href) {
      const [page, fragment] = failure.href.split('#');
      assert.ok(source(page).includes('id="' + fragment + '"'), failure.href);
    }
  }

  h.route('field-23');
  h.click({view: 'decisions', openJudgment: 'quarter-plan'});
  assert.match(h.app.innerHTML, /Pick the quarter’s reliability work/);
  assert.doesNotMatch(h.app.innerHTML, /This supports correctness and a real customer pilot/);
  const write = (field, value) => h.events.input({target: {dataset: {judgmentField: field}, value}});
  write('diagnosis', 'Duplicate orders have a measured customer and support cost.');
  write('plan', 'Deliver the correctness fix first and reserve support capacity.');
  write('tradeoff', 'A smaller preview could validate whether projected sales convert.');
  write('verification', 'Check duplicate credits and customer completion across cohorts.');
  h.click({judgment: 'submit'});
  assert.match(h.app.innerHTML, /This supports correctness and a real customer pilot/);
  h.route('');
  assert.match(h.app.innerHTML, /Today’s practice/);
  assert.equal(h.sandbox.SQOps.parse(h.sandbox.SQOps.snapshot()).decisions['quarter-plan'].first.plan,
    'Deliver the correctness fix first and reserve support capacity.');
});

test('service journey maps the full growth plan and records progress through its decision handoff', () => {
  const h = setup();
  h.boot();
  const {chapters, coverage} = h.sandbox.SQ_SERVICE;
  assert.equal(coverage.length, 12);
  assert.equal(new Set(chapters.flatMap(chapter => chapter.weeks)).size, 24);
  h.click({day: '0'}); // a chosen mission takes over Today, even during the company map
  assert.equal((source('guides/lab-playbook.html').match(/<th scope="row">/g) ?? []).length, 20);
  assert.match(h.app.innerHTML, /href="#service-first-page"/);
  h.route('coverage');
  assert.match(h.app.innerHTML, /Growth plan coverage/);
  assert.match(h.app.innerHTML, /Twenty lab briefs/);
  for (const chapter of chapters) {
    h.route('service-' + chapter.id);
    assert.ok(h.app.innerHTML.includes('<h1>' + chapter.title + '</h1>'), chapter.id);
    assert.match(h.app.innerHTML, /data-view="service" class="active" aria-current="page"/);
    assert.match(h.app.innerHTML, /Predict what you’ll see/);
    assert.match(h.app.innerHTML, /Keep the evidence/);
    assert.ok(h.sandbox.SQDecisionDesk.getCase(chapter.decision), chapter.decision);
  }
  const destinations = [
    ...coverage.flatMap(([, , links]) => links.map(([, href]) => href)),
    ...chapters.map(chapter => chapter.href)
  ];
  for (const href of destinations) {
    if (href.startsWith('https://')) continue;
    const [page, hash] = href.split('#');
    if (page) {
      const html = source(page);
      if (hash) assert.ok(html.includes('id="' + hash + '"'), href);
    } else {
      h.route('progress');
      h.route(hash);
      assert.doesNotMatch(h.app.innerHTML, /data-view="progress" class="active"/, href);
    }
  }
  h.route('service-first-page');
  h.click({view: 'decisions', openJudgment: 'payday'});
  assert.match(h.app.innerHTML, /Payday page at 09:02/);
  assert.doesNotMatch(h.app.innerHTML, /What a reviewer looks for/);
  h.click({judgment: 'submit'});
  assert.doesNotMatch(h.app.innerHTML, /What a reviewer looks for/);
  for (const field of ['diagnosis', 'plan', 'tradeoff', 'verification']) {
    h.events.input({target: {dataset: {judgmentField: field}, value: 'Compare version cohorts and verify the durable checkout outcome.'}});
  }
  h.click({judgment: 'submit'});
  assert.match(h.app.innerHTML, /What a reviewer looks for/);
  assert.match(h.app.innerHTML, /href="#service-first-page"/);
  h.route('service');
  assert.match(h.app.innerHTML, /1 of 10 decisions recorded/);
  assert.match(h.app.innerHTML, /Continue · Ship a payment change/);
});

test('rollout simulator gates review on evidence and reasoning and models incompatible rollback', () => {
  const h = setup();
  h.boot();
  h.route('rollout');
  const set = (id, value) => h.events.input({target: {id, value, dataset: {}}});
  const inspect = () => ['0', '1', '2'].forEach(rolloutPane => h.click({rolloutPane}));
  assert.match(h.app.innerHTML, /Rollout simulator/);
  assert.doesNotMatch(h.app.innerHTML, /Operator review/);
  set('rollout-scenario', '2');
  set('rollout-action', 'rollback');
  set('rollout-reason', 'I would compare customer outcomes and check the old schema. <script>');
  h.click({rollout: 'commit'});
  assert.match(h.app.innerHTML, /Inspect all three evidence sources/);
  assert.doesNotMatch(h.app.innerHTML, /Operator review/);
  h.click({rolloutPane: '0'});
  assert.match(h.app.innerHTML, /0\.39%/);
  assert.match(h.app.innerHTML, /4\.00%/);
  inspect();
  h.click({rollout: 'commit'});
  assert.match(h.app.innerHTML, /180 bad outcomes/);
  assert.match(h.app.innerHTML, /6\.0×/);
  assert.match(h.app.innerHTML, /orders it cannot read/);
  assert.match(h.app.innerHTML, /&lt;script&gt;/);
  assert.doesNotMatch(h.app.innerHTML, /<script>/);
  h.click({rollout: 'reset'});
  inspect();
  set('rollout-action', 'flag');
  set('rollout-reason', 'Keep compatible readers, block affected writes, and reconcile paid orders.');
  h.click({rollout: 'commit'});
  assert.match(h.app.innerHTML, /21 bad outcomes/);
  assert.doesNotMatch(h.app.innerHTML, /orders it cannot read/);
});
