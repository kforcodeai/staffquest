(function (root) {
  'use strict';

  const lessons = root.SQ_FIELD;
  const failures = root.SQ_FIELD_FAILURES;
  let query = '';
  const esc = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const weekRoute = week => 'field-' + String(week).padStart(2, '0');
  const isWeek = route => /^field-(0[1-9]|1[0-9]|2[0-4])$/.test(route);
  const title = week => root.SQ_DATA.units[week - 1].title;
  const weekLink = (week, label = title(week), cls = '') =>
    '<a class="' + cls + '" href="#' + weekRoute(week) + '">' + esc(label) + '</a>';
  const guideLink = ([label, href]) => '<a class="btn small" href="' + esc(href) + '">' + esc(label) + '</a>';
  const P = root.SQPath;
  const normalize = value => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  function results() {
    const terms = normalize(query).split(' ').filter(Boolean);
    const matches = value => terms.every(term => normalize(value).includes(term));
    const weeks = lessons.map((lesson, i) => ({lesson, week: i + 1})).filter(({lesson, week}) =>
      matches(title(week) + ' ' + lesson.topics + ' ' + lesson.mechanism + ' ' + lesson.practice));
    const faults = terms.length ? Object.entries(failures).filter(([, failure]) => matches(failure.title)) : [];
    if (!weeks.length && !faults.length) return '<p class="muted" role="status">No matches. Try a tool, symptom or system component.</p>';

    const list = group => '<ul class="field-results">' + group.map(({lesson, week}) => {
      const topics = lesson.topics.split(' | ');
      const preview = terms.length ? topics.filter(matches) : topics.slice(0, 4);
      return '<li><strong>' + weekLink(week, P.label(week) + ' · ' + title(week)) + '</strong>' +
        (preview.length ? '<p class="small muted">' + esc(preview.join(' · ')) + '</p>' : '') + '</li>';
    }).join('') + '</ul>';

    // Without a search, list the briefs stage by stage in the order a learner meets them.
    const byPath = weeks.slice().sort((a, b) => P.week(a.week) - P.week(b.week));
    return (weeks.length ? (terms.length ? list(byPath) : '<section><h3>' + esc(P.STAGES[0].name) + ' · weeks 1–4</h3><ul class="field-results"><li><strong><a href="#map">The company map</a></strong><p class="small muted">Layout, identity, changes, signals, data and ownership: the map every brief below zooms into.</p></li></ul></section>' +
      P.STAGES.slice(1).map(stage => '<section><h3>' + esc(stage.name) + ' · weeks ' + stage.from + '–' + stage.to + '</h3>' + list(byPath.filter(x => P.week(x.week) >= stage.from && P.week(x.week) <= stage.to)) + '</section>').join('')) : '') +
      (faults.length ? '<h3>Matching failure guides</h3><ul class="field-results">' + faults.map(([id, failure]) =>
        '<li>' + (failure.href ? '<a href="' + esc(failure.href) + '">' + esc(failure.title) + '</a>' :
          weekLink(lessons.findIndex(lesson => lesson.failures.includes(id)) + 1, failure.title)) + '</li>').join('') + '</ul>' : '');
  }

  function index() {
    return '<div class="page-intro"><div><h1>Production field guide</h1><p class="muted">Open a weekly brief or look up a mechanism, tool or symptom while you work.</p></div><a class="btn" href="#coverage">Browse the growth plan</a></div>' +
      '<section class="card card-body field-stack"><label for="field-search" class="field">Find a topic or failure</label>' +
      '<input id="field-search" type="text" value="' + esc(query) + '" placeholder="Try connection pool, TLS, CPU throttling, CDC…" maxlength="120" autocomplete="off">' +
      '<div id="field-results" aria-live="polite">' + results() + '</div></section>';
  }

  function failureCard(id) {
    const failure = failures[id];
    if (failure.href) return '<li><a href="' + esc(failure.href) + '">' + esc(failure.title) + '</a></li>';
    return '<li><details><summary>' + esc(failure.title) + '</summary><div class="field-fault">' +
      [['What you see', failure.symptom], ['Evidence and scope', failure.evidence], ['Mitigation and verification', failure.action], ['Prevention', failure.prevention]]
        .map(([label, body]) => '<p><strong>' + label + '.</strong> ' + esc(body) + '</p>').join('') + '</div></details></li>';
  }

  function render(route) {
    if (!isWeek(route)) return index();
    const week = Number(route.slice(6));
    const lesson = lessons[week - 1];
    const curriculum = week === lessons.length ? [] : [
      ['Read the full module', 'guides/curriculum.html#m' + String(week).padStart(2, '0')]
    ];
    return '<div class="page-intro"><div><a href="#field">Production field guide</a><h1>' + esc(title(week)) +
      '</h1><p class="muted">' + P.label(week) + ' · ' + esc(P.STAGES[P.stageOf(P.week(week))].name) + (P.ELECTIVE.has(week - 1) ? ' · elective' : '') + '</p></div>' +
      '<button class="btn" data-day="' + (week - 1) * 5 + '">Open the weekly mission</button></div>' +
      '<div class="field-stack"><section class="card card-body"><h2>The situation</h2><p>' + esc(lesson.situation) + '</p>' +
      (root.SQDiagram ? root.SQDiagram.flow(lesson.path, {title: 'System path: ' + lesson.path.join(' to '), caption: 'Follow the path. Which stop would you test first?'}) :
        '<ol class="field-flow" aria-label="System path">' + lesson.path.map(stop => '<li>' + esc(stop) + '</li>').join('') + '</ol>') +
      '<div class="callout"><h3>Predict first</h3><p>' + esc(lesson.predict) + '</p></div>' +
      '<details><summary>Open the mental model</summary><p>' + esc(lesson.mechanism) + '</p></details></section>' +
      '<section class="card card-body"><h2>Try it and bring evidence</h2><p>' + esc(lesson.practice) + '</p><p><strong>Bring to review.</strong> ' + esc(lesson.proof) + '</p>' +
      '<div class="backup">' + [...lesson.links, ...curriculum].map(guideLink).join('') + '</div></section>' +
      '<section class="card card-body"><h2>When it breaks</h2><ul class="field-results">' + lesson.failures.map(failureCard).join('') + '</ul></section>' +
      (lesson.decision ? '<section class="card card-body"><h2>Make a call</h2><p>Record your reasoning before opening the expert review.</p>' +
        '<button class="btn primary" data-view="decisions" data-open-judgment="' + esc(lesson.decision) + '">Try the decision case</button></section>' : '') +
      (root.SQOncall ? root.SQOncall.forWeek(week) : '') +
      (root.SQReview ? root.SQReview.forWeek(week) : '') +
      (root.SQSignals ? root.SQSignals.forWeek(week) : '') +
      (root.SQMindset ? root.SQMindset.forWeek(week) : '') +
      root.SQService.forWeek(week) +
      '<nav class="backup" aria-label="Adjacent weeks">' +
      (P.week(week) > P.MAP_WEEKS + 1 ? weekLink(P.unitAt(P.week(week) - 1) + 1, 'Previous week', 'btn') : '<a class="btn" href="#map-' + P.MAP_WEEKS + '">Previous: the company map</a>') +
      (P.week(week) < P.TOTAL_WEEKS ? weekLink(P.unitAt(P.week(week) + 1) + 1, 'Next week', 'btn') : '') + '</nav></div>';
  }

  function input(target) {
    if (target.id !== 'field-search') return false;
    query = target.value.slice(0, 120);
    document.getElementById('field-results').innerHTML = results();
    return true;
  }

  root.SQField = {isWeek, weekRoute, render, input};
})(globalThis);
