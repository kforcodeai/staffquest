(function (root) {
  'use strict';

  const pathWeek = w => root.SQPath ? root.SQPath.week(w) : w;
  const cases = root.SQ_DECISIONS.slice().sort((a, b) => pathWeek(a.week) - pathWeek(b.week));
  const fields = [
    ['diagnosis', 'Impact and deciding evidence', 'Who is affected? What do you know, what are you assuming, and what might prove you wrong?'],
    ['plan', 'Your decision and handoff', 'What will you do first, who needs to know, and what would make you stop or reverse it?'],
    ['tradeoff', 'A credible alternative', 'When might it win? Compare customer impact, risk, cost, or operational complexity.'],
    ['verification', 'Verification and follow-up', 'Which customer operation, correctness check, and measurement will tell you whether it worked?']
  ];
  const help = {solo: 'Independent attempt', docs: 'Reference material', peer: 'Peer or mentor', ai: 'AI assistance'};
  const maxNote = 1400;
  const delay = 14 * 24 * 60 * 60 * 1000;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  const empty = () => ({diagnosis: '', plan: '', tradeoff: '', verification: '', assistance: 'solo', submittedAt: null});
  const isObject = value => value && typeof value === 'object' && !Array.isArray(value);
  const getCase = id => cases.find(item => item.id === id);
  const dueAt = entry => Date.parse(entry?.first?.submittedAt) + delay;
  const ready = (entry, now = Date.now()) => now >= dueAt(entry);
  const complete = attempt => fields.every(([key]) => attempt[key].trim().length >= 15);
  let activeId = '';
  let feedback = '';

  function parse(records = {}) {
    const invalid = () => { throw Error('Invalid decision practice backup. Your existing record was kept.'); };
    if (!isObject(records)) invalid();

    function parseAttempt(attempt) {
      if (!isObject(attempt) || !Object.hasOwn(help, attempt.assistance) ||
          !(attempt.submittedAt === null || (typeof attempt.submittedAt === 'string' && Number.isFinite(Date.parse(attempt.submittedAt))))) invalid();

      const clean = empty();
      for (const [key] of fields) {
        if (typeof attempt[key] !== 'string' || attempt[key].length > maxNote) invalid();
        clean[key] = attempt[key];
      }
      clean.assistance = attempt.assistance;
      clean.submittedAt = attempt.submittedAt;
      if (clean.submittedAt && !complete(clean)) invalid();
      return clean;
    }

    const clean = {};
    for (const [id, record] of Object.entries(records)) {
      if (!getCase(id) || !isObject(record)) invalid();
      const first = parseAttempt(record.first);
      const transfer = record.transfer === null ? null : parseAttempt(record.transfer);
      if (transfer && (!first.submittedAt ||
          (transfer.submittedAt && !ready({first}, Date.parse(transfer.submittedAt))))) invalid();
      clean[id] = {first, transfer};
    }
    return clean;
  }

  function open(id = '') {
    activeId = id;
    feedback = '';
  }

  function update(records, target) {
    const key = target.dataset.judgmentField;
    if (!getCase(activeId) || !key) return false;
    if (key === 'assistance' ? !Object.hasOwn(help, target.value) : !fields.some(([field]) => field === key)) return false;

    const record = records[activeId] ?? {first: empty(), transfer: null};
    const isTransfer = !!record.first.submittedAt;
    if (isTransfer && (!ready(record) || record.transfer?.submittedAt)) return false;
    const attempt = isTransfer ? (record.transfer ??= empty()) : record.first;
    attempt[key] = target.value.slice(0, maxNote);
    records[activeId] = record;
    return true;
  }

  function submit(records) {
    const record = records[activeId];
    const isTransfer = !!record?.first?.submittedAt;
    const attempt = isTransfer ? record?.transfer : record?.first;
    if (attempt?.submittedAt || (isTransfer && !ready(record))) return false;
    if (!attempt || !complete(attempt)) {
      feedback = 'Write at least 15 characters in each field before opening the expert review.';
      return false;
    }
    attempt.submittedAt = new Date().toISOString();
    feedback = '';
    return true;
  }

  function status(entry) {
    if (entry?.transfer?.submittedAt) return 'Transfer recorded';
    if (ready(entry)) return 'Transfer due';
    if (entry?.first?.submittedAt) return 'First decision recorded';
    return entry ? 'Draft' : 'Ready to try';
  }

  function brief(caseData) {
    return '<section class="card card-body judgment-brief"><h2>What you know</h2><ul>' +
      caseData.facts.map(fact => '<li>' + escape(fact) + '</li>').join('') +
      '</ul><details><summary>Compare possible approaches</summary><ul>' +
      caseData.options.map(option => '<li>' + escape(option) + '</li>').join('') +
      '</ul><h3>Questions to ask</h3><ul>' +
      caseData.prompts.map(prompt => '<li>' + escape(prompt) + '</li>').join('') +
      '</ul></details></section>';
  }

  function form(attempt, transfer = false) {
    const button = transfer ? 'Record transfer and compare' : 'Record my decision and compare';
    return '<section class="card card-body"><h2>' + (transfer ? 'Respond to the changed constraint' : 'Make your case') + '</h2>' +
      '<p class="small muted">Write a few sentences for each prompt. Your response is saved as a draft while you type and locked when you open the expert review.</p>' +
      fields.map(([key, label, hint]) => '<label class="field" for="judgment-' + key + '">' + label + '</label>' +
        '<p id="judgment-hint-' + key + '" class="small muted">' + hint + '</p>' +
        '<textarea id="judgment-' + key + '" aria-describedby="judgment-hint-' + key + '" data-judgment-field="' + key +
        '" maxlength="' + maxNote + '" rows="3">' + escape(attempt[key]) + '</textarea>').join('') +
      '<label class="field" for="judgment-help">Assistance used</label><select id="judgment-help" data-judgment-field="assistance">' +
      Object.entries(help).map(([key, label]) => '<option value="' + key + '"' + (attempt.assistance === key ? ' selected' : '') + '>' + label + '</option>').join('') + '</select>' +
      (feedback ? '<p class="warning" role="alert">' + escape(feedback) + '</p>' : '') +
      '<div class="actions"><button class="btn primary" data-judgment="submit">' + button + '</button></div></section>';
  }

  function review(attempt, analysis, transfer = false) {
    return '<section class="card card-body judgment-review" tabindex="-1" ' +
      (transfer ? 'id="transfer-review"' : 'id="judgment-review"') + '><h2>' + (transfer ? 'Expert review of the changed constraint' : 'Expert review') + '</h2>' +
      '<p class="muted">Compare assumptions, trade-offs, and recovery checks with your own reasoning. A different answer can be sound when its assumptions and safeguards hold.</p>' +
      '<details><summary>Your recorded reasoning · ' + escape(help[attempt.assistance]) + '</summary><dl>' +
      fields.map(([key, label]) => '<dt>' + label + '</dt><dd class="ops-note">' + escape(attempt[key]) + '</dd>').join('') +
      '</dl></details>' +
      analysis.map(([title, text]) => '<div><h3>' + escape(title) + '</h3><p>' + escape(text) + '</p></div>').join('') + '</section>';
  }

  function render(records) {
    const item = getCase(activeId);
    if (!item) return '<div class="page-intro"><div><h1>Decision desk</h1>' +
      '<p class="muted">Make the call when several options can work. Record your reasoning first, then compare it with an expert review.</p></div></div>' +
      '<div class="ops-case-grid">' + cases.map(item => '<article class="card card-body judgment-card">' +
        '<div class="eyebrow muted">Week ' + (root.SQPath ? root.SQPath.week(item.week) : item.week) + ' · ' + escape(item.track) + '</div><h2>' + escape(item.title) + '</h2>' +
        '<p>' + escape(item.brief) + '</p><div class="actions"><button class="btn primary" data-judgment-case="' + item.id + '">' +
        (records[item.id] ? 'Open case' : 'Try case') + '</button><span class="small muted">' + status(records[item.id]) + '</span></div></article>').join('') + '</div>';

    const record = records[item.id];
    const first = record?.first ?? empty();
    const transfer = record?.transfer;
    const [sourceLabel, sourceUrl] = item.source;
    const transferSection = !first.submittedAt ? '' : ready(record)
      ? '<section class="card card-body judgment-brief"><h2>New constraint</h2><p>' + escape(item.variant.question) + '</p></section>' +
        (transfer?.submittedAt ? review(transfer, item.variant.review, true) : form(transfer ?? empty(), true))
      : '<section class="card card-body"><h2>Return for a new constraint</h2><p>A follow-up opens on <time datetime="' +
        new Date(dueAt(record)).toISOString() + '">' + new Date(dueAt(record)).toLocaleDateString(undefined, {dateStyle: 'medium'}) +
        '</time>. A peer can review the reasoning and observe a real lab in the meantime.</p></section>';

    return '<div class="page-intro"><div><div class="eyebrow muted">Week ' + (root.SQPath ? root.SQPath.week(item.week) : item.week) + ' · ' + escape(item.track) +
      '</div><h1>' + escape(item.title) + '</h1><p>' + escape(item.brief) + '</p></div></div>' +
      '<div class="backup"><button class="btn small" data-judgment="back">All decision cases</button>' +
      root.SQService.forDecision(item.id) + '</div><div class="judgment-stack">' +
      '<div class="callout"><h2>' + escape(item.question) + '</h2>' +
      (item.artifact ? '<p class="small">Write a working draft of your ' + escape(item.artifact.toLowerCase()) + '.</p>' : '') + '</div>' + brief(item) +
      (first.submittedAt ? review(first, item.review) + '<section class="card card-body"><h2>Interview follow-up</h2><p>' +
        escape(item.interview) + '</p><a href="' + escape(sourceUrl) +
        '" target="_blank" rel="noopener noreferrer">' + escape(sourceLabel) + '</a></section>' + transferSection : form(first)) + '</div>';
  }

  function summary(records) {
    const count = cases.filter(item => records[item.id]?.first?.submittedAt).length;
    const due = cases.filter(item => ready(records[item.id]) && !records[item.id]?.transfer?.submittedAt).length;
    return '<section class="card card-body judgment-summary"><h2>Decision practice</h2><p>' +
      count + ' first decision(s) recorded · ' + due + ' changed constraint(s) due. Review these as written reasoning with a mentor.</p>' +
      '<div class="backup"><button class="btn" data-view="decisions">Open decision desk</button></div>' +
      (count ? '<ul>' + cases.filter(item => records[item.id]?.first?.submittedAt).map(item =>
        '<li><button class="ops-term" data-view="decisions" data-open-judgment="' + item.id + '">' + escape(item.title) +
        '</button> · ' + status(records[item.id]) + '</li>').join('') + '</ul>' : '') + '</section>';
  }

  function journal(records) {
    return cases.flatMap(item => {
      const record = records[item.id];
      if (!record) return [];
      return [['First decision', record.first], ['Changed constraint', record.transfer]].flatMap(([label, attempt]) =>
        attempt ? ['## ' + item.title + ' — ' + label, '', attempt.submittedAt ?? 'Draft', 'Assistance: ' + help[attempt.assistance], '',
          ...fields.flatMap(([key, title]) => ['### ' + title, '', attempt[key], ''])] : []);
    });
  }

  root.SQDecisionDesk = {open, parse, render, update, submit, summary, journal, getCase, ready};
})(globalThis);
