/* The learning path: the order a learner meets the material.
   Weeks 1–4 build the company map (company.js). Weeks 5–28 run the 24 existing modules in a new order:
   the platform first, then reliable systems on it, then operating and deciding.
   Content keeps its module tags (a shift tagged "week 5" means module 5, Pods & probes); this file
   translates a module into the week a learner reaches it. See docs/learning-progression.md. */
(function (root) {
  'use strict';
  const MAP_WEEKS = 4;
  // Module unit indices (0-based, as in SQ_DATA.units) in the order a learner meets them.
  const ORDER = [0, 3, 4, 5, 1, 12, 16, 14, 15, 2,   // Zoom into the platform: processes, containers, pods, services, DNS/TLS, VPC/NAT, identity, CI, releases, observability
    6, 7, 8, 9, 10, 18, 19, 11,                       // Reliable systems: APIs, retries, databases, Redis, queues, OLAP, replication, performance
    17, 20, 21, 13, 22, 23];                          // Operate and decide: incidents, coordination, capacity, mesh (elective), decisions, capstone
  const TOTAL_WEEKS = MAP_WEEKS + ORDER.length;
  const STAGES = [
    {name: 'See the company', from: 1, to: 4, question: 'How does a large company run, and how is it connected?'},
    {name: 'Zoom into the platform', from: 5, to: 14, question: 'What is inside each box, and how do I investigate it when it breaks?'},
    {name: 'Reliable systems on the platform', from: 15, to: 22, question: 'How do services and data stay correct when parts fail?'},
    {name: 'Operate and decide', from: 23, to: 28, question: 'How do I lead incidents, plan capacity and recovery, and make decisions others rely on?'}
  ];
  const GATES = {4: 'Gate 0 · map an unseen company', 14: 'Gate 1 · an unseen platform failure', 22: 'Gate 2 · an unseen application or data failure', 28: 'Gate 3 · capstone and defense'};
  const ELECTIVE = new Set([13]); // Istio & mesh: useful, but not every company runs one.
  // The week each on-call shift is introduced. Advanced shifts wait until the topics they mix have been met.
  const SHIFT_WEEKS = {'sawtooth': 5, 'friday-deploy': 7, 'cert-expiry': 9, 'pool-starvation': 17, 'cache-cliff': 18, 'poison-message': 19,
    'wal-slot': 21, 'cpu-throttle': 22, 'retry-storm': 23, 'dns-ndots': 23, 'nat-ports': 23};

  const position = [];
  ORDER.forEach((unit, i) => { position[unit] = i; });
  const weekOfUnit = unit => MAP_WEEKS + position[unit] + 1;
  const week = moduleWeek => weekOfUnit(moduleWeek - 1);        // module tag (1-based) -> path week
  const unitAt = pathWeek => ORDER[pathWeek - MAP_WEEKS - 1];   // path week -> unit index, or undefined in weeks 1–4
  const stageOf = pathWeek => Math.max(0, STAGES.findIndex(s => pathWeek >= s.from && pathWeek <= s.to));
  const dayOrder = ORDER.flatMap(unit => [0, 1, 2, 3, 4].map(d => unit * 5 + d));
  // When an item (shift, pull request, graph, rep) belongs in the path: explicit for shifts, else its first module tag.
  function intro(item) {
    if (item && SHIFT_WEEKS[item.id]) return SHIFT_WEEKS[item.id];
    const first = item && item.weeks && item.weeks[0];
    return first ? week(first) : MAP_WEEKS + 1;
  }
  // The learner's current path week, provided by the app once it knows where they are.
  let current = () => TOTAL_WEEKS;
  function setCurrent(fn) { current = fn; }
  const reached = item => intro(item) <= current();
  // Items in path order (earliest introduction first), file order within a week.
  const inOrder = list => list.map((item, i) => [item, i]).sort((a, b) => intro(a[0]) - intro(b[0]) || a[1] - b[1]).map(([item]) => item);
  const label = moduleWeek => 'Week ' + week(moduleWeek);

  root.SQPath = {MAP_WEEKS, ORDER, TOTAL_WEEKS, STAGES, GATES, ELECTIVE, SHIFT_WEEKS, weekOfUnit, week, unitAt, stageOf, dayOrder, intro,
    setCurrent, current: () => current(), reached, inOrder, label};
})(globalThis);
