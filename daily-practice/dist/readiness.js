/* Job readiness: the responsibilities production engineers own every week, mapped to the reps that practise them,
   the interview loops they feed, and one way to prove each for real. Computed from other modules' records;
   nothing is stored here. Practice is not proof: the page says what real evidence looks like. */
(function (root) {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const LOOPS = {debug: 'Debugging / practical', design: 'System design', coding: 'Coding & code quality', behavioral: 'Behavioural & leadership', ai: 'AI infrastructure'};
  const items = [
    {id: 'triage', title: 'Take a page and find what changed', why: 'The first ten minutes of every incident: impact, scope, what changed, safest reversible move.', loops: ['debug', 'behavioral'],
      reps: [['oncall', 'friday-deploy'], ['signals', 'deploy-step'], ['mindset', 'diagnostic-questions'], ['mindset', 'symptom-vs-cause']],
      proof: 'Shadow a real on-call shift. For one page, write the timeline: first signal, first hypothesis, mitigation, verification.', link: ['guides/checkout-lab.html', 'Checkout on call lab']},
    {id: 'containers', title: 'Debug a crashing or OOM-killed container', why: 'CrashLoopBackOff, exit 137, probes and limits are the most common Kubernetes pages.', loops: ['debug'],
      reps: [['oncall', 'sawtooth'], ['signals', 'sawtooth'], ['review', 'deep-health-checks']],
      proof: 'Break a pod on purpose in the kind lab (bad config, low memory limit), then find the cause using only kubectl.', link: ['guides/runtime-lab.html', 'Kubernetes runtime lab']},
    {id: 'dashboards', title: 'Read dashboards under pressure', why: 'Decide your first move from a few panels: tail vs median, per-instance outliers, saturation you can’t see in averages.', loops: ['debug'],
      reps: [['signals', 'tail-not-cpu'], ['signals', 'one-bad-pod'], ['signals', 'cpu-throttling'], ['signals', 'cache-miss-storm']],
      proof: 'Open your team’s main dashboard. For each panel, write which failure would move it and which wouldn’t.', link: ['guides/toolbox.html', 'Debugging toolbox']},
    {id: 'review', title: 'Catch production risk in code review', why: 'Most incidents ship through a review that looked fine. Calibrated reviews prevent pages and teach the team.', loops: ['coding', 'behavioral'],
      reps: [['review', 'payment-retries'], ['review', 'receipt-in-transaction'], ['review', 'request-logging'], ['review', 'inventory-timeouts']],
      proof: 'Review three real PRs this week. Label each comment as blocking, suggestion or question, and ask a senior engineer to review your review.', link: null},
    {id: 'change', title: 'Ship schema and config changes safely', why: 'Expand/contract, online index builds, rollback paths, and knowing which changes are one-way doors.', loops: ['design'],
      reps: [['review', 'orders-migration'], ['mindset', 'plan-migrations'], ['mindset', 'reversibility'], ['decision', 'schema-rollback']],
      proof: 'Write the rollout and rollback plan for your next migration before you write the migration.', link: ['guides/patterns-and-decisions.html', 'Patterns and decisions']},
    {id: 'dependencies', title: 'Make dependencies safe: timeouts, retries, idempotency', why: 'Every network call can be slow, fail, or succeed without telling you. Retries without budgets cause storms.', loops: ['design', 'coding'],
      reps: [['review', 'payment-retries'], ['oncall', 'retry-storm'], ['signals', 'retry-amplification'], ['mindset', 'second-order']],
      proof: 'List every outbound call in one service with its timeout, retry policy and idempotency. Fix the worst one.', link: ['guides/pattern-workbench.html', 'Pattern workbench']},
    {id: 'data', title: 'Operate caches, queues and databases', why: 'Pools, locks, evictions, poison messages and WAL: where most backend incidents live.', loops: ['debug', 'design'],
      reps: [['oncall', 'pool-starvation'], ['oncall', 'cache-cliff'], ['oncall', 'poison-message'], ['oncall', 'wal-slot'], ['review', 'ack-early']],
      proof: 'Run the order-worker lab: crash it mid-message and prove replay creates exactly one effect.', link: ['guides/order-worker.html', 'Order worker lab']},
    {id: 'cloud', title: 'Own cloud networking and security basics', why: 'NAT, private access, least-privilege IAM and blast radius: the questions behind every cloud review.', loops: ['design'],
      reps: [['oncall', 'nat-ports'], ['signals', 'nat-ports'], ['review', 'reporting-db']],
      proof: 'Draw the egress path for one service (pod → node → NAT → internet) and list the identities it runs as.', link: ['guides/cloud-practicum.html', 'Cloud practicum']},
    {id: 'incident', title: 'Lead an incident and communicate', why: 'Roles, cadence, status updates people can act on, and a blameless review that changes something.', loops: ['behavioral'],
      reps: [['mindset', 'lead-incidents'], ['signals', 'burn-rate'], ['oncall', 'retry-storm'], ['signals', 'nightly-alert']],
      proof: 'Volunteer as scribe for a real incident, or run a 30-minute game day with your team.', link: ['guides/ownership.html', 'Service ownership capstone']},
    {id: 'decide', title: 'Decide with trade-offs and write it down', why: 'Several valid options differ in cost, risk and reversibility. Staff engineers make the call and record why.', loops: ['design', 'behavioral'],
      reps: [['mindset', 'tradeoffs'], ['mindset', 'write-adr'], ['mindset', 'review-design'], ['mindset', 'reduce-complexity']],
      proof: 'Write a one-page ADR for a decision your team made recently: context, options, decision, consequences.', link: ['guides/patterns-and-decisions.html', 'Patterns and decisions']},
    {id: 'capacity', title: 'Estimate capacity, runway and cost', why: 'Back-of-envelope numbers before architecture: Little’s Law, burn rates, disk runway, cost per request.', loops: ['design'],
      reps: [['mindset', 'quantify'], ['mindset', 'premature-optimisation'], ['mindset', 'scale-up-or-out'], ['signals', 'disk-runway']],
      proof: 'Estimate your service’s peak requests per second and database connections needed. Check it against real metrics.', link: ['guides/platform-map.html', 'Platform map']},
    {id: 'ai', title: 'Ship AI features like production systems', why: 'Model calls are dependencies with rate limits, latency, cost and a new trust boundary (prompt injection).', loops: ['ai', 'design'],
      reps: [['review', 'llm-summaries'], ['oncall', 'retry-storm'], ['mindset', 'unknown-dependency'], ['mindset', 'build-or-buy']],
      proof: 'For one LLM call at work, document its timeout, token budget, fallback and what untrusted text reaches the prompt.', link: null}
  ];
  const labels = {oncall: 'On-call', signals: 'Graph', review: 'PR review', mindset: 'Staff rep', decision: 'Decision'};
  const href = ([kind, id]) => '#' + ({oncall: 'oncall-', signals: 'signals-', review: 'review-', mindset: 'mindset-', decision: 'decisions'}[kind]) + (kind === 'decision' ? '' : id);
  function title([kind, id]) {
    if (kind === 'oncall' && root.SQOncall) return (root.SQOncall.byId[id] || {}).title || id;
    if (kind === 'signals' && root.SQSignals) return (root.SQSignals.byId[id] || {}).title || id;
    if (kind === 'review' && root.SQReview) return (root.SQReview.byId[id] || {}).title || id;
    if (kind === 'mindset' && root.SQMindset) return ((root.SQMindset.items || []).find(i => i.id === id) || {}).title || id;
    if (kind === 'decision') return ((root.SQ_DECISIONS || []).find(d => d.id === id) || {}).title || id.replace(/-/g, ' ');
    return id.replace(/-/g, ' ');
  }
  function done([kind, id]) {
    if (kind === 'oncall') { const r = root.SQOncall && root.SQOncall.snapshot().runs[id]; return !!(r && r.first); }
    if (kind === 'signals') return !!(root.SQSignals && root.SQSignals.stats().has(id));
    if (kind === 'review') return !!(root.SQReview && root.SQReview.stats().has(id));
    if (kind === 'mindset') return !!(root.SQMindset && root.SQMindset.stats().done(id));
    if (kind === 'decision') return !!(root.SQOps && root.SQOps.hasDecision(id));
    return false;
  }
  function status() {
    return items.map(item => {
      const marks = item.reps.map(done), n = marks.filter(Boolean).length;
      return {...item, marks, n, level: n === 0 ? 'todo' : n === item.reps.length ? 'done' : 'partial'};
    });
  }
  function summary() {
    const all = status();
    return {practised: all.filter(i => i.level === 'done').length, started: all.filter(i => i.level !== 'todo').length, total: all.length};
  }
  function render() {
    const all = status(), s = summary();
    const loops = Object.entries(LOOPS).map(([k, label]) => {
      const mine = all.filter(i => i.loops.includes(k)), reps = mine.reduce((n, i) => n + i.reps.length, 0), got = mine.reduce((n, i) => n + i.n, 0);
      return '<li><span>' + esc(label) + '</span><div class="track"><i style="width:' + (reps ? Math.round(got / reps * 100) : 0) + '%"></i></div><b>' + got + '/' + reps + '</b></li>';
    }).join('');
    return '<section class="oc-hero rd-hero"><div><div class="eyebrow">Job readiness</div><h1>Could you own this on Monday?</h1><p>Twelve responsibilities that production engineers carry every week, at any company that runs software at scale. Each one lists the reps that practise it here, the interview loops it feeds, and one way to prove it on a real system. Practice builds the instinct; real, reviewed work is the evidence.</p></div>' +
      '<div class="rd-meter"><div class="oc-ring" style="--p:' + Math.round(s.practised / s.total * 100) + '"><strong>' + s.practised + '</strong><span>of ' + s.total + ' practised</span></div><ul class="oc-parts rd-loops">' + loops + '</ul></div></section>' +
      '<div class="rd-grid">' + all.map((item, k) => '<article class="card rd-card ' + item.level + '"><div class="rd-top"><span class="rd-num">' + String(k + 1).padStart(2, '0') + '</span><span class="rd-state">' + (item.level === 'done' ? '● Practised' : item.level === 'partial' ? '◐ In progress' : '○ Not started') + '</span></div><h3>' + esc(item.title) + '</h3><p class="small muted">' + esc(item.why) + '</p>' +
        '<div class="track"><i style="width:' + Math.round(item.n / item.reps.length * 100) + '%"></i></div><ul class="rd-reps">' + item.reps.map((r, i) => '<li class="' + (item.marks[i] ? 'yes' : '') + '"><a href="' + esc(href(r)) + '"><span class="rd-tick" aria-hidden="true">' + (item.marks[i] ? '✓' : '') + '</span><span class="rd-kind">' + esc(labels[r[0]]) + '</span>' + esc(title(r)) + '</a></li>').join('') + '</ul>' +
        '<div class="rd-proof"><span class="eyebrow muted">Prove it for real</span><p class="small">' + esc(item.proof) + (item.link ? ' <a href="' + esc(item.link[0]) + '">' + esc(item.link[1]) + ' →</a>' : '') + '</p></div><div class="rd-loop-tags">' + item.loops.map(l => '<span class="oc-tag">' + esc(LOOPS[l]) + '</span>').join('') + '</div></article>').join('') + '</div>' +
      '<p class="footer">Interview loops at large engineering companies commonly include coding, system design, a practical or debugging round, and behavioural or leadership conversations. Specialised roles add domain rounds such as AI infrastructure. These reps build the reasoning those rounds probe. They are not a hiring guarantee, and they don’t replace real, reviewed work.</p>';
  }
  root.SQReadiness = {items, status, summary, render, isRoute: route => route === 'ready'};
})(globalThis);
