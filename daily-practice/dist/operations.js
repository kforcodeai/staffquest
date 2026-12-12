(function(root) {
  'use strict';
  const D=root.SQ_OPS_DATA, desk=root.SQDecisionDesk, KEY='staffquest.ops.v1';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const blank=()=>({version:1,runs:[],fieldwork:{},decisions:{}});
  const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
  function parse(value) {
    const s=typeof value==='string'?JSON.parse(value):value;
    const invalid=()=>{throw Error('Unsupported operations backup. Your existing record was kept.');};
    if(!object(s)||s.version!==1||!Array.isArray(s.runs)||s.runs.length>100||!object(s.fieldwork))invalid();
    const result=blank();
    const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
    for(const r of s.runs) {
      if(!object(r))invalid();
      const c=D.cases.find(c=>c.id===r.caseId);
      if(!c||!date(r.startedAt)||!(r.completedAt===null||date(r.completedAt))||typeof r.note!=='string'||r.note.length>4000||typeof r.hinted!=='boolean'||!Array.isArray(r.opened)||r.opened.some(id=>!c.clues.some(x=>x.id===id))||!Array.isArray(r.answers)||r.answers.length>c.stages.length)invalid();
      const answers=[];
      for(let i=0;i<r.answers.length;i++) {
        const a=r.answers[i];
        if(!object(a)||![a.first,a.latest].every(x=>Number.isInteger(x)&&x>=0&&x<3)||!Number.isSafeInteger(a.attempts)||a.attempts<1||a.attempts>100000||c.stages[i].need.some(id=>!r.opened.includes(id))||(i>0&&answers[i-1].latest!==c.stages[i-1].correct))invalid();
        answers.push({first:a.first,latest:a.latest,attempts:a.attempts});
      }
      if(r.completedAt&&(answers.length!==c.stages.length||answers.some((a,i)=>a.latest!==c.stages[i].correct)||r.note.trim().length<30))invalid();
      result.runs.push({caseId:r.caseId,startedAt:r.startedAt,completedAt:r.completedAt,note:r.note,hinted:r.hinted,opened:[...new Set(r.opened)],answers});
    }
    for(const [key,v] of Object.entries(s.fieldwork)) {
      if(!/^w(?:[1-9]|1[0-9]|2[0-4])$/.test(key)||!object(v)||typeof v.note!=='string'||v.note.length>4000||!['planned','practised','reviewed','transfer'].includes(v.level)||typeof v.reviewer!=='string'||v.reviewer.length>120||!date(v.updatedAt))invalid();
      result.fieldwork[key]={note:v.note,level:v.level,reviewer:v.reviewer,updatedAt:v.updatedAt};
    }
    result.decisions=desk.parse(s.decisions);
    return result;
  }
  let state=blank(), blocked=false, failed=false, storage;
  try {storage=root.localStorage;const raw=storage.getItem(KEY);if(raw)state=parse(raw);} catch {blocked=true;failed=true;}
  let journey='request',stop='edge',active=-1,feedback='',query='';
  function save() {if(blocked)return false;try{storage.setItem(KEY,JSON.stringify(state));failed=false;return true;}catch{failed=true;return false;}}
  function current() {return state.runs[active];}
  const pw=w=>root.SQPath?root.SQPath.week(w):w; // module tag -> the week a learner reaches it on the path
  const link=(url,label)=>'<a class="btn small" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>';
  const title=(eyebrow,h,p)=>'<div class="page-intro"><div><div class="eyebrow muted">'+eyebrow+'</div><h1>'+h+'</h1><p class="muted">'+p+'</p></div></div>';
  function system() {
    const j=D.journeys.find(x=>x.id===journey),n=D.nodes.find(x=>x.id===stop);
    const terms=D.nodes.flatMap(n=>n.terms.map(t=>({term:t[0],definition:t[1],node:n.id}))).filter(t=>(t.term+' '+t.definition).toLowerCase().includes(query.toLowerCase()));
    return title('The platform, connected','Follow the whole journey.','Click a stop. Learn its job, a common failure, and the observation that separates causes.')+
      '<div class="ops-tabs" aria-label="Platform journeys">'+D.journeys.map(x=>'<button class="btn '+(x.id===journey?'primary':'')+'" data-journey="'+x.id+'" aria-pressed="'+(x.id===journey)+'">'+esc(x.title)+'</button>').join('')+'</div><section class="card card-body"><h2>'+esc(j.title)+'</h2><p class="muted">'+esc(j.story)+'</p><div class="ops-path">'+j.nodes.map((id,i)=>'<button class="ops-stop '+(stop===id?'selected':'')+'" data-stop="'+id+'" aria-pressed="'+(stop===id)+'"><span class="small muted">'+['Start here','Next boundary','Follow the dependency','Check the outcome','Continue outward'][i]+'</span><strong>'+esc(D.nodes.find(n=>n.id===id).title)+'</strong></button>').join('')+'</div><p><a href="#map">New to this? Learn the seven journeys step by step in the company map</a> · <a href="guides/platform-map.html#ten-operational-flows">Follow autoscaling, failover, rotation and other operational flows</a></p><p class="small muted">Illustrative paths. Real routing, chart behavior, cloud resources, mesh mode, and alert delivery must be confirmed in your own environment.</p></section>'+
      '<section class="card card-body ops-detail" aria-live="polite"><div class="eyebrow muted">Current system stop</div><h2>'+esc(n.title)+'</h2><p>'+esc(n.mechanism)+'</p><div class="ops-columns"><div class="callout"><strong>A familiar failure</strong><p>'+esc(n.failure)+'</p></div><div class="callout"><strong>Look for evidence</strong><p>'+esc(n.observe)+'</p></div></div><h3>Try it at work</h3><p>'+esc(n.task)+'</p><h3>Say it in an interview</h3><p>'+esc(n.interview)+'</p>'+link(n.source,'Read the official explanation')+'</section>'+
      '<section class="card card-body ops-detail"><h2>The words, in context</h2><label class="field" for="term-search">Find a platform term</label><input id="term-search" value="'+esc(query)+'" placeholder="Try NAT, RSS, Helm, idempotency…"><div id="term-results">'+termResults(terms)+'</div></section>';
  }
  function termResults(terms) {return terms.length?'<dl class="terms">'+terms.map(t=>'<div class="term"><dt><button class="ops-term" data-term="'+t.node+'">'+esc(t.term)+'</button></dt><dd>'+esc(t.definition)+'</dd></div>').join('')+'</dl>':'<p class="muted">No matching term. Try a related mechanism or open the field manual.</p>';}
  function due(now=Date.now()) {return D.cases.filter(c=>{const runs=state.runs.filter(r=>r.caseId===c.id&&r.completedAt);return runs.length&&now-Date.parse(runs[runs.length-1].completedAt)>=7*86400000;});}
  function drills() {
    const r=current(),c=r&&D.cases.find(c=>c.id===r.caseId);
    const banner=failed?'<div class="warning" role="alert">'+(blocked?'Saved operations data could not be read. It has not been overwritten.':'Operations storage is unavailable; changes are in memory.')+' Export both notebooks before closing. For a corrupt saved record, export its raw copy before resetting. <button class="btn small" data-ops="raw">Export raw operations</button><button class="btn small" data-ops="reset">Reset operations storage</button></div>':'';
    if(!c) return title('The incident room','Be the calm in the incident.','Short fictional packets. Inspect evidence, decide, verify, then explain what would change your mind.')+banner+
      '<div class="callout"><strong>Simulation practice, about 15–20 minutes each.</strong><p>These are authored decision exercises. They do not execute commands or prove operational independence. Pair each with a real lab and a mentor-reviewed, unfamiliar fault. No speed ranking.</p></div>'+
      (due().length?'<div class="warning">Due for a different fault variant: '+due().map(x=>esc(x.title)).join(' · ')+'. Ask a peer to change a constraint; repeating a known answer is recall.</div>':'')+
      '<section class="card card-body ops-detail"><h2>Checkout on call</h2><p>Send real requests, diagnose one of two Redis faults, and prove order correctness after recovery.</p><a class="btn small" href="guides/checkout-lab.html">Run the local lab</a></section>' +
      '<section class="card card-body ops-detail"><h2>Did the receipt go out?</h2><p>Interrupt a worker between an external effect and acknowledgment. Reconcile and verify a durable order and receipt.</p><a class="btn small" href="guides/order-worker.html">Run the worker lab</a></section>'+
      '<div class="ops-case-grid">'+D.cases.slice().sort((a,b)=>pw(a.week)-pw(b.week)).map(c=>{const runs=state.runs.filter(r=>r.caseId===c.id),last=runs[runs.length-1];return '<article class="card card-body"><div class="eyebrow muted">'+esc(c.tag)+'</div><h2>'+esc(c.title)+'</h2><p class="small muted">Week '+pw(c.week)+' companion · '+c.minutes+' min</p><p>'+esc(c.brief)+'</p><p class="small">'+(last?(last.completedAt?'Simulation completed · ':'In progress · ')+runs.length+' attempt'+(runs.length===1?'':'s'):'No attempts yet')+'</p><button class="btn primary" data-case="'+c.id+'">'+(last&&!last.completedAt?'Resume packet':'Open packet')+'</button></article>';}).join('')+'</div>';
    const i=r.answers.findIndex((a,i)=>a.latest!==c.stages[i].correct),stageIndex=i>=0?i:r.answers.length;
    const s=c.stages[stageIndex],done=!!r.completedAt;
    return title(esc(c.tag),esc(c.title),'Fictional evidence packet · no live commands · assistance and first decisions are recorded.')+banner+
      '<button class="btn small" data-ops="back">All incident packets</button><p>'+esc(c.brief)+'</p><div class="ops-columns"><section class="card card-body"><h2>Inspect the evidence</h2><p class="small muted">Read the packet before choosing an action. Opened evidence stays visible.</p>'+c.clues.map(x=>'<div class="ops-clue"><button class="btn" data-clue="'+x.id+'" aria-expanded="'+r.opened.includes(x.id)+'">'+(r.opened.includes(x.id)?'Inspected: ':'Inspect: ')+esc(x.label)+'</button>'+(r.opened.includes(x.id)?'<pre>'+esc(x.body)+'</pre>':'')+'</div>').join('')+'</section><section class="card card-body" aria-live="polite">'+
      (s?'<div class="eyebrow muted">Decision '+(stageIndex+1)+' of '+c.stages.length+' · '+esc(s.title)+'</div><h2>'+esc(s.question)+'</h2>'+s.options.map((o,n)=>{const index=(n+stageIndex+1)%3;return '<button class="answer" data-decision="'+index+'">'+esc(s.options[index])+'</button>';}).join('')+'<button class="btn quiet small" data-ops="hint">Get a thinking prompt</button>':
      '<div class="eyebrow muted">'+(done?'Debrief recorded':'Decisions complete')+'</div><h2>Explain the causal chain.</h2><p>Write the deciding evidence, the mitigation, a customer recovery check, and one uncertainty. Keep identifiers and internal details out.</p><label class="field" for="incident-note">Your debrief (at least 30 characters)</label><textarea id="incident-note" maxlength="4000" '+(done?'disabled':'')+'>'+esc(r.note)+'</textarea>'+(!done?'<button class="btn primary" data-ops="complete">Record simulation debrief</button>':'<div class="success">Simulation recorded. '+r.answers.filter((a,i)=>a.first===c.stages[i].correct).length+'/'+c.stages.length+' first decisions supported; '+(r.hinted?'thinking prompts used':'no thinking prompts used')+'. This is conceptual evidence.</div>'))+
      (feedback?'<div class="callout" role="status">'+esc(feedback)+'</div>':'')+'</section></div>'+
      '<section class="card card-body ops-detail"><h2>Decision trail</h2>'+(r.answers.length?'<ol>'+r.answers.map((a,i)=>'<li><strong>'+esc(c.stages[i].title)+':</strong> first choice “'+esc(c.stages[i].options[a.first])+'” · '+a.attempts+' attempt(s)'+(a.latest===c.stages[i].correct?'<p>'+esc(c.stages[i].why)+'</p>':' · revisit the evidence')+'</li>').join('')+'</ol>':'<p class="muted">Your first decision is preserved when you retry.</p>')+
      (done?'<h3>Change the constraint</h3><p>'+esc(c.transfer)+'</p><h3>Interview transfer</h3><p>'+esc(c.interview)+'</p><p class="small muted">Revisit after seven days with a peer-created variant. Completion stays a simulation record.</p>':'')+link(c.source,'Check the underlying mechanism')+'</section>';
  }
  function work() {
    const W=root.SQ_WORK_DATA;
    if(!W)return '<p>Workplace learning plan is unavailable.</p>';
    return title('From learning to everyday work','Learn your tools. Keep the details private.','Six hours per week, with practical operations first and interview practice throughout.')+
      '<div class="callout"><strong>Technology-level tailoring.</strong><p>This plan uses generic tasks for the tools in your environment. It contains no internal code, service names, repository paths, infrastructure identifiers, or real incident details. Use approved read-only access; record only sanitized reasoning here.</p></div>'+
      '<section class="card card-body"><h2>Your six-hour rhythm</h2><div class="ops-rhythm">'+[['45m','Learn + predict'],['90m','Real lab / code'],['60m','Incident + debrief'],['60m','Coding interview'],['45m','Design + explain'],['30m','Retrieve + review'],['30m','Mentor / peer']].map(([m,t])=>'<div><strong>'+m+'</strong><span>'+t+'</span></div>').join('')+'</div><p class="small muted">Gate weeks replace ordinary lab and incident time. First 18 weeks: production engineering. In <a href="guides/cloud-practicum.html">weeks 19–24</a>, follow a service through cloud networking, data guarantees, capacity, and recovery.</p></section>'+
      '<section class="card card-body ops-detail"><h2>Start with a four-week pilot</h2><p>Week 0: trace one request, try a small incident, write a basic test. Close code-reading, git, HTTP, and testing gaps first. Each week use one explanation, one practical exercise, one debrief, and one interview question. The four-week pilot checks that learners can start quickly and diagnose a changed fault with less help.</p><p><strong>Fun comes from useful challenges:</strong> rotate investigator, incident lead, and scribe; award the best disproved hypothesis, clearest explanation, and strongest recovery check. Let learners invent the next fault after they can explain the first.</p></section>'+
      '<section class="card card-body ops-detail"><h2>Practical gates</h2><div class="ops-case-grid">'+W.gates.map(g=>'<article class="callout"><h3>'+esc(g.title)+'</h3><p>'+esc(g.task)+'</p><p class="small"><strong>Pass evidence:</strong> '+esc(g.proof)+'</p></article>').join('')+'</div><p class="small muted">Use the <a href="guides/assessment.html">six-dimension mentor rubric</a>. Pass at 70/100 with at least 3/4 for evidence, mitigation, and verification, at least 2/4 elsewhere, and no critical scope or correctness failure. The reviewer observes the exercise and checks the artifact.</p></section>'+
      '<h2 class="ops-detail">Workplace fieldwork, week by week</h2><p class="muted">Choose the current week. Produce the listed evidence in an authorized lab or development environment. Never paste credentials, customer data, internal hostnames, or source code here.</p><div class="week-list">'+W.weeks.map((w,i)=>[w,i]).sort((a,b)=>pw(a[1]+1)-pw(b[1]+1)).map(([w,i])=>{const r=state.fieldwork['w'+(i+1)]||{note:'',level:'planned',reviewer:''};return '<details class="card ops-week"><summary><span class="pill blue">Week '+pw(i+1)+'</span> '+esc(w.title)+' <span class="small muted">· '+esc(r.level)+'</span></summary><div class="card-body"><p><strong>Tool focus:</strong> '+esc(w.tools)+'</p><ol>'+w.tasks.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol><div class="callout"><strong>Bring back this evidence</strong><p>'+esc(w.proof)+'</p></div><p><strong>Interview:</strong> '+esc(w.interview)+'</p><p><strong>Mentor variant:</strong> '+esc(w.variant)+'</p><div class="form-grid"><div><label class="field" for="level-'+i+'">Evidence stage (self-reported)</label><select id="level-'+i+'" data-work="'+(i+1)+'" data-work-field="level">'+[['planned','Planned'],['practised','Practised with evidence'],['reviewed','Mentor reviewed'],['transfer','Delayed transfer reviewed']].map(([v,l])=>'<option value="'+v+'" '+(r.level===v?'selected':'')+'>'+l+'</option>').join('')+'</select></div><div><label class="field" for="reviewer-'+i+'">Reviewer alias (optional)</label><input id="reviewer-'+i+'" maxlength="120" data-work="'+(i+1)+'" data-work-field="reviewer" value="'+esc(r.reviewer)+'"></div></div><label class="field" for="work-note-'+i+'">Sanitized learning evidence</label><textarea id="work-note-'+i+'" maxlength="4000" data-work="'+(i+1)+'" data-work-field="note" placeholder="Scope, observation, rejected explanation, change, verification, assistance, and next question…">'+esc(r.note)+'</textarea><p class="small muted" data-work-status="'+(i+1)+'">'+(failed?'Not saved; export before closing.':'Saved locally while you type. Backup includes workplace evidence.')+'</p></div></details>';}).join('')+'</div>'+
      '<section class="card card-body ops-detail"><h2>Study the mechanism before the lab</h2><p>Use one focused resource per week. Try a retry, caching, or outbox simulator in sysdojo. Use Fanout for API contracts and later distributed systems. Step through a diagram in Designed to Scale and predict the next state before advancing.</p><div class="backup">'+link('https://fanout.sh/system/overview','Fanout')+link('https://learnsystem.design/playground/','sysdojo playground')+link('https://designed-to-scale.vercel.app/','Designed to Scale')+'</div><p class="small muted">These resources open on their own sites. Keep your prediction and result in the notebook.</p></section>'+
      '<section class="card card-body ops-detail"><h2>Build the interview thread every week</h2><p><a href="guides/interview-prep.html">Open the interview practice guide and official hiring resources</a>.</p><p>Keep four tracks: timed coding and tests; API/debugging explanation; system design tradeoffs with numbers; and a truthful behavioral story about ownership, uncertainty, and collaboration. Every fourth week, replace coding plus mentor review with a 90-minute mock. Use actual target-role requirements when applying; employer names are not a universal interview syllabus.</p><p>AI infrastructure is a later specialization: durable execution, provider deadlines, streaming cancellation, cost/admission limits, tenant isolation, and evaluation/trace design. Staff-level judgment grows through repeated ownership and cross-team decisions beyond this foundation.</p><p>For active applications, use a focused 6–8 week phase that replaces ordinary lessons: three hours coding/review, 90 minutes system-design mocks, one hour debugging/domain practice, and 30 minutes behavioral stories each week. Test readiness with unseen tasks and role-specific feedback.</p></section>';
  }
  function summary() {const completed=state.runs.filter(r=>r.completedAt),reviewed=Object.values(state.fieldwork).filter(v=>['reviewed','transfer'].includes(v.level)).length;return '<section class="card card-body" style="margin-bottom:24px"><h2>Practice and operational evidence</h2><p>'+completed.length+' simulation debrief(s) · '+reviewed+' workplace record(s) marked reviewed · '+due().length+' scenario(s) due for a changed variant.</p><p class="small muted">Simulation decisions, self-reported hands-on attempts, and observed operational competence are separate evidence. Reviewed records require an actual reviewer; the notebook does not certify them.</p><div class="backup"><button class="btn" data-view="drills">Open incident room</button><button class="btn" data-view="workplace">Review workplace evidence</button></div>'+completed.slice().reverse().map(r=>{const c=D.cases.find(c=>c.id===r.caseId);return '<details class="ops-history"><summary>'+esc(c.title)+' · '+esc(r.completedAt.slice(0,10))+'</summary><p class="small muted">Simulation · '+r.answers.filter((a,i)=>a.first===c.stages[i].correct).length+'/'+c.stages.length+' supported first decisions · '+(r.hinted?'thinking prompts used':'no thinking prompts used')+'</p><p class="ops-note">'+esc(r.note)+'</p><p class="small"><strong>Try a changed constraint:</strong> '+esc(c.transfer)+'</p></details>';}).join('')+'</section>';}
  function handle(target,rerender,notify) {
    const d=target.dataset;
    if (d.openJudgment && desk.getCase(d.openJudgment)) desk.open(d.openJudgment);
    if (d.judgmentCase || d.judgment === 'back') {
      desk.open(d.judgmentCase);
      rerender();
      document.getElementById('main')?.focus();
      return true;
    }
    if (d.judgment === 'submit') {
      const submitted = desk.submit(state.decisions);
      if (submitted) save();
      rerender();
      if (submitted) {
        const review = document.getElementById('transfer-review') ?? document.getElementById('judgment-review');
        review?.focus({preventScroll: true});
        review?.scrollIntoView({block: 'start'});
      } else {
        document.querySelector('[data-judgment="submit"]')?.focus();
      }
      return true;
    }
    if(d.journey){journey=d.journey;stop=D.journeys.find(j=>j.id===journey).nodes[0];rerender();return true;}
    if(d.stop||d.term){stop=d.stop||d.term;if(!D.journeys.find(j=>j.id===journey).nodes.includes(stop))journey=D.journeys.find(j=>j.nodes.includes(stop)).id;rerender();return true;}
    if(d.case){let index=-1;for(let i=state.runs.length-1;i>=0;i--)if(state.runs[i].caseId===d.case&&!state.runs[i].completedAt){index=i;break;}
      if(index<0){if(state.runs.length>=100){notify('100 attempt records reached. Export your notebook before resetting operations history.');return true;}index=state.runs.push({caseId:d.case,startedAt:new Date().toISOString(),completedAt:null,note:'',hinted:false,opened:[],answers:[]})-1;}active=index;feedback='';save();rerender();return true;}
    if(d.ops==='back'){active=-1;feedback='';rerender();return true;}
    if(d.ops==='raw'){let raw;try{raw=storage?.getItem(KEY);}catch{}raw=raw||JSON.stringify(state);const a=document.createElement('a'),url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));a.href=url;a.download='staffquest-operations-raw.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);return true;}
    if(d.ops==='reset'){if(root.confirm('Reset incident, workplace, and decision records? Export a backup or raw copy first. Daily mission notes are retained.')){state=blank();blocked=false;active=-1;desk.open();save();rerender();}return true;}
    const r=current();if(!r)return false;
    const c=D.cases.find(c=>c.id===r.caseId);
    if(d.clue){if(!r.opened.includes(d.clue))r.opened.push(d.clue);save();rerender();return true;}
    const wrong=r.answers.findIndex((a,i)=>a.latest!==c.stages[i].correct),i=wrong>=0?wrong:r.answers.length,s=c.stages[i];
    if(d.ops==='hint'&&s){r.hinted=true;feedback=s.hint;save();rerender();return true;}
    if(d.decision!==undefined&&s){if(s.need.some(id=>!r.opened.includes(id))){feedback='Inspect the relevant evidence first: '+s.need.filter(id=>!r.opened.includes(id)).map(id=>c.clues.find(x=>x.id===id).label).join(', ')+'.';rerender();return true;}
      const choice=Number(d.decision),old=r.answers[i];r.answers[i]={first:old?old.first:choice,latest:choice,attempts:old?old.attempts+1:1};feedback=choice===s.correct?s.why:'Revisit the packet. '+s.hint+' Your first decision is preserved.';save();rerender();return true;}
    if(d.ops==='complete'&&!s){if(r.note.trim().length<30){feedback='Write a debrief of at least 30 characters with evidence and a recovery check.';}else{r.completedAt=r.completedAt||new Date().toISOString();feedback='Next: use an unfamiliar real lab and a mentor-created fault variant.';}save();rerender();return true;}
    return false;
  }
  function input(target) {
    if (target.dataset.judgmentField) {
      if (desk.update(state.decisions, target)) save();
      return true;
    }
    if(target.id==='term-search'){query=target.value;const terms=D.nodes.flatMap(n=>n.terms.map(t=>({term:t[0],definition:t[1],node:n.id}))).filter(t=>(t.term+' '+t.definition).toLowerCase().includes(query.toLowerCase()));document.getElementById('term-results').innerHTML=termResults(terms);return true;}
    if(target.id==='incident-note'&&current()&&!current().completedAt){current().note=target.value.slice(0,4000);save();return true;}
    if(target.dataset.work){const key='w'+target.dataset.work;state.fieldwork[key]={note:'',level:'planned',reviewer:'',...state.fieldwork[key],[target.dataset.workField]:target.value,updatedAt:new Date().toISOString()};const saved=save(),label=document.querySelector('[data-work-status="'+target.dataset.work+'"]');if(label)label.textContent=saved?'Saved locally. Evidence stages are self-reported.':'Not saved. Export a backup before closing.';return true;}
    return false;
  }
  root.SQOps={render:view=>view==='system'?system():view==='drills'?drills():view==='decisions'?desk.render(state.decisions):work(),handle,input,summary:()=>summary()+desk.summary(state.decisions),journal:()=>desk.journal(state.decisions),hasDecision:id=>!!state.decisions[id]?.first?.submittedAt,hasRecords:()=>state.runs.length||Object.keys(state.fieldwork).length||Object.keys(state.decisions).length,snapshot:()=>JSON.parse(JSON.stringify(state)),parse,restore:value=>{state=parse(value);blocked=false;active=-1;desk.open();return save();},blank,due,status:()=>({blocked,failed})};
})(globalThis);
