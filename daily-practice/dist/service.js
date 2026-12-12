(function (root) {
  'use strict';
  const {chapters, coverage} = root.SQ_SERVICE;
  const routes = new Map(chapters.map(chapter => ['service-' + chapter.id, chapter]));
  const isRoute = route => route === 'service' || route === 'coverage' || routes.has(route);
  const escape = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const route = chapter => '#service-' + chapter.id;
  const link = (label, href, style = '') => '<a class="btn ' + style + '" href="' + escape(href) + '">' + escape(label) + '</a>';
  const complete = chapter => root.SQOps.hasDecision(chapter.decision);
  const next = () => chapters.find(chapter => !complete(chapter));
  const decision = chapter => '<button class="btn primary" data-view="decisions" data-open-judgment="' + chapter.decision + '">' +
    (complete(chapter) ? 'Review your decision' : 'Make the call') + '</button>';

  function home(teaser = false) {
    const completed = chapters.filter(complete).length;
    const current = next();
    const label = current && completed ? 'Continue · ' + current.title : 'Start · Take your first page';
    const primary = current ? link(label, route(current), 'primary') : link('Review your first page', route(chapters[0]), 'primary');
    const hero = '<section class="service-hero"><div><p class="service-kicker">Your service · Checkout</p><h' + (teaser ? '2' : '1') +
      '>Own checkout from page to recovery.</h' + (teaser ? '2' : '1') + '><p>Start with a live-site symptom in a fictional team. Ship a change, rehearse recovery, then defend your decisions in a mock interview.</p>' +
      '<div class="backup">' + primary + link(teaser ? 'See the service journey' : 'Browse the growth plan', teaser ? '#service' : '#coverage') + '</div></div>' +
      root.SQDiagram.flow(['Checkout', 'Order', 'Receipt'], {title: 'Checkout service overview'}) + '</section>';
    if (teaser) return hero;

    const phases = [...new Set(chapters.map(chapter => chapter.phase))];
    return hero + '<div class="service-progress"><label for="service-progress"><strong>' + completed + ' of ' + chapters.length +
      ' decisions recorded</strong></label><progress id="service-progress" max="' + chapters.length + '" value="' + completed +
      '"></progress><p class="small muted">Decision practice records your reasoning. Bring actual lab evidence to the practical gates.</p></div>' +
      phases.map(phase => '<section class="service-phase"><h2>' + escape(phase) + '</h2><ol class="service-chapters">' +
        chapters.filter(chapter => chapter.phase === phase).map(chapter => '<li><a href="' + route(chapter) + '" class="card service-chapter">' +
          '<span class="service-marker' + (complete(chapter) ? ' is-complete' : '') + '" aria-hidden="true">' +
          (complete(chapter) ? '✓' : chapters.indexOf(chapter) + 1) + '</span><span><strong>' + escape(chapter.title) +
          '</strong><span class="small muted">' + escape(chapter.situation) + '</span></span><span class="small service-duration">' +
          chapter.time + ' min' + (complete(chapter) ? ' · recorded' : '') + '</span></a></li>').join('') +
      '</ol></section>').join('');
  }

  function chapterPage(chapter) {
    const index = chapters.indexOf(chapter);
    const following = chapters[index + 1];
    const previous = chapters[index - 1];
    const links = chapter.weeks.map(week => link('Week ' + (root.SQPath ? root.SQPath.week(week) : week) + ' · ' + root.SQ_DATA.units[week - 1].title, '#' + root.SQField.weekRoute(week), 'small'));
    return '<div class="page-intro"><div><a href="#service">Service journey</a><h1>' + escape(chapter.title) + '</h1><p class="muted">' +
      escape(chapter.phase) + ' · About ' + chapter.time + ' min for the brief and decision</p></div></div>' +
      '<div class="service-layout"><div class="service-stack"><section class="card card-body"><h2>The situation</h2><p>' +
      escape(chapter.situation) + '</p>' + root.SQDiagram.flow(chapter.path, {title: chapter.path.join(' → ')}) +
      '<div class="callout"><h3>Predict what you’ll see</h3><p>' + escape(chapter.predict) + '</p></div>' +
      '<details><summary>Read the mechanism</summary><p>' + escape(chapter.mechanics) + '</p></details></section>' +
      '<section class="card card-body"><h2>Run an experiment</h2><p>' + escape(chapter.experiment) + '</p>' +
      link(chapter.action, chapter.href) + '</section><section class="card card-body"><h2>Make the call</h2><p>' +
      escape(chapter.mindset) + '</p><p class="small muted">Record your reasoning, alternative and verification before comparing with the review.</p>' +
      decision(chapter) + '</section></div><aside class="service-stack"><section class="card card-body"><h2>Keep the evidence</h2><p>' +
      escape(chapter.evidence) + '</p><a href="#workplace">Open the workplace notebook</a></section>' +
      (links.length ? '<section class="card card-body"><h2>Go deeper</h2><div class="backup">' + links.join('') +
        '</div></section>' : '') + '</aside></div><nav class="backup service-adjacent" aria-label="Adjacent chapters">' +
      (previous ? link('Previous chapter', route(previous)) : '') + (following ? link('Next · ' + following.title, route(following)) : '') + '</nav>';
  }

  function coveragePage() {
    return '<div class="page-intro"><div><a href="#service">Service journey</a><h1>Growth plan coverage</h1>' +
      '<p class="muted">Find a topic in the 12-section growth plan and go directly to a lesson, decision or practice.</p></div></div>' +
      '<div class="service-coverage">' + coverage.map(([title, why, links]) =>
        '<section class="card card-body"><h2>' + escape(title) + '</h2><p>' + escape(why) + '</p><div class="backup">' +
        links.map(([label, href]) => link(label, href, 'small')).join('') + '</div></section>').join('') + '</div>';
  }

  function forWeek(week) {
    const matches = chapters.filter(chapter => chapter.weeks.includes(week));
    return matches.length ? '<section class="card card-body"><h2>Use this at checkout</h2><div class="backup">' +
      matches.map(chapter => link(chapter.title, route(chapter), 'small')).join('') + '</div></section>' : '';
  }

  function forDecision(id) {
    const chapter = chapters.find(item => item.decision === id);
    return chapter ? link('Return to ' + chapter.title, route(chapter), 'small') : '';
  }

  root.SQService = {
    isRoute, render: value => value === 'service' ? home() : value === 'coverage' ? coveragePage() : chapterPage(routes.get(value)),
    teaser: () => home(true), forWeek, forDecision
  };
})(globalThis);
