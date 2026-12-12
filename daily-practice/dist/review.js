/* Review queue: read a realistic pull request, flag the lines that would cause an incident, choose a verdict
   and write the comment you would leave. Then compare with a staff engineer's review: the incident each issue
   would cause, the fix, the decoys that only looked risky, and how to phrase it. Stored in staffquest.review.v1. */
(function (root) {
  'use strict';
  const KEY = 'staffquest.review.v1', MIN_COMMENT = 30, MAX_TEXT = 4000;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const md = value => esc(value).replace(/`([^`]+)`/g, '<code>$1</code>');
  const isObject = v => v && typeof v === 'object' && !Array.isArray(v);
  const WEIGHT = {blocker: 3, major: 2, minor: 1};
  const VERDICTS = {approve: 'Approve', comment: 'Comment', request: 'Request changes'};
  const MARK = /\s*⟦([~a-z0-9,-]+)⟧\s*$/;

  // Parse each diff once: strip markers, number every reviewable line across the PR.
  function prepare(pr) {
    let n = 0;
    const files = pr.files.map(f => {
      let local = 0;
      const lines = f.diff.split('\n').map(raw => {
        const m = raw.match(MARK), text = m ? raw.slice(0, m.index) : raw, tags = m ? m[1].split(',') : [];
        if (text.startsWith('@@')) return {kind: 'hunk', text, issues: [], decoys: []};
        const kind = text[0] === '+' ? 'add' : text[0] === '-' ? 'del' : 'ctx';
        return {n: n++, local: ++local, kind, text: text.slice(1), issues: tags.filter(t => t[0] !== '~'), decoys: tags.filter(t => t[0] === '~').map(t => t.slice(1))};
      });
      return {path: f.path, lines};
    });
    const lines = files.flatMap((f, fi) => f.lines.filter(l => l.kind !== 'hunk').map(l => ({...l, file: fi})));
    const added = lines.filter(l => l.kind === 'add').length, removed = lines.filter(l => l.kind === 'del').length;
    return {...pr, files, lines, added, removed};
  }
  const prs = (root.SQ_REVIEW ? root.SQ_REVIEW.prs : []).map(prepare), byId = Object.fromEntries(prs.map(p => [p.id, p]));

  let storage, blocked = false, failed = false;
  try { storage = root.localStorage; } catch { storage = null; }
  const blank = () => ({version: 1, runs: {}});
  const blankRun = () => ({flags: [], verdict: null, comment: '', startedAt: null, submittedAt: null, first: null, tries: 0});

  function parse(value) {
    const raw = typeof value === 'string' ? JSON.parse(value) : value;
    const invalid = () => { throw new Error('Unsupported review backup. Your existing record was kept.'); };
    if (!isObject(raw) || raw.version !== 1 || !isObject(raw.runs)) invalid();
    const out = blank();
    const date = v => v === null || (typeof v === 'string' && Number.isFinite(Date.parse(v)));
    for (const [id, r] of Object.entries(raw.runs)) {
      const pr = byId[id];
      if (!pr || !isObject(r)) invalid();
      if (!Array.isArray(r.flags) || r.flags.length > pr.lines.length || r.flags.some(n => !Number.isInteger(n) || n < 0 || n >= pr.lines.length)) invalid();
      if (!(r.verdict === null || Object.hasOwn(VERDICTS, r.verdict)) || typeof r.comment !== 'string' || r.comment.length > MAX_TEXT) invalid();
      if (!date(r.startedAt) || !date(r.submittedAt) || !Number.isSafeInteger(r.tries) || r.tries < 0 || r.tries > 10000) invalid();
      const f = r.first;
      if (!(f === null || (isObject(f) && Number.isFinite(f.score) && f.score >= 0 && f.score <= 100 && date(f.at) && Array.isArray(f.caught) && f.caught.every(c => pr.issues.some(i => i.id === c)) && Number.isSafeInteger(f.falseFlags) && f.falseFlags >= 0 && Object.hasOwn(VERDICTS, f.verdict)))) invalid();
      out.runs[id] = {...blankRun(), ...JSON.parse(JSON.stringify(r)), flags: [...new Set(r.flags)]};
    }
    return out;
  }

  let state = blank();
  try { const raw = storage ? storage.getItem(KEY) : null; if (raw) state = parse(raw); } catch { blocked = true; failed = true; }
  function save() {
    if (blocked) return false;
    try { storage.setItem(KEY, JSON.stringify(state)); failed = false; } catch { failed = true; }
    return !failed;
  }
  const run = id => state.runs[id] || blankRun();
  const put = (id, patch) => { state.runs[id] = {...run(id), ...patch}; save(); };

  // ---------- scoring ----------
  // A flagged line counts toward an issue if it is tagged with it, or sits within two lines of a tagged line in the same file.
  function judge(pr, flags) {
    const set = new Set(flags), caught = new Set(), decoysHit = new Set(), noise = [];
    for (const n of set) {
      const line = pr.lines[n]; if (!line) continue;
      if (line.issues.length) { line.issues.forEach(i => caught.add(i)); continue; }
      if (line.decoys.length) { line.decoys.forEach(d => decoysHit.add(d)); continue; }
      const near = pr.lines.filter(l => l.file === line.file && l.issues.length && Math.abs(l.n - n) <= 2).sort((a, b) => Math.abs(a.n - n) - Math.abs(b.n - n))[0];
      if (near) near.issues.forEach(i => caught.add(i)); else noise.push(n);
    }
    return {caught: pr.issues.filter(i => caught.has(i.id)).map(i => i.id), decoys: pr.decoys.filter(d => decoysHit.has(d.id)).map(d => d.id), noise};
  }
  function score(pr, r) {
    const j = judge(pr, r.flags), total = pr.issues.reduce((n, i) => n + WEIGHT[i.severity], 0);
    const got = pr.issues.filter(i => j.caught.includes(i.id)).reduce((n, i) => n + WEIGHT[i.severity], 0);
    const verdictOk = pr.verdict.includes(r.verdict), soft = !verdictOk && r.verdict === 'comment' && pr.verdict[0] === 'request';
    const parts = {
      catches: Math.round(60 * got / total),
      verdict: verdictOk ? 20 : soft ? 6 : 0,
      precision: Math.max(0, 20 - 8 * j.decoys.length - 3 * j.noise.length)
    };
    return {total: parts.catches + parts.verdict + parts.precision, parts, ...j, verdictOk};
  }
  const stars = total => total >= 85 ? 3 : total >= 60 ? 2 : 1;
  const xpFor = total => 30 + Math.round(total * 0.5);
  const starRow = n => '<span class="oc-stars" aria-label="' + n + ' of 3 stars">' + '★★★'.slice(0, n) + '<span>' + '★★★'.slice(n) + '</span></span>';

  function stats() {
    const done = prs.filter(p => run(p.id).first), firsts = done.map(p => run(p.id).first);
    const blockers = done.filter(p => run(p.id).first.caught.some(c => p.issues.find(i => i.id === c).severity === 'blocker'));
    return {
      done: done.length, total: prs.length,
      xp: firsts.reduce((n, f) => n + xpFor(f.score), 0),
      avg: firsts.length ? Math.round(firsts.reduce((n, f) => n + f.score, 0) / firsts.length) : null,
      days: firsts.map(f => String(f.at).slice(0, 10)),
      blockers: blockers.length,
      clean: firsts.some(f => f.score >= 85 && f.falseFlags === 0),
      caught: firsts.reduce((n, f) => n + f.caught.length, 0),
      issues: done.reduce((n, p) => n + p.issues.length, 0),
      has: id => !!run(id).first
    };
  }
  function next() { return prs.find(p => !run(p.id).first) || null; }

  // ---------- views ----------
  const levelClass = {Starter: 'green', Core: 'blue', Advanced: 'hot'};
  function statusOf(pr) {
    const r = run(pr.id);
    if (r.first) return '<span class="oc-status done">' + starRow(stars(r.first.score)) + ' ' + Math.round(r.first.score) + '</span>';
    if (r.flags.length || r.comment) return '<span class="oc-status live"><i></i>In review</span>';
    return '<span class="oc-status">Awaiting review</span>';
  }
  const row = pr => '<a class="rv-row" href="#review-' + esc(pr.id) + '"><span class="rv-row-icon" aria-hidden="true">' + (run(pr.id).first ? '✓' : '⇄') + '</span><span class="rv-row-main"><strong>' + esc(pr.title) + '</strong><span class="small muted">' + esc(pr.repo) + ' · ' + esc(pr.author) + ' · ' + pr.files.length + ' file' + (pr.files.length > 1 ? 's' : '') + ' · <span class="rv-add">+' + pr.added + '</span> <span class="rv-del">−' + pr.removed + '</span> · ~' + pr.minutes + ' min</span></span><span class="rv-row-meta"><span class="pill ' + levelClass[pr.level] + '">' + esc(pr.level) + '</span>' + statusOf(pr) + '</span></a>';

  function home() {
    const st = stats(), nx = next();
    return '<section class="oc-hero rv-hero"><div><div class="eyebrow">Review queue · ' + prs.length + ' pull requests</div><h1>Catch the incident before it ships.</h1><p>Most outages arrive through a pull request that looked fine. Read real-looking diffs (NestJS, SQL migrations, Kubernetes YAML, Terraform, Pub/Sub, LLM calls), flag the lines that would page someone, choose a verdict and write your comment. Then see the incident each line would have caused and how a staff engineer would phrase the review.</p><div class="backup">' +
      (nx ? '<a class="btn primary" href="#review-' + esc(nx.id) + '">Review · ' + esc(nx.title) + '</a>' : '<span class="pill green">Queue cleared</span>') + '</div></div>' +
      '<div class="rv-hero-card" aria-hidden="true"><div class="rv-mini"><span class="rv-mini-file">src/orders/orders.service.ts</span><code class="ctx">   return this.dataSource.transaction(async (tx) =&gt; {</code><code class="ctx">     const order = await tx.save(Order.from(dto));</code><code class="add flag">+    await this.mailer.send({ to: dto.email, … });</code><div class="rv-mini-comment"><b>Blocking</b> · A network call inside a transaction holds a pooled connection for as long as the mail provider stalls. When it does, every endpoint loses the pool.</div><code class="ctx">     return order;</code></div></div></section>' +
      '<div class="oc-how">' + [['1', 'Read the PR', 'Description, context and the diff. Ask what changes in production, not just in the code.'], ['2', 'Flag the risky lines', 'Click a line to flag it. Some lines only look scary; flagging a decoy costs precision.'], ['3', 'Decide and write', 'Approve, comment or request changes, and write the comment you would actually post.'], ['4', 'Compare', 'See the incident each issue would cause, the fix, and the staff engineer’s comment.']].map(([n, t, d]) => '<div class="card oc-how-step"><span class="step-num">' + n + '</span><strong>' + t + '</strong><span class="small muted">' + d + '</span></div>').join('') + '</div>' +
      '<div class="stats">' + [[st.done + '/' + st.total, 'PRs reviewed'], [st.avg === null ? '—' : st.avg, 'Average first score'], [st.issues ? st.caught + '/' + st.issues : '—', 'Issues caught'], [st.xp, 'Review XP']].map(([v, l]) => '<div class="card stat"><strong>' + v + '</strong><span>' + l + '</span></div>').join('') + '</div>' +
      ['Starter', 'Core', 'Advanced'].map(level => '<section><div class="phase-head"><h2>' + level + ' reviews</h2><span class="pill">' + prs.filter(p => p.level === level).length + ' PRs</span></div><div class="rv-list card">' + prs.filter(p => p.level === level).map(row).join('') + '</div></section>').join('') +
      '<p class="footer">Fictional company and code, real APIs and failure mechanics. Score: issues caught by severity (60), verdict (20) and precision (20; flagging a decoy costs 8, an unrelated line 3). Your first review is kept; retries are practice.</p>';
  }

  function diff(pr, r, revealed) {
    const flags = new Set(r.flags), sc = revealed ? judge(pr, r.flags) : null;
    const issueNo = Object.fromEntries(pr.issues.map((i, k) => [i.id, k + 1]));
    return pr.files.map(f => '<div class="rv-file"><div class="rv-file-head"><span>' + esc(f.path) + '</span><span class="small muted">' + f.lines.filter(l => l.kind === 'add').length + ' added · ' + f.lines.filter(l => l.kind === 'del').length + ' removed</span></div><div class="rv-code" role="group" aria-label="Diff of ' + esc(f.path) + '">' +
      f.lines.map(l => {
        if (l.kind === 'hunk') return '<div class="rv-line hunk"><span class="rv-num"></span><code>' + esc(l.text) + '</code></div>';
        const sign = l.kind === 'add' ? '+' : l.kind === 'del' ? '−' : ' ', on = flags.has(l.n);
        if (!revealed) return '<button class="rv-line ' + l.kind + (on ? ' flagged' : '') + '" data-rv-action="flag" data-rv-id="' + esc(pr.id) + '" data-line="' + l.n + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Unflag' : 'Flag') + ' line ' + l.local + ': ' + esc(l.text.trim() || 'blank line') + '"><span class="rv-num">' + (on ? '⚑' : l.local) + '</span><code><span class="rv-sign">' + sign + '</span>' + esc(l.text) + '</code></button>';
        let note = '';
        if (l.issues.length) {
          const worst = l.issues.map(id => pr.issues.find(i => i.id === id)).sort((a, b) => WEIGHT[b.severity] - WEIGHT[a.severity])[0];
          note = '<span class="rv-note sev-' + worst.severity + '">' + l.issues.map(id => '#' + issueNo[id]).join(' ') + ' ' + esc(worst.severity) + (l.issues.some(id => sc.caught.includes(id)) ? ' · caught' : ' · missed') + '</span>';
        } else if (l.decoys.length) note = '<span class="rv-note decoy">' + (on ? 'False alarm' : 'Looks risky, is fine') + '</span>';
        else if (on) note = '<span class="rv-note ' + (sc.noise.includes(l.n) ? 'noise">Not an issue' : 'near">Counted') + '</span>';
        return '<div class="rv-line ' + l.kind + (on ? ' flagged' : '') + (l.issues.length ? ' has-issue' : '') + (l.decoys.length ? ' has-decoy' : '') + '"><span class="rv-num">' + (on ? '⚑' : l.local) + '</span><code><span class="rv-sign">' + sign + '</span>' + esc(l.text) + '</code>' + note + '</div>';
      }).join('') + '</div></div>').join('');
  }

  function prView(id) {
    const pr = byId[id], r = run(id), revealed = !!r.submittedAt, sc = revealed ? score(pr, r) : null;
    const head = '<div class="page-intro"><div><div class="eyebrow muted"><a href="#review">Review queue</a> · ' + esc(pr.repo) + ' · ' + esc(pr.level) + '</div><h1>' + esc(pr.title) + '</h1><p class="muted">Opened by ' + esc(pr.author) + ' · ' + pr.files.length + ' file' + (pr.files.length > 1 ? 's' : '') + ' · <span class="rv-add">+' + pr.added + '</span> <span class="rv-del">−' + pr.removed + '</span></p></div>' + statusOf(pr) + '</div>';
    const desc = '<section class="card card-body rv-desc"><div class="rv-avatar" aria-hidden="true">' + esc(pr.author.slice(0, 1)) + '</div><div><span class="eyebrow muted">Description</span><p>' + esc(pr.summary) + '</p><span class="eyebrow muted">What you know about production</span><ul class="mind-facts">' + pr.context.map(c => '<li>' + esc(c) + '</li>').join('') + '</ul></div></section>';
    if (!revealed) {
      const ready = r.verdict && r.comment.trim().length >= MIN_COMMENT;
      return head + desc + '<div class="rv-layout"><section class="rv-diff"><div class="rv-diff-bar"><strong>Files changed</strong><span class="small muted">Click any line to flag it · ' + r.flags.length + ' flagged</span></div>' + diff(pr, r, false) + '</section>' +
        '<aside class="rv-side"><section class="card card-body"><span class="aside-title">Your review</span><fieldset class="rv-verdicts"><legend class="small muted">Verdict</legend>' + Object.entries(VERDICTS).map(([k, label]) => '<button class="rv-verdict v-' + k + (r.verdict === k ? ' on' : '') + '" data-rv-action="verdict" data-rv-id="' + esc(id) + '" data-verdict="' + k + '" aria-pressed="' + (r.verdict === k) + '">' + label + '</button>').join('') + '</fieldset>' +
        '<label class="field" for="rv-comment">Your most important comment</label><p class="small muted">Write what you would post on the line that worries you most: the risk, why, and what would make it mergeable.</p><textarea id="rv-comment" data-rv-field="comment" data-rv-id="' + esc(id) + '" maxlength="' + MAX_TEXT + '" placeholder="Blocking: … because … Could we …?">' + esc(r.comment) + '</textarea>' +
        '<button class="btn primary rv-submit" data-rv-action="submit" data-rv-id="' + esc(id) + '"' + (ready ? '' : ' disabled') + '>Submit review</button><p class="small muted" data-rv-hint>' + (ready ? 'Your first review is kept. Retries are practice.' : 'Choose a verdict and write at least ' + MIN_COMMENT + ' characters to submit.') + '</p></section>' +
        '<section class="card card-body"><span class="aside-title">Review like an owner</span><ul class="mind-qs"><li>What happens when the dependency is slow, down or returns garbage?</li><li>Is it safe to run twice? To roll back?</li><li>What does it do at 10× traffic, or during a deploy?</li><li>Who else shares this resource?</li><li>Would on-call be able to see it failing?</li></ul></section></aside></div>';
    }
    const issueCard = (i, k) => {
      const got = sc.caught.includes(i.id);
      return '<article class="card card-body rv-issue ' + (got ? 'caught' : 'missed') + '"><div class="rv-issue-top"><span class="rv-sev sev-' + i.severity + '">#' + (k + 1) + ' ' + esc(i.severity) + '</span><span class="pill">' + esc(i.category) + '</span><span class="rv-got">' + (got ? '✓ You caught this' : '✗ Missed') + '</span></div><h3>' + esc(i.title) + '</h3><dl class="rv-dl"><dt>What would happen</dt><dd>' + esc(i.incident) + '</dd><dt>The fix</dt><dd>' + esc(i.fix) + '</dd></dl><div class="rv-comment"><span class="rv-comment-head"><span class="rv-avatar sm" aria-hidden="true">S</span><strong>Staff engineer</strong> commented</span><p>' + md(i.comment) + '</p></div></article>';
    };
    return head + '<section class="oc-score rv-score"><div class="oc-ring" style="--p:' + sc.total + '"><strong>' + sc.total + '</strong><span>of 100</span></div><div><span class="eyebrow muted">' + (r.first && r.tries > 1 ? 'Practice attempt · first score ' + Math.round(r.first.score) : 'Your review') + '</span><h2>' + starRow(stars(sc.total)) + ' ' + (sc.total >= 85 ? 'Ship-stopper instincts.' : sc.total >= 60 ? 'Solid review. One more pass would have caught it.' : 'This one would have reached production.') + '</h2><p class="muted">You caught ' + sc.caught.length + ' of ' + pr.issues.length + ' issues' + (sc.decoys.length ? ', flagged ' + sc.decoys.length + ' decoy' + (sc.decoys.length > 1 ? 's' : '') : '') + (sc.noise.length ? ', and ' + sc.noise.length + ' line' + (sc.noise.length > 1 ? 's' : '') + ' that were fine' : '') + '. Verdict: ' + esc(VERDICTS[r.verdict]) + (sc.verdictOk ? ' ✓' : ' (expected ' + esc(pr.verdict.map(v => VERDICTS[v]).join(' or ')) + ')') + '.</p></div><ul class="oc-parts">' +
      [['Issues caught', sc.parts.catches, 60], ['Verdict', sc.parts.verdict, 20], ['Precision', sc.parts.precision, 20]].map(([l, v, m]) => '<li><span>' + l + '</span><div class="track"><i style="width:' + Math.round(v / m * 100) + '%"></i></div><b>' + v + '/' + m + '</b></li>').join('') + '</ul></section>' +
      '<div class="rv-layout revealed"><section class="rv-diff"><div class="rv-diff-bar"><strong>Annotated diff</strong><span class="small muted">⚑ your flags · numbered issues · decoys marked</span></div>' + diff(pr, r, true) + '</section>' +
      '<aside class="rv-side"><section class="card card-body"><span class="aside-title">Verdict</span><h3>' + esc(pr.verdict.map(v => VERDICTS[v]).join(' or ')) + '</h3><p class="small muted">' + esc(pr.verdictWhy) + '</p></section><section class="card card-body"><span class="aside-title">Your comment</span><p class="ops-note small">' + esc(r.comment) + '</p><p class="small muted">Compare it with the staff comments below. A strong comment names the risk, the mechanism, the customer impact and a concrete way to “yes”.</p></section></aside></div>' +
      '<h2 class="rv-h">What a staff engineer flagged</h2><div class="rv-issues">' + pr.issues.map(issueCard).join('') + '</div>' +
      (pr.decoys.length ? '<section class="card card-body rv-decoys"><h2>Looked risky, was fine</h2><p class="muted small">Precision matters: every false alarm costs the author time and teaches them to ignore your reviews.</p><ul>' + pr.decoys.map(d => '<li class="' + (sc.decoys.includes(d.id) ? 'hit' : '') + '"><strong>' + (sc.decoys.includes(d.id) ? 'You flagged this · ' : '') + '</strong>' + esc(d.why) + '</li>').join('') + '</ul></section>' : '') +
      '<div class="oc-updates"><section class="card card-body"><span class="eyebrow muted">The staff lens</span><p>' + esc(pr.staff) + '</p></section><section class="card card-body"><span class="eyebrow muted">Interview angle</span><p>' + esc(pr.interview) + '</p></section></div>' +
      '<section class="card card-body rv-atwork"><span class="eyebrow">Try this at work this week</span><p>' + md(pr.atWork) + '</p><div class="backup">' + (pr.shifts || []).map(s => '<a class="btn small" href="#oncall-' + esc(s) + '">Live the incident: on-call shift</a>').join('') + (pr.weeks || []).map(w => '<a class="btn small" href="#field-' + String(w).padStart(2, '0') + '">Field guide · week ' + (root.SQPath ? root.SQPath.week(w) : w) + '</a>').join('') + '</div></section>' +
      '<div class="actions"><button class="btn" data-rv-action="retry" data-rv-id="' + esc(id) + '">Review again (practice)</button>' + (next() ? '<a class="btn primary" href="#review-' + esc(next().id) + '">Next PR · ' + esc(next().title) + '</a>' : '<a class="btn primary" href="#review">Back to the queue</a>') + '</div>';
  }

  // ---------- events ----------
  function handle(target, rerender, notify) {
    const action = target.dataset.rvAction; if (!action) return false;
    const id = target.dataset.rvId, pr = byId[id]; if (!pr) return true;
    const r = run(id);
    if (action === 'flag' && !r.submittedAt) {
      const n = Number(target.dataset.line); if (!Number.isInteger(n) || n < 0 || n >= pr.lines.length) return true;
      const flags = r.flags.includes(n) ? r.flags.filter(x => x !== n) : r.flags.concat(n);
      put(id, {flags, startedAt: r.startedAt || new Date().toISOString()});
    }
    if (action === 'verdict' && !r.submittedAt && Object.hasOwn(VERDICTS, target.dataset.verdict)) put(id, {verdict: target.dataset.verdict, startedAt: r.startedAt || new Date().toISOString()});
    if (action === 'submit' && !r.submittedAt) {
      if (!r.verdict || r.comment.trim().length < MIN_COMMENT) { notify('Choose a verdict and write your comment first.'); return true; }
      const sc = score(pr, r), at = new Date().toISOString();
      put(id, {submittedAt: at, tries: r.tries + 1, first: r.first || {score: sc.total, at, caught: sc.caught, falseFlags: sc.decoys.length + sc.noise.length, verdict: r.verdict}});
      notify(r.first ? 'Practice review scored ' + sc.total + '. Your first score stays on record.' : 'Review submitted: ' + sc.total + '/100 · +' + xpFor(sc.total) + ' XP');
      if (root.scrollTo) root.scrollTo({top: 0, behavior: 'instant'});
    }
    if (action === 'retry') { put(id, {flags: [], verdict: null, submittedAt: null}); if (root.scrollTo) root.scrollTo({top: 0, behavior: 'instant'}); }
    rerender();
    return true;
  }
  function input(target) {
    if (target.dataset.rvField !== 'comment') return false;
    const id = target.dataset.rvId, pr = byId[id]; if (!pr || run(id).submittedAt) return true;
    put(id, {comment: String(target.value).slice(0, MAX_TEXT), startedAt: run(id).startedAt || new Date().toISOString()});
    const doc = root.document, r = run(id), ready = r.verdict && r.comment.trim().length >= MIN_COMMENT;
    const btn = doc && doc.querySelector ? doc.querySelector('[data-rv-action="submit"]') : null;
    if (btn) btn.disabled = !ready;
    const hint = doc && doc.querySelector ? doc.querySelector('[data-rv-hint]') : null;
    if (hint) hint.textContent = ready ? 'Your first review is kept. Retries are practice.' : 'Choose a verdict and write at least ' + MIN_COMMENT + ' characters to submit.';
    return true;
  }

  function summary() {
    const st = stats(), done = prs.filter(p => run(p.id).first);
    return '<section class="card card-body" style="margin-bottom:24px"><h2>Code reviews</h2><p>' + st.done + '/' + st.total + ' pull requests reviewed · ' + st.caught + ' of ' + st.issues + ' planted issues caught · average first score ' + (st.avg ?? '—') + '.</p><div class="backup"><button class="btn" data-view="review">Open the review queue</button></div>' +
      done.map(p => { const r = run(p.id); return '<details class="ops-history"><summary>' + esc(p.title) + ' · first ' + Math.round(r.first.score) + '/100 · ' + esc(VERDICTS[r.first.verdict]) + '</summary><p class="ops-note">' + esc(r.comment) + '</p></details>'; }).join('') + '</section>';
  }
  function journal() {
    const done = prs.filter(p => run(p.id).first);
    if (!done.length) return [];
    return ['## Code reviews', '', ...done.flatMap(p => { const r = run(p.id); return ['### ' + p.title + ' (' + p.repo + ')', '', 'First score: ' + Math.round(r.first.score) + '/100; verdict: ' + VERDICTS[r.first.verdict] + '; caught: ' + (r.first.caught.join(', ') || 'none') + ' of ' + p.issues.map(i => i.id).join(', '), '', 'My comment: ' + r.comment, '']; })];
  }
  function forWeek(week) {
    const list = prs.filter(p => (p.weeks || []).includes(week));
    if (!list.length) return '';
    return '<section class="card card-body"><h2>Pull requests that hide this week’s failure</h2><p class="muted">Catch the mechanism in code review, before it pages anyone.</p><div class="rv-list">' + list.map(row).join('') + '</div></section>';
  }

  const isRoute = route => route === 'review' || (route.startsWith('review-') && !!byId[route.slice(7)]);
  const render = route => route === 'review' ? home() : prView(route.slice(7));
  root.SQReview = {
    prs, byId, isRoute, render, handle, input, stats, next, score, judge, stars, xpFor, summary, journal, forWeek, parse, blank,
    snapshot: () => JSON.parse(JSON.stringify(state)),
    restore: value => { state = parse(value); blocked = false; return save(); },
    hasRecords: () => Object.keys(state.runs).length > 0,
    status: () => ({blocked, failed})
  };
})(globalThis);
