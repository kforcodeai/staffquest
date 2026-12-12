(function () {
  'use strict';
  const M = window.SQModel, D = window.SQ_DATA, app = document.getElementById('app');
  const icons = {
    today: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4m8-4v4M3 10h18m-13 5 3 3 5-5"/>',
    service: '<circle cx="6" cy="5" r="2"/><circle cx="18" cy="19" r="2"/><path d="M6 7v7a5 5 0 0 0 5 5h5M10 5h8m-3-3 3 3-3 3"/>',
    roadmap: '<path d="M4 5h6v6H4zm10 8h6v6h-6zM10 8h7v5M7 11v6h7"/>',
    progress: '<path d="M4 20V11m8 9V4m8 16v-6M2 20h20"/>',
    system: '<rect x="2" y="8" width="6" height="8" rx="1"/><rect x="16" y="3" width="6" height="7" rx="1"/><rect x="16" y="14" width="6" height="7" rx="1"/><path d="M8 12h4m4-6h-4v12h4"/>',
    drills: '<path d="M2 12h5l2-6 4 12 3-6h6"/>',
    decisions: '<path d="M6 4v16m0-8a6 6 0 0 1 6-6h5m-5-3 3 3-3 3m-6 3a6 6 0 0 0 6 6h5m-5-3 3 3-3 3"/>',
    mindset: '<path d="M9 18h6m-5 3h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/>',
    oncall: '<path d="M7 18v-6a5 5 0 0 1 10 0v6M5 21h14M4 18h16M12 3v2M4.6 6.6l1.4 1.4m13.4-1.4L18 8"/>',
    field: '<path d="M12 5c-3-2-7-2-10-1v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1zm0 0v15"/>',
    workplace: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    book: '<path d="M12 5c-3-2-7-2-10-1v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1zm0 0v15"/>',
    review: '<circle cx="6" cy="6" r="2.2"/><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="18" r="2.2"/><path d="M6 8.2v7.6M18 15.8V10a3 3 0 0 0-3-3h-4m2-2.5L10.5 7 13 9.5"/>',
    signals: '<path d="M3 3v18h18"/><path d="m7 15 4-5 3 3 5-6"/>',
    ready: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16.5 9"/>',
    map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zm0 0v14m6-12v14"/>'
  };
  const icon = name => '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + (icons[name] || icons.book) + '</svg>';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const out = (url, label, cls = 'btn') => '<a class="' + cls + '" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a>';
  let storage;
  try { storage = window.localStorage; } catch { storage = {getItem(){throw new Error();},setItem(){throw new Error();}}; }
  const loaded = M.load(storage);
  let state = M.visit(loaded.state), readBlocked = !!loaded.error, storageFailed = !!loaded.error;
  const fieldGuide = window.SQField;
  const service = window.SQService, rollout = window.SQRollout;
  const views = ['today','map','oncall','review','signals','mindset','drills','decisions','ready','service','roadmap','progress','field','system','workplace'];
  const navGroups = [['Practice', ['today','map','oncall','review','signals','mindset','drills','decisions']], ['Your path', ['ready','service','roadmap','progress']], ['Reference', ['field','system','workplace']]];
  const navLabels = {today:'Today',map:'Company map',oncall:'On-call sim',review:'Review queue',signals:'Read the graph',mindset:'Staff mindset',drills:'Incident room',decisions:'Decision desk',ready:'Job readiness',service:'Service journey',roadmap:'Roadmap',progress:'Progress',field:'Field guide',system:'System map',workplace:'At work'};
  const mind = window.SQMindset, oc = window.SQOncall, rv = window.SQReview, sg = window.SQSignals, rd = window.SQReadiness, sync = window.SQSync, cm = window.SQCompany, P = window.SQPath;
  const validRoute = route => views.includes(route) || route === 'rollout' || cm.isRoute(route) || service.isRoute(route) || fieldGuide.isWeek(route) || mind.isRoute(route) || oc.isRoute(route) || rv.isRoute(route) || sg.isRoute(route) || sync.isRoute(route);
  const isToday = iso => !!iso && new Date(iso).toDateString() === new Date().toDateString();
  const prefs = {
    get(key) { try { return storage.getItem('staffquest.' + key); } catch { return null; } },
    set(key, value) { try { storage.setItem('staffquest.' + key, value); } catch { /* preference only */ } }
  };
  const theme = () => (document.documentElement && document.documentElement.getAttribute('data-theme')) || 'dark';
  let view = validRoute(location.hash.slice(1)) ? location.hash.slice(1) : 'today';
  let step = 'learn', errors = [], toastTimer, pinned = false;
  // Where the learner is on the 28-week path: the company map (weeks 1–4) until stage 1 is complete, then the current mission's module.
  const unitOf = day => Math.floor(day / 5);
  // Learners who finished missions before the company map existed keep their mission on Today; the map is offered instead.
  const returning = () => Object.values(state.entries).some(e => e.completedAt) && !cm.hasRecords();
  const inMap = () => !cm.complete() && !pinned && !returning();
  const pathWeek = () => inMap() ? cm.currentWeek() : P.weekOfUnit(unitOf(state.cursor));
  P.setCurrent(pathWeek);
  const dayLabels = ['Understand', 'Inspect', 'Debug', 'Code & explain', 'Prove & reflect'];
  const dayTimes = [45, 90, 60, 60, 45];
  function notify(message) {
    const el = document.getElementById('notice'); el.textContent = message; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3500);
  }
  const saveLabel = () => storageFailed || window.SQOps.status().failed ? 'Not saved · export a backup' : sync.active() ? sync.label() : 'Saved on this browser';
  const savedWhere = () => sync.account() ? 'saved to your StaffQuest account' : 'personal to this browser';
  function persist() {
    if (readBlocked) return false;
    storageFailed = !M.save(storage, state);
    const label = document.querySelector('[data-save-label]');
    if (label) label.textContent = saveLabel();
    if (storageFailed && !document.querySelector('.storage-banner')) render();
    return !storageFailed;
  }
  function selectDay(day) {
    if (!Number.isInteger(day) || day < 0 || day >= M.TOTAL) return;
    state.cursor = day; pinned = true; view = 'today'; location.hash = 'today'; step = 'learn'; errors = []; persist(); render(); focusMain();
  }

  // Practice momentum: XP, a practice rank, a streak and badges. Computed from records; measures reps, not competence.
  const ranks = [['Intern',0],['Junior engineer',150],['Engineer',500],['Senior engineer',1200],['Staff engineer',2500],['Principal engineer',4000]];
  function momentum(stats) {
    const ops = window.SQOps.snapshot(), ms = mind.stats(), os = oc.stats(), rs = rv.stats(), ss = sg.stats(), cs = cm.stats();
    const runs = ops.runs.filter(r => r.completedAt), decisions = Object.values(ops.decisions || {}).filter(r => r && r.first && r.first.submittedAt);
    const xp = stats.done * 20 + stats.firstCorrect * 5 + runs.length * 40 + decisions.length * 50 + ms.xp + os.xp + rs.xp + ss.xp + cs.xp;
    let r = 0; while (r < ranks.length - 1 && xp >= ranks[r + 1][1]) r++;
    const next = ranks[r + 1], floor = ranks[r][1];
    const days = new Set([...Object.values(state.entries).map(e => e.completedAt), ...runs.map(x => x.completedAt), ...decisions.map(x => x.first.submittedAt)].filter(Boolean).map(d => String(d).slice(0, 10)).concat(ms.days, os.days, rs.days, ss.days, cs.days));
    let streak = 0; const day = new Date(); const key = d => d.toISOString().slice(0, 10);
    if (!days.has(key(day))) day.setUTCDate(day.getUTCDate() - 1);
    while (days.has(key(day))) { streak++; day.setUTCDate(day.getUTCDate() - 1); }
    const badges = [
      ['Map maker', 'Pass Gate 0: map a company you have never seen.', cs.passed],
      ['First field note', 'Finish one daily mission.', stats.done >= 1],
      ['Week one', 'Finish five missions.', stats.done >= 5],
      ['Calm in the room', 'Complete an incident packet.', runs.length >= 1],
      ['Decision maker', 'Submit a decision-desk case.', decisions.length >= 1],
      ['First staff rep', 'Commit a mindset rep.', ms.reps >= 1],
      ['First page', 'Finish an on-call shift.', os.done >= 1],
      ['Clean hands', 'Mitigate a shift with no risky actions.', os.clean],
      ['Under par', 'Mitigate a shift within its par time.', os.fast],
      ['Night watch', 'Finish all ' + os.total + ' on-call shifts.', os.done >= os.total],
      ['First review', 'Submit a pull-request review.', rs.done >= 1],
      ['Ship stopper', 'Catch a blocker in code review.', rs.blockers >= 1],
      ['Full queue', 'Review every PR in the queue.', rs.done >= rs.total],
      ['Signal reader', 'Read six graphs right the first time.', ss.correct >= 6],
      ['Quick eye', 'Read a graph right in under 30 seconds.', ss.fast >= 1],
      ['Ready for Monday', 'Practise every rep for six job responsibilities.', rd.summary().practised >= 6],
      ['Door keeper', 'Finish the reversible-decisions rep.', ms.done('reversibility')],
      ['Simplifier', 'Pick the simple design in “Reduce complexity”.', ms.perfect('reduce-complexity')],
      ['Back of the envelope', 'Nail an estimate rep.', ms.perfect('quantify') || ms.perfect('premature-optimisation')],
      ['Calibrated', 'Five calls where your confidence matched the outcome.', ms.calibrated >= 5],
      ['On a roll', 'Practise three days in a row.', streak >= 3],
      ['Full gym', 'Commit all 18 mindset reps.', ms.skills >= 18],
      ['Judgment', 'Commit all 12 judgment calls.', ms.calls >= 12],
      ['Halfway', 'Finish 60 missions.', stats.done >= 60],
      ['Capstone ready', 'Finish all 120 missions.', stats.done >= 120]
    ];
    return {xp, rank: ranks[r][0], next: next ? next[0] : null, progress: next ? (xp - floor) / (next[1] - floor) : 1, toNext: next ? next[1] - xp : 0, streak, badges};
  }
  function rankNote(stats) {
    const m = momentum(stats);
    return '<div class="sidebar-note"><div class="eyebrow muted">Practice rank</div><strong>' + esc(m.rank) + '</strong><p>' + m.xp + ' XP' + (m.next ? ' · ' + m.toNext + ' to ' + esc(m.next) : '') + '</p><div class="track"><i style="width:' + Math.round(m.progress * 100) + '%"></i></div><span class="small">' + (m.streak ? '🔥 ' + m.streak + '-day streak · ' : '') + stats.done + ' of 120 field missions</span></div>';
  }
  function focusMain() { document.getElementById('main')?.focus({preventScroll:true}); window.scrollTo({top:0,behavior:'instant'}); }
  function header(stats) {
    const stage = P.STAGES[fieldGuide.isWeek(view) ? P.stageOf(P.week(Number(view.slice(6)))) : cm.isRoute(view) ? 0 : P.stageOf(pathWeek())];
    const activeView = fieldGuide.isWeek(view) ? 'field' : cm.isRoute(view) ? 'map' : mind.isRoute(view) ? 'mindset' : oc.isRoute(view) ? 'oncall' : rv.isRoute(view) ? 'review' : sg.isRoute(view) ? 'signals' :
      service.isRoute(view) || view === 'rollout' ? 'service' : view;
    const m = momentum(stats), dark = theme() !== 'light';
    const navButton = key => '<button data-view="' + key + '" class="' + (activeView === key ? 'active' : '') + '"' + (activeView === key ? ' aria-current="page"' : '') + '>' + icon(key) + '<span>' + navLabels[key] + '</span>' + ((key === 'review' && !rv.stats().done) || (key === 'signals' && !sg.stats().done) ? '<span class="new">NEW</span>' : '') + '</button>';
    return '<div class="shell"><aside class="sidebar"><div class="brand"><span class="brand-mark">SQ</span>StaffQuest</div><div class="brand-sub">Production engineering gym</div><nav class="nav" aria-label="Main navigation">' +
      navGroups.map(([label, keys]) => '<div class="nav-group" aria-hidden="true">' + label + '</div>' + keys.map(navButton).join('')).join('') +
      '</nav>' + rankNote(stats) + '</aside><div class="main-wrap"><header class="topbar"><span class="location">' + esc(stage.name) + '</span><span class="topbar-right">' +
      (m.streak ? '<span class="chip fire" title="Practice streak">🔥 ' + m.streak + '-day streak</span>' : '') + '<span class="chip xp" title="Practice XP">⚡ ' + m.xp + ' XP · ' + esc(m.rank) + '</span>' +
      sync.chip() + '<button class="theme-toggle" data-action="theme" aria-label="Switch to ' + (dark ? 'light' : 'dark') + ' theme"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + icons[dark ? 'sun' : 'moon'] + '</svg>' + (dark ? 'Day shift' : 'Night shift') + '</button>' +
      '<span class="status"><span class="save-dot" aria-hidden="true"></span><span data-save-label>' + esc(saveLabel()) + '</span></span></span></header><main id="main" class="content" tabindex="-1">' +
      (storageFailed ? '<div class="warning storage-banner" role="alert">' + esc(loaded.error && readBlocked ? loaded.error : 'Browser storage is unavailable or full. Changes remain in memory. Export a backup before closing this page.') + ' <button class="btn small" data-action="export">Export current notes</button></div>' : '');
  }
  function currentQuestions() { return M.questions(state.cursor, D.units, P.ORDER); }
  function today() {
    if (inMap()) return welcome() + cm.today() + quests();
    const week = Math.floor(state.cursor / 5), weekday = state.cursor % 5, unit = D.units[week], item = M.entry(state,state.cursor);
    const questions = currentQuestions(), checked = questions.every(q => item.answers[q.key]);
    const done = {learn:item.learned,practice:item.practiced,check:checked,log:!!item.completedAt};
    const steps = dailySteps(unit, week, weekday, item);
    return welcome() + todayHead(week, weekday, steps) +
      (!cm.complete() ? '<div class="callout"><strong>New: start from the company map.</strong><p class="small">Four short weeks on how a large company runs on cloud, Kubernetes and IAM, and how the parts connect. Every later week zooms into a box on it.</p><div class="backup"><a class="btn small primary" href="#map">Open the company map</a><a class="btn small" href="#map-4-test">Take Gate 0</a></div></div>' : '') + loop(steps) +
      (item.completedAt ? '<div class="success"><strong>Field note complete.</strong> You can revisit it anytime. <button class="btn small" data-action="next">Choose next mission</button></div>' : '') +
      ((week === 0 && weekday < 2) || (week === 9 && weekday === 1) ? '<div class="callout starter-lab"><strong>Run your first API incident</strong><p>Use your hands-on slot to send real requests, inspect Redis, and prove that a repeated checkout creates one order.</p><a class="btn small" href="guides/checkout-lab.html">Open the lab</a></div>' : '') +
      (week===10 && weekday===1 ? '<div class="callout starter-lab"><strong>Trace a receipt after a worker crash</strong><p>Inspect what persisted and prove safe replay with a real local database.</p><a class="btn small" href="guides/order-worker.html">Open the worker lab</a></div>' : '') +
      '<div class="workspace" id="mission"><section class="card mission-card" aria-label="Daily mission"><header class="mission-head"><div><div class="eyebrow">Daily mission · ' + esc(unit.area) + ' / ' + esc(dayLabels[weekday]) + '</div><h2>' + esc(unit.hook) + '</h2><p class="muted">' + esc(unit.title) + ' · about ' + dayTimes[weekday] + ' min' + (P.GATES[P.weekOfUnit(week)] && weekday===4 ? ' · ' + esc(P.GATES[P.weekOfUnit(week)]) : '') + '</p></div><span class="xp-tag">+20 XP</span></header><div class="steps" role="tablist" aria-label="Mission steps">' +
      ['learn','practice','check','log'].map((key,n) => '<button class="step ' + (step===key?'active ':'') + (done[key]?'done':'') + '" role="tab" aria-selected="' + (step===key) + '" aria-controls="step-panel" id="tab-' + key + '" data-step="' + key + '"><span class="step-num">' + (done[key]?'✓':n+1) + '</span>' + ({learn:'Learn',practice:'Practise',check:'Check',log:'Log'}[key]) + '</button>').join('') +
      '</div><div class="card-body" id="step-panel" role="tabpanel" aria-labelledby="tab-' + step + '">' + panel(unit,item,weekday,questions) + '</div></section>' +
      '<aside class="aside"><section class="card"><div class="card-body"><span class="aside-title">Mission finish line</span><ul class="checklist">' +
      [['learn','Explain the core idea'],['practice','Attempt the task'],['check','Try the short check'],['log','Keep a useful note']].map(([key,label]) => '<li class="' + (done[key]?'yes':'') + '"><span class="tick">' + (done[key]?'✓':'') + '</span>' + label + '</li>').join('') +
      '</ul><p class="small muted aside-note">Reading, simulation and hands-on work are different kinds of practice. Record what you actually did; mistakes are useful.</p></div></section><section class="card"><div class="card-body"><span class="aside-title">Go deeper</span><h3>Know the system behind it.</h3><p class="small muted">Internals, known failure points, tools, and how the platform fits together.</p><p><a class="btn small" href="#'+fieldGuide.weekRoute(week+1)+'">Open this week’s field guide</a></p><p>'+out('guides/platform-map.html','Map the company platform','btn small')+'</p>'+out('guides/index.html','Open the field manual','btn small')+'</div></section><section class="card"><div class="card-body"><span class="aside-title">Interview transfer</span><h3>Explain your reasoning.</h3><p class="small muted">' + esc(unit.decision) + '</p><p class="small muted">Practise one timed coding problem each week. Name your assumptions, compare an alternative, and say what evidence would change your mind.</p><a href="guides/interview-prep.html">Interview practice guide</a></div></section></aside></div>' +
      quests() + '<div class="phase-head"><h2>Your long game</h2><span class="pill">10 chapters</span></div>' + service.teaser();
  }
  // Today's loop: a two-minute warm-up, the daily mission, one staff rep, then a page or a pull request (alternating days).
  function dailySteps(unit, week, weekday, item) {
    const ocRuns = oc.snapshot().runs, rvRuns = rv.snapshot().runs, sgRounds = sg.snapshot().rounds;
    const readToday = sg.rounds.find(r => sgRounds[r.id] && sgRounds[r.id].first && isToday(sgRounds[r.id].first.at));
    // Each rep comes from material the learner has reached on the path, earliest first. A graph read may preview what is next.
    const rounds = P.inOrder(sg.rounds), unread = rounds.filter(r => !sgRounds[r.id]?.first);
    const graph = readToday || unread.find(P.reached) || unread[0] || rounds[state.cursor % rounds.length];
    const rep = mind.daily(week), repDone = !!rep && mind.stats().done(rep.id);
    const shiftToday = oc.shifts.find(s => ocRuns[s.id] && ocRuns[s.id].first && isToday(ocRuns[s.id].first.at));
    const prToday = rv.prs.find(p => rvRuns[p.id] && rvRuns[p.id].first && isToday(rvRuns[p.id].first.at));
    const nxShift = P.inOrder(oc.shifts).find(s => !ocRuns[s.id]?.first && P.reached(s)) || null, nxPr = P.inOrder(rv.prs).find(p => !rvRuns[p.id]?.first && P.reached(p)) || null;
    const replay = !nxShift && !nxPr && !shiftToday && !prToday ? P.inOrder(oc.shifts).filter(s => ocRuns[s.id]?.first && P.reached(s)).pop() : null;
    const steps = [{key: 'warmup', label: 'Warm-up · 2 min', title: graph.title, sub: 'Read the graph · ' + graph.service, href: '#signals-' + graph.id, done: !!readToday, xp: '+10–25 XP', cta: 'Read it', doneCta: 'See the tell'},
      {key: 'mission', label: 'Daily mission · ' + dayTimes[weekday] + ' min', title: unit.hook, sub: unit.area + ' · ' + dayLabels[weekday], action: 'scroll-mission', done: !!item.completedAt, xp: '+20 XP', cta: 'Start the mission', doneCta: 'Review your note'}];
    if (rep) steps.push({key: 'rep', label: 'Today’s staff rep · 8 min', title: rep.title, sub: rep.kind === 'call' ? rep.question : rep.move, href: '#mindset-' + rep.id, done: repDone, xp: '+30–50 XP', cta: 'Make the call', doneCta: 'Review the analysis'});
    const usePr = !shiftToday && (prToday || (nxPr && (state.cursor % 2 === 1 || !nxShift)));
    if (replay) steps.push({key: 'oncall', label: 'Replay · On-call shift · practice', title: replay.page.title, sub: replay.title + ' · your first score is kept; this run is practice', href: '#oncall-' + replay.id, done: false, xp: 'Practice', cta: 'Run it again', doneCta: 'See the debrief'});
    else if (!nxShift && !nxPr && !shiftToday && !prToday) { const s = P.inOrder(oc.shifts).find(x => !ocRuns[x.id]?.first) || oc.shifts[0]; steps.push({key: 'oncall', label: 'Preview · from week ' + P.intro(s), title: s.page.title, sub: s.title + ' · ahead of your path: try it if you are curious', href: '#oncall-' + s.id, done: false, xp: '+40–120 XP', cta: 'Preview the shift', doneCta: 'See the debrief'}); }
    else if (usePr) { const pr = prToday || nxPr; steps.push({key: 'review', label: 'Code review · ~' + pr.minutes + ' min', title: pr.title, sub: pr.repo + ' · ' + pr.level + ' · find what would page someone', href: '#review-' + pr.id, done: !!prToday, xp: '+30–80 XP', cta: 'Review the PR', doneCta: 'See the staff review'}); }
    else { const s = shiftToday || nxShift || oc.shifts[0]; steps.push({key: 'oncall', label: 'On-call shift · ~15 min · ' + oc.stats().done + '/' + oc.stats().total, title: nxShift || shiftToday ? s.page.title : 'All shifts done. Replay one and beat your first score.', sub: s.title + ' · ' + s.sev, href: '#oncall-' + s.id, done: !!shiftToday, xp: '+40–120 XP', cta: oc.isStarted(s.id) && !shiftToday ? 'Back to your shift' : 'Take the page', doneCta: 'See the debrief'}); }
    return steps;
  }
  function todayHead(week, weekday, steps) {
    const stats = M.stats(state, D.units), m = momentum(stats), n = steps.filter(x => x.done).length, ready = rd.summary();
    return '<section class="today-head"><div><div class="eyebrow muted">Week ' + P.weekOfUnit(week) + ' · Day ' + (weekday+1) + ' · ' + esc(P.STAGES[P.stageOf(P.weekOfUnit(week))].name) + (P.ELECTIVE.has(week) ? ' · elective' : '') + '</div><h1>Today’s practice</h1><p class="muted">Four short reps, about 75 minutes: read a graph, learn one mechanism, make one staff call, then take a page or review a pull request. Each one leaves evidence you can talk about.</p></div>' +
      '<div class="card today-meter"><div class="oc-ring sm" style="--p:' + Math.round(n / steps.length * 100) + '"><strong>' + n + '/' + steps.length + '</strong><span>today</span></div><div class="today-meter-text"><strong>' + (m.streak ? '🔥 ' + m.streak + '-day streak' : n ? 'Streak started' : 'Start your streak today') + '</strong><span class="small muted">' + esc(m.rank) + ' · ' + m.xp + ' XP' + (m.next ? ' · ' + m.toNext + ' to ' + esc(m.next) : '') + '</span><div class="track"><i style="width:' + Math.round(m.progress * 100) + '%"></i></div><a class="small" href="#ready">Job readiness: ' + ready.practised + ' of ' + ready.total + ' practised →</a></div></div></section>';
  }
  function welcome() {
    if (prefs.get('welcome') === 'dismissed') return '';
    return '<section class="welcome" aria-label="How StaffQuest works"><button class="dismiss" data-action="dismiss-welcome" aria-label="Hide this introduction">×</button><div class="eyebrow">Welcome to StaffQuest</div><h2>Become the engineer people call when production breaks.</h2><p>Start with the big picture: how a large company runs on cloud, Kubernetes and IAM, and how the parts connect. Then zoom into each part, break it in practice, and learn to fix it. Every step builds on the one before, and leaves evidence you can talk about.</p>' +
      '<ol class="welcome-steps">' + P.STAGES.map((st, i) => '<li><strong>Weeks ' + st.from + '–' + st.to + ' · ' + esc(st.name) + '</strong>' + esc(st.question) + '</li>').join('') + '</ol>' +
      '<div class="backup">' + (inMap() ? '<a class="btn primary" href="#map-' + cm.currentWeek() + '">Start week ' + cm.currentWeek() + ' · the company map</a><a class="btn" href="#map-4-test">Know cloud and Kubernetes already? Take Gate 0</a>' :
        '<a class="btn primary" href="#map">Open the company map</a><a class="btn" href="#roadmap">See the whole path</a>') + '</div></section>';
  }
  function loop(steps) {
    const next = steps.findIndex(x => !x.done);
    return '<ol class="loop" aria-label="Today’s loop">' + steps.map((x, i) => {
      const cls = 'loop-step ' + (x.done ? 'done' : i === next ? 'next' : 'todo') + ' k-' + x.key;
      const inner = '<span class="loop-top"><span class="loop-n">' + (x.done ? '✓' : i + 1) + '</span><span class="eyebrow muted">' + esc(x.label) + '</span></span><strong>' + esc(x.title) + '</strong><span class="small muted loop-sub">' + esc(x.sub) + '</span><span class="loop-foot"><span class="go">' + esc(x.done ? x.doneCta : x.cta) + ' →</span><span class="xp">' + esc(x.xp) + '</span></span>' + (i === next ? '<span class="up-next">Up next</span>' : '');
      return '<li class="' + cls + '">' + (x.action ? '<button class="card loop-card" data-action="' + x.action + '">' + inner + '</button>' : '<a class="card loop-card" href="' + esc(x.href) + '">' + inner + '</a>') + '</li>';
    }).join('') + '</ol>';
  }
  function quests() {
    const rs = rv.stats(), ss = sg.stats(), os = oc.stats(), ready = rd.summary();
    const q = [['review', 'Review queue', 'Find the incident hiding in a pull request.', rs.done + '/' + rs.total + ' reviewed', '#review'], ['signals', 'Read the graph', 'Two-minute dashboard reads.', ss.done + '/' + ss.total + ' read', '#signals'], ['oncall', 'On-call sim', 'Take the pager in a real-command terminal.', os.done + '/' + os.total + ' shifts', '#oncall'], ['decisions', 'Decision desk', 'Open-ended cases with expert reviews.', 'Judgment', '#decisions'], ['ready', 'Job readiness', 'What you could own on Monday.', ready.practised + '/' + ready.total + ' practised', '#ready']];
    return '<div class="phase-head"><h2>More ways to practise</h2><span class="pill">Pick a side quest</span></div><div class="quests">' + q.map(([k, t, d, meta, href]) => '<a class="card quest" href="' + href + '"><span class="quest-icon">' + icon(k) + '</span><strong>' + esc(t) + '</strong><span class="small muted">' + esc(d) + '</span><span class="quest-meta">' + esc(meta) + '</span></a>').join('') + '</div>';
  }
  function panel(unit,item,weekday,questions) {
    if (step==='learn') return '<div class="lesson"><span class="eyebrow muted">The mechanism</span><h2 style="margin-top:8px">' + esc(unit.title) + '</h2>' + unit.lesson.map(p=>'<p>'+esc(p)+'</p>').join('') +
      lessonDiagram() + '<dl class="terms">' + unit.terms.map(([term,definition])=>'<div class="term"><dt>'+esc(term)+'</dt><dd>'+esc(definition)+'</dd></div>').join('') + '</dl>' +
      '<label class="field" for="prediction">Predict before you investigate</label><p class="small muted">What do you expect to observe, and what would prove you wrong?</p><textarea id="prediction" data-field="prediction" maxlength="16000" placeholder="My first hypothesis is… The observation that would distinguish it is…">' + esc(item.prediction) + '</textarea><div class="actions">' + out(unit.source,unit.sourceLabel,'btn small') + '<button class="btn primary" data-action="learned">Lesson reviewed</button></div></div>';
    if (step==='practice') {
      const title = ['Build the mental model','Inspect a real system','Investigate the incident','Code and explain','Demonstrate and reflect'][weekday];
      const task = ['Sketch the system behind this symptom: ' + unit.hook + ' Place today’s terms on the request/change/signal path. Predict one observation that would distinguish two possible causes. Read the linked explanation and revise your model.',unit.practice,unit.incident,'Use this slot for one timed coding problem in your usual language. Clarify inputs, implement it, test edge cases, explain complexity, and review your mistakes. Connect the same reasoning habits to this week’s system topic.',unit.proof+' Discuss this decision during your design and teach-back slot: '+unit.decision][weekday];
      return '<span class="eyebrow muted">' + esc(dayLabels[weekday]) + '</span><h2 style="margin-top:8px">' + esc(title) + '</h2><p>' + esc(task) + '</p>' +
        '<div class="callout"><strong>Keep one piece of evidence.</strong><p class="small">A command and its output, a trace, a failing/passing check, a small decision, or a clear explanation of what remains uncertain.</p></div>' +
        out(weekday===0 || weekday===3 ? unit.source : unit.labUrl,weekday===0 || weekday===3 ? unit.sourceLabel : unit.labLabel,'btn primary') +
        '<p class="small muted" style="margin-top:12px">Practice opens on the provider’s site. Catalog links tell you what to select; access may require an account or subscription. Record the exact exercise below. If no live lab is available, label your work as reading, simulation, or discussion.</p>' +
        (weekday===2 ? '<details><summary>Use this incident routine</summary><ol><li>State customer impact and scope.</li><li>Map the relevant request path.</li><li>Pick a test that separates plausible causes.</li><li>Apply a justified mitigation.</li><li>Check real behavior and data correctness.</li><li>Explain uncertainty and the follow-up.</li></ol></details>' : '') +
        (weekday===3 ? '<div class="callout"><strong>Keep your coding thread.</strong><p class="small">Reserve this 60-minute slot, including tests and review, for one problem in your usual language: '+esc(codingTopic(P.weekOfUnit(unitOf(state.cursor)) - P.MAP_WEEKS - 1))+'. Explain edge cases, test it, and revisit mistakes later.</p>'+out('https://www.techinterviewhandbook.org/grind75','Open coding practice','btn small')+'</div>' : '') +
        '<div class="actions"><button class="btn quiet" data-step="learn">Review lesson</button><button class="btn primary" data-action="practiced">I attempted the task</button></div>';
    }
    if (step==='check') return '<span class="eyebrow muted">A short retrieval check</span><h2 style="margin-top:8px">Can you explain why?</h2><p class="muted">Try before revealing the explanation. Repeated concepts build recall; this is practice, not a certification. First answers stay in your record.</p>' +
      questions.map((q,n) => {
        const answer=item.answers[q.key], offset=(state.cursor+n)%3, order=[0,1,2].map(i=>(i+offset)%3);
        return '<fieldset class="question"><legend>' + (n+1) + '. ' + esc(q.ask) + '</legend>' + (q.review?'<p class="review-label">Revisit · '+esc(q.topic)+'</p>':'') +
          order.map((index,display)=>'<button class="answer '+(answer&&answer.latest===index?'selected':'')+'" data-answer="'+index+'" data-question="'+q.key+'" aria-pressed="'+!!(answer&&answer.latest===index)+'"><span class="letter">'+String.fromCharCode(65+display)+'</span><span>'+esc(q.options[index])+'</span></button>').join('') +
          (answer ? '<p class="feedback '+(answer.latest===q.answer?'':'wrong')+'"><strong>'+(answer.latest===q.answer?'That’s the useful distinction.':'Revisit the mechanism.')+'</strong> '+esc(q.why)+'</p>'+(answer.first!==q.answer?'<p class="small muted">First attempt: a learning gap. You can retry without rewriting that history.</p>':''):'') + '</fieldset>';
      }).join('') + '<div class="actions"><button class="btn quiet" data-step="practice">Back to practice</button><button class="btn primary" data-step="log">Keep a field note</button></div>';
    return '<span class="eyebrow muted">Your field notebook</span><h2 style="margin-top:8px">What changed in your understanding?</h2><p class="muted">Manually record work from any resource. A short specific note beats a long summary.</p>' +
      (errors.length?'<div class="warning" role="alert"><strong>Before finishing:</strong><ul>'+errors.map(e=>'<li>'+esc(e)+'</li>').join('')+'</ul></div>':'') +
      '<label class="field" for="notes">Learning note</label><textarea id="notes" data-field="notes" maxlength="16000" placeholder="I expected… I observed… I changed/tested… The evidence was… I still need to understand…">' + esc(item.notes) + '</textarea>' +
      '<label class="field" for="resource">Exercise, resource, or evidence link</label><input id="resource" type="text" data-field="resource" maxlength="16000" value="'+esc(item.resource)+'" placeholder="Scenario name, URL, command output location, PR, or trace ID"><div class="form-grid">' +
      '<div><label class="field" for="mode">What did you actually do?</label><select id="mode" data-field="mode">'+options(M.MODES,item.mode,{'hands-on':'Hands-on system work',simulation:'Simulation',reading:'Reading / interpretation',discussion:'Design / discussion'})+'</select></div>' +
      '<div><label class="field" for="assistance">What help did you use?</label><select id="assistance" data-field="assistance">'+options(M.HELP,item.assistance,{documentation:'Documentation',solo:'No help',ai:'AI assistance',mentor:'Peer / mentor / solution hints'})+'</select></div>' +
      '<div><label class="field" for="minutes">Actual minutes</label><input id="minutes" type="number" min="0" max="1440" step="1" data-field="minutes" value="'+item.minutes+'"></div></div>' +
      '<label class="checkbox"><input type="checkbox" data-field="learned" '+(item.learned?'checked':'')+'> I reviewed the lesson and tried to explain it.</label><label class="checkbox"><input type="checkbox" data-field="practiced" '+(item.practiced?'checked':'')+'> I attempted the task in the practice mode recorded above.</label>' +
      '<p class="small muted">You do not need perfect quiz answers to finish. Record mistakes and return to them. Saved progress is '+savedWhere()+'; export a backup for another device.</p><div class="actions"><button class="btn" data-action="save">Save draft</button><button class="btn primary" data-action="finish">'+(item.completedAt?'Update completed note':'Finish this mission')+'</button></div>';
  }
  function lessonDiagram() {
    const lesson = (window.SQ_FIELD || [])[Math.floor(state.cursor / 5)];
    if (!lesson || !window.SQDiagram) return '';
    return '<div class="lesson-diagram"><span class="eyebrow muted">The system behind the symptom</span>' + window.SQDiagram.flow(lesson.path, {title: 'System path: ' + lesson.path.join(' to '), caption: 'Where would you look first, and which observation would tell two of these stops apart?'}) + '</div>';
  }
  function options(values,selected,labels) { return values.map(v=>'<option value="'+v+'" '+(v===selected?'selected':'')+'>'+esc(labels[v])+'</option>').join(''); }
  function codingTopic(week) { return ['arrays and hash maps','strings and two pointers','sliding windows','binary search','stacks and queues','mixed fundamentals','linked structures','trees and recursion','BFS and DFS','heaps','graph traversal','mixed review','backtracking','dynamic programming basics if relevant','your most frequent bug pattern','an unfamiliar component','a timed mixed problem','a clean implementation with tests','role-specific weak spots','an unseen problem','explaining complexity','a practical debugging task','a mock with a peer','your remaining role-specific gap'][week]; }
  function roadmap(stats) {
    const missionRow = pw => {
      const week = P.unitAt(pw), unit = D.units[week], complete = Array.from({length:5},(_,d)=>M.entry(state,week*5+d).completedAt).filter(Boolean).length;
      return '<article class="card week-row"><div class="week-number">'+String(pw).padStart(2,'0')+'</div><div><h3>'+esc(unit.title)+'</h3><p>'+esc(unit.area)+' · '+complete+'/5 complete'+(P.GATES[pw]?' · '+esc(P.GATES[pw]):'')+(P.ELECTIVE.has(week)?' · elective':'')+'</p><a class="small" href="#'+fieldGuide.weekRoute(week+1)+'">Field guide</a></div><div class="days" aria-label="Week '+pw+' missions">'+Array.from({length:5},(_,d)=>{
        const day=week*5+d, completed=!!M.entry(state,day).completedAt;
        return '<button class="day-button '+(day===state.cursor?'current ':'')+(completed?'complete':'')+'" data-day="'+day+'" aria-label="Week '+pw+', day '+(d+1)+': '+dayLabels[d]+(completed?', completed':'')+'" title="'+dayLabels[d]+'">'+(completed?'✓':d+1)+'</button>';
      }).join('')+'</div></article>';
    };
    return '<div class="page-intro"><div><div class="eyebrow muted">'+P.TOTAL_WEEKS+' weeks · 4 stages · 20 map steps and 120 field missions</div><h1>Your route to reliable.</h1><p class="muted">See the whole company first. Then zoom into the platform, build reliable systems on it, and finally operate and decide. Move at the pace the evidence supports.</p></div><button class="btn primary" data-view="today">Resume practice</button></div><div class="card card-body"><strong>'+cm.stats().done+' of 20 map steps · '+stats.done+' of 120 missions</strong><div class="track" style="margin:12px 0"><i style="width:'+((cm.stats().done+stats.done)/140*100)+'%"></i></div><p class="small muted" style="margin:0">About five hours a week, plus an hour for weekly review with a mentor or peer. Weekends are for a light revisit or rest. Missed a day? Simply continue. Each stage ends with an unseen practical gate.</p><p style="margin-bottom:0"><a href="guides/cloud-practicum.html">Cloud and distributed systems practicum</a></p></div>' +
      P.STAGES.map((st,i)=>'<section><div class="phase-head"><h2>Stage '+(i+1)+' · '+esc(st.name)+'</h2><span class="pill">Weeks '+st.from+'–'+st.to+'</span></div><p class="muted">'+esc(st.question)+'</p><div class="week-list">'+(i===0?cm.weekRows():Array.from({length:st.to-st.from+1},(_,k)=>missionRow(st.from+k)).join(''))+'</div></section>').join('') +
      '<p class="footer">After the foundation: deepen one specialty through supervised work. AI infrastructure is an elective built on these same production fundamentals. No cloud deployment is required to use this notebook.</p>';
  }
  function progress(stats) {
    const records=Object.entries(state.entries).filter(([,e])=>e.notes.trim() || e.completedAt).sort((a,b)=>String(b[1].updatedAt||'').localeCompare(String(a[1].updatedAt||'')));
    return '<div class="page-intro"><div><div class="eyebrow muted">Your evidence, over time</div><h1>Small reps. Better judgment.</h1><p class="muted">A record of what you tried, what you learned, and what still needs work.</p></div><button class="btn primary" data-view="today">Continue learning</button></div><div class="stats">'+
      [[stats.done,'Missions complete'],[(stats.minutes/60).toFixed(1)+'h','Time you recorded'],[stats.handsOn,'Hands-on attempts'],[stats.questions?Math.round(stats.firstCorrect/stats.questions*100)+'%':'—','First-answer recall']].map(([n,label])=>'<div class="card stat"><strong>'+n+'</strong><span>'+label+'</span></div>').join('')+'</div>' +
      '<section class="card card-body" style="margin-bottom:24px"><h2>Keep your notebook yours.</h2><p class="muted">Daily notes, staff mindset reps, on-call shifts, code reviews, graph reads, incident debriefs, decision practice, and workplace evidence '+(sync.account()?'are saved to your StaffQuest account on this server and are included in your backup. Sign in on any browser that opens this server to carry on.':'stay in this browser and are included in your backup. Clearing browser data removes them. Export regularly; import a backup to move to another browser or device.')+'</p><div class="backup"><button class="btn primary" data-action="export">Export backup</button><button class="btn" data-action="import">Import backup</button><button class="btn" data-action="journal">Download learning journal</button><input class="hidden" id="import-file" type="file" accept=".json,application/json"></div><p class="small muted" style="margin:14px 0 0">Recall uses the first answer in each mission; retries keep their history. Repeated concepts are practice, not an unseen exam. Notes and hands-on work are self-reported.</p></section>' +
      momentumCard(stats) + '<a class="card ready-link" href="#ready"><span class="quest-icon">' + icon('ready') + '</span><span><strong>Job readiness · ' + rd.summary().practised + ' of ' + rd.summary().total + ' responsibilities practised</strong><span class="small muted">See what you could own on a real team, and how to prove it.</span></span><span class="go">Open →</span></a>' + cm.summary() + oc.summary() + rv.summary() + sg.summary() + mind.summary() + window.SQOps.summary()+'<h2>Your field notes</h2>' + (records.length ? records.map(([key,item])=>{
        const day=Number(key.slice(1)),unit=D.units[Math.floor(day/5)];
        return '<article class="card journal"><div class="journal-meta"><span>Week '+P.weekOfUnit(Math.floor(day/5))+' · Day '+(day%5+1)+'</span><span>·</span><span>'+esc(dayLabels[day%5])+'</span><span>·</span><span>'+esc(item.mode)+'</span>'+(item.completedAt?'<span class="pill green">Complete</span>':'<span class="pill">Draft</span>')+'</div><h3>'+esc(unit.title)+'</h3><p>'+esc(item.notes || 'No learning note yet.')+'</p>'+(item.prediction?'<p class="small muted"><strong>Prediction:</strong> '+esc(item.prediction)+'</p>':'')+(item.resource?'<p class="small muted"><strong>Evidence / resource:</strong> '+esc(item.resource)+'</p>':'')+'<div class="actions"><span class="small muted">'+item.minutes+' min · '+esc(item.assistance)+'</span><button class="btn small" data-day="'+day+'">Revisit mission</button></div></article>';
      }).join(''):'<div class="card empty"><h3>Your first field note starts today.</h3><p class="muted">Try a mission, keep one useful observation, and it will appear here.</p><button class="btn primary" data-view="today">Open today’s mission</button></div>');
  }
  function momentumCard(stats) {
    const m = momentum(stats);
    return '<section class="card card-body momentum" style="margin-bottom:24px"><div class="momentum-head"><div><span class="eyebrow muted">Practice rank</span><h2>' + esc(m.rank) + ' · ' + m.xp + ' XP</h2><p class="small muted">' + (m.next ? m.toNext + ' XP to ' + esc(m.next) + '. ' : '') + 'Missions 20 · first-try recall 5 · incident packet 40 · decision 50 · mindset rep 30–50 · on-call shift 40–120 · PR review 30–80 · graph read 10–25. Ranks count practice reps. They are not a job level, and they don’t replace reviewed work.</p></div><span class="pill">' + (m.streak ? '🔥 ' + m.streak + '-day streak' : 'Start a streak today') + '</span></div><div class="track"><i style="width:' + Math.round(m.progress * 100) + '%"></i></div><ul class="badges">' + m.badges.map(([name, how, got]) => '<li class="' + (got ? 'got' : '') + '" title="' + esc(how) + '"><span aria-hidden="true">' + (got ? '★' : '☆') + '</span><strong>' + esc(name) + '</strong><span class="small muted">' + esc(how) + '</span></li>').join('') + '</ul></section>';
  }
  function renderView(stats) {
    if (sync.isRoute(view)) return sync.render();
    if (service.isRoute(view)) return service.render(view);
    if (view === 'rollout') return rollout.render();
    if (mind.isRoute(view)) return mind.render(view);
    if (oc.isRoute(view)) return oc.render(view);
    if (rv.isRoute(view)) return rv.render(view);
    if (sg.isRoute(view)) return sg.render(view);
    if (view === 'ready') return rd.render();
    if (cm.isRoute(view)) return cm.render(view);
    if (view === 'field' || fieldGuide.isWeek(view)) return fieldGuide.render(view);
    if (view === 'roadmap') return roadmap(stats);
    if (view === 'progress') return progress(stats);
    if (['system','drills','decisions','workplace'].includes(view)) return window.SQOps.render(view);
    return today();
  }
  function render() {
    if (sync.locked()) { app.innerHTML=sync.render(); return; } // signed out: only the sign-in page
    const stats=M.stats(state,D.units);
    app.innerHTML=header(stats)+renderView(stats)+
      '<footer class="footer privacy">Made for useful practice, not busywork. External providers set their own access and pricing. Concepts and linked resource pages reviewed December 2026. Nothing here provisions infrastructure or sends your learning notes to an AI.</footer></main></div></div>';
    oc.after();
  }
  function download(name,text,type) {
    const url=URL.createObjectURL(new Blob([text],{type})), a=document.createElement('a');
    a.href=url; a.download=name; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function exportBackup() { download('staffquest-notebook-'+M.localDate()+'.json',JSON.stringify({format:'staffquest-team',version:2,notebook:state,operations:window.SQOps.snapshot(),mindset:mind.snapshot(),oncall:oc.snapshot(),review:rv.snapshot(),signals:sg.snapshot(),company:cm.snapshot()},null,2),'application/json'); }
  app.addEventListener('click',event=>{
    const target=event.target.closest('button'); if (!target) return;
    if (view === 'rollout' && rollout.handle(target,render)) return;
    if (sync.handle(target,render,notify)) return;
    if (cm.handle(target,render,notify)) return;
    if (oc.handle(target,render,notify)) return;
    if (rv.handle(target,render,notify)) return;
    if (sg.handle(target,render,notify)) return;
    if (mind.handle(target,render,notify)) return;
    if (window.SQOps.handle(target,render,notify)) return;
    if (target.dataset.view) { view=target.dataset.view; location.hash=view; errors=[]; render(); focusMain(); return; }
    if (target.dataset.day!==undefined) { selectDay(Number(target.dataset.day)); return; }
    if (target.dataset.step) { step=target.dataset.step; errors=[]; render(); return; }
    if (target.dataset.answer!==undefined) { state=M.answer(state,state.cursor,target.dataset.question,Number(target.dataset.answer)); persist(); render(); return; }
    const action=target.dataset.action;
    if (action==='learned'||action==='practiced') { state=M.update(state,state.cursor,{[action==='learned'?'learned':'practiced']:true}); persist(); step=action==='learned'?'practice':'check'; render(); }
    if (action==='save') { notify(persist()?'Draft saved on this browser.':'Not saved. Export a backup before closing.'); }
    if (action==='finish') {
      const result=M.finish(state,state.cursor,currentQuestions()); errors=result.errors; state=result.state;
      if (!errors.length) { const saved=persist(); notify(saved?'Field note complete. Good evidence beats a perfect score.':'Complete in memory. Export a backup before closing.'); }
      render();
    }
    if (action==='next') selectDay(M.nextDay(state, state.cursor, P.dayOrder));
    if (action==='theme') { if (window.SQTheme) window.SQTheme.toggle(); render(); }
    if (action==='dismiss-welcome') { prefs.set('welcome','dismissed'); render(); }
    if (action==='scroll-mission') { step=step||'learn'; const el=document.getElementById('mission'); if (el&&el.scrollIntoView) el.scrollIntoView({behavior:'smooth',block:'start'}); }
    if (action==='export') exportBackup();
    if (action==='import') document.getElementById('import-file').click();
    if (action==='journal') {
      const lines=['# StaffQuest learning journal','Exported '+M.localDate(),''];
      Object.entries(state.entries).sort((a,b)=>Number(a[0].slice(1))-Number(b[0].slice(1))).forEach(([key,item])=>{
        if (!item.notes.trim()&&!item.completedAt) return;
        const day=Number(key.slice(1)); lines.push('## Week '+P.weekOfUnit(Math.floor(day/5))+', day '+(day%5+1)+' — '+D.units[Math.floor(day/5)].title,'',item.completedAt?'Completed':'Draft','Mode: '+item.mode+'; assistance: '+item.assistance+'; minutes: '+item.minutes,'','Prediction: '+item.prediction,'',item.notes,'','Evidence / resource: '+item.resource,'');
      });
      lines.push(...cm.journal(), ...oc.journal(), ...rv.journal(), ...sg.journal(), ...window.SQOps.journal(), ...mind.journal());
      download('staffquest-journal-'+M.localDate()+'.md',lines.join('\n'),'text/markdown');
    }
  });
  function updateField(event) {
    if (view === 'rollout' && rollout.input(event.target,render)) return;
    if (fieldGuide.input(event.target)) return;
    if (cm.input(event.target)) return;
    if (oc.input(event.target)) return;
    if (rv.input(event.target)) return;
    if (mind.input(event.target)) return;
    if(window.SQOps.input(event.target)) {
      const label = document.querySelector('[data-save-label]');
      if (label) label.textContent = saveLabel();
      return;
    }
    const field=event.target.dataset.field; if (!field) return;
    let value=event.target.type==='checkbox'?event.target.checked:event.target.value;
    if (field==='minutes') value=Math.max(0,Math.min(1440,Math.floor(Number(value)||0)));
    state=M.update(state,state.cursor,{[field]:value}); persist();
  }
  app.addEventListener('input',updateField);
  app.addEventListener('change',async event=>{
    if (view === 'rollout' && rollout.input(event.target,render)) return;
    if (event.target.dataset.field || event.target.dataset.work || event.target.dataset.judgmentField || event.target.dataset.mindField || event.target.dataset.ocField || event.target.dataset.rvField || event.target.dataset.cmField) { updateField(event); return; }
    if (event.target.id!=='import-file'||!event.target.files[0]) return;
    const file=event.target.files[0];
    try {
      if (file.size>10000000) throw new Error('Backup is too large (maximum 10 MB).');
      const raw=JSON.parse(await file.text());
      const combined=raw?.format==='staffquest-team';
      if(combined&&raw.version!==2) throw new Error('Unsupported team backup version.');
      const restored=M.parse(combined?raw.notebook:raw);
      const operations=combined?window.SQOps.parse(raw.operations):null;
      const mindset=combined&&raw.mindset!==undefined?mind.parse(raw.mindset):null;
      const oncall=combined&&raw.oncall!==undefined?oc.parse(raw.oncall):null;
      const review=combined&&raw.review!==undefined?rv.parse(raw.review):null;
      const signals=combined&&raw.signals!==undefined?sg.parse(raw.signals):null;
      const company=combined&&raw.company!==undefined?cm.parse(raw.company):null;
      if ((Object.keys(state.entries).length||window.SQOps.hasRecords()||mind.hasRecords()||oc.hasRecords()||rv.hasRecords()||sg.hasRecords()||cm.hasRecords())&&!window.confirm('Replace this browser notebook with the selected backup? Export your current notebook first if you want to keep both.')) { event.target.value=''; return; }
      const opsSaved=(operations?window.SQOps.restore(operations):true)&&(mindset?mind.restore(mindset):true)&&(oncall?oc.restore(oncall):true)&&(review?rv.restore(review):true)&&(signals?sg.restore(signals):true)&&(company?cm.restore(company):true);
      state=M.visit(restored); readBlocked=false; view='progress'; errors=[]; const saved=persist(); render(); notify(saved&&opsSaved?'Notebook restored.':'Restored in memory. Storage is unavailable; keep your backup.');
    } catch(error) { notify(error.message||'Could not import this backup. Your notebook was not changed.'); event.target.value=''; }
  });
  app.addEventListener('keydown',event=>{
    if (oc.key(event,render)) return;
    if (!event.target.matches('[role="tab"]')||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    event.preventDefault(); const list=['learn','practice','check','log'], current=list.indexOf(step);
    step=event.key==='Home'?list[0]:event.key==='End'?list[3]:list[(current+(event.key==='ArrowRight'?1:3))%4]; render(); document.getElementById('tab-'+step).focus();
  });
  window.addEventListener('hashchange',()=>{ const hash=location.hash.slice(1)||'today'; if (validRoute(hash)&&hash!==view) {view=hash;render();focusMain();} });
  window.addEventListener('storage',event=>{
    if (event.key!=='staffquest.daily.v1') return;
    if (event.newValue===null) {readBlocked=true;storageFailed=true;render();notify('Notebook storage was cleared elsewhere. Export this tab before replacing it.');return;}
    try {state=M.parse(event.newValue);render();notify('Notebook updated from another tab.');} catch {notify('Another tab saved an unreadable notebook. This tab keeps its current notes.');}
  });
  sync.connect({render, notify, status: () => { const label = document.querySelector('[data-save-label]'); if (label) label.textContent = saveLabel(); },
    hasProgress: () => Object.keys(state.entries).length > 0 || cm.hasRecords() || window.SQOps.hasRecords() || mind.hasRecords() || oc.hasRecords() || rv.hasRecords() || sg.hasRecords(),
    // A few numbers saved with each person's progress, for the admin's team page.
    summary: () => {
      const stats = M.stats(state, D.units), m = momentum(stats), o = oc.stats(), r = rv.stats(), g = sg.stats(), k = rd.summary();
      return {xp: m.xp, rank: m.rank, streak: m.streak, missions: [stats.done, M.TOTAL], oncall: [o.done, o.total], review: [r.done, r.total], signals: [g.done, g.total], mindset: [mind.stats().reps, mind.items.length], ready: [k.practised, k.total], map: [cm.stats().done, cm.stats().total]};
    }});
  function start() { render(); if (!readBlocked && !sync.locked()) persist(); }
  if (sync.active()) sync.ready.then(start); else start(); // with accounts, first learn who is signed in
})();
