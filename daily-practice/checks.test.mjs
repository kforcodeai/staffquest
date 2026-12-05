import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source = name => fs.readFileSync(new URL('./dist/' + name, import.meta.url), 'utf8');
function setup(saved = null, unavailable = false) {
  const memory = new Map(saved ? [['staffquest.daily.v1', saved]] : []);
  const events = {}, downloads = [];
  const element = () => ({innerHTML:'', textContent:'', value:'', dataset:{}, classList:{add(){},remove(){}}, addEventListener(){}, focus(){}, append(){}, remove(){}, click(){}});
  const app = element(); app.addEventListener = (name,fn) => {events[name]=fn;};
  const nodes = new Map([['app',app],['notice',element()],['main',element()],['import-file',element()]]);
  const storage = {getItem:k => {if(unavailable)throw Error('blocked');return memory.get(k)??null;},setItem:(k,v)=>{if(unavailable)throw Error('blocked');memory.set(k,v);}};
  const sandbox = {console, Date, JSON, Blob, URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}}, setTimeout:()=>1,clearTimeout(){}, localStorage:storage, location:{hash:''},scrollTo(){},confirm:()=>true,addEventListener(){},
    document:{getElementById:id => nodes.get(id)||element(),querySelector:selector=>selector==='[data-save-label]'?element():selector==='.storage-banner'&&app.innerHTML.includes('storage-banner')?element():null,
      createElement:()=>({...element(),click(){downloads.push(this.download);}}),body:{append(){}}}};
  sandbox.window=sandbox; vm.createContext(sandbox);
  for(const name of ['data.js','model.js'])vm.runInContext(source(name),sandbox);
  const click=dataset=>events.click({target:{closest:()=>({dataset})}});
  const input=(field,value,type='text')=>events.input({target:{dataset:{field},value,type,checked:!!value}});
  return {sandbox,M:sandbox.SQModel,D:sandbox.SQ_DATA,app,memory,storage,events,downloads,click,input,boot:()=>vm.runInContext(source('app.js'),sandbox)};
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
  assert.match(h.app.innerHTML,/Build calm under pressure/);
  for(let day=0;day<120;day++){
    h.click({day:String(day)});
    for(const step of ['learn','practice','check','log']){h.click({step});assert.ok(h.app.innerHTML.includes('step-panel'));}
  }
  for(const view of ['roadmap','progress','today']){h.click({view});assert.ok(h.app.innerHTML.includes('id="main"'));}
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
