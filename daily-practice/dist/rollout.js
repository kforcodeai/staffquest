(function (root) {
  'use strict';
  const scenarios = [
    {
      title: 'Morning rollout', baseline: 0.002, candidate: 0.002, mitigation: 0.002, compatible: true,
      trace: 'Control and canary have similar pool wait and p95. A successful synthetic order reconciles on both revisions.',
      change: 'Both revisions read and write the expanded schema. The feature flag can be turned off independently.',
      review: 'Proceed in a bounded step after checking sample size and a customer-level correctness signal. Holding is reasonable if the traffic mix or sample is unrepresentative. The next window can still reveal a rare failure.'
    },
    {
      title: 'Address update', baseline: 0.002, candidate: 0.04, mitigation: 0.003, compatible: true,
      trace: 'The canary’s longest span is an optional address-enrichment dependency. The control uses it outside the request path.',
      change: 'The new revision has a compatible schema. The product team has approved a degraded response without enrichment.',
      review: 'Stop exposure growth. Removing canary traffic recovers quickly with a compatible schema. Disabling enrichment is a smaller scoped change if flag propagation is verified, and it preserves the deployment. Use both cohort failure rate and paid-order reconciliation to verify.'
    },
    {
      title: 'Pricing update', baseline: 0.002, candidate: 0.04, mitigation: 0.004, compatible: false,
      trace: 'The canary v42 times out on its new write path. Normal reads still work, but v41 cannot deserialize orders already written by v42.',
      change: 'A feature flag disables the affected write path while keeping v42 readers online. Turning off v42 would route those customers to v41 readers.',
      review: 'Freeze expansion and disable the affected write path while retaining compatible readers. Reconcile orders already written, recover or roll forward with a reader fix, then test the mixed-version contract before resuming. A traffic rollback only works if the old binary can read the data.'
    }
  ];
  const actions = {
    hold: ['Hold at 5%', 5],
    promote: ['Promote to 25%', 25],
    rollback: ['Route back to the old revision', 0],
    flag: ['Disable the affected feature', 5]
  };
  const panes = ['Traffic and outcomes', 'Trace comparison', 'Release and schema'];
  const total = 10000;
  const initialWeight = 5;
  const slo = 0.997;
  const escape = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const percent = value => (100 * value).toFixed(2) + '%';
  const count = value => value.toLocaleString('en-US');
  const fresh = () => ({opened: new Set(), pane: null, action: '', reason: '', result: null, error: ''});
  let selected = 0;
  let attempt = fresh();

  function measure(scenario, weight, action = 'hold') {
    const canary = total * weight / 100;
    const control = total - canary;
    const canaryBad = Math.round(canary * (action === 'flag' ? scenario.mitigation : scenario.candidate));
    const incompatible = action === 'rollback' && !scenario.compatible;
    const controlBad = Math.round(control * (incompatible ? 0.018 : scenario.baseline));
    return {canary, control, canaryBad, controlBad, bad: canaryBad + controlBad, incompatible};
  }

  function table(result, caption) {
    const rows = [
      ['Control', result.control, result.controlBad],
      ['Canary', result.canary, result.canaryBad],
      ['All checkout', total, result.bad]
    ];
    return '<div class="table-scroll"><table class="rollout-table"><caption>' + caption + '</caption><thead><tr>' +
      ['Cohort', 'Eligible', 'Bad outcomes', 'Bad rate'].map(label => '<th scope="col">' + label + '</th>').join('') +
      '</tr></thead><tbody>' + rows.map(([label, eligible, bad]) => '<tr><th scope="row">' + label + '</th><td>' + count(eligible) +
      '</td><td>' + count(bad) + '</td><td>' + (eligible ? percent(bad / eligible) : 'No traffic') + '</td></tr>').join('') + '</tbody></table></div>';
  }

  function evidence(scenario) {
    if (attempt.pane === 0) return table(measure(scenario, initialWeight), 'Observed five-minute window');
    if (attempt.pane === 1) return '<p class="rollout-evidence">' + escape(scenario.trace) + '</p>';
    if (attempt.pane === 2) return '<p class="rollout-evidence">' + escape(scenario.change) + '</p>';
    return '<p class="muted">Open a signal to inspect the evidence.</p>';
  }

  function outcome(scenario) {
    const result = attempt.result;
    if (!result) return '';
    const badFraction = result.bad / total;
    return '<section class="card card-body" id="rollout-result" tabindex="-1"><h2>The next five minutes</h2><p><strong>' +
      escape(actions[attempt.action][0]) + '</strong> led to ' + count(result.bad) + ' bad outcomes. That is ' +
      (badFraction / (1 - slo)).toFixed(1) + '× the allowed bad-event fraction during this simulated window.</p>' +
      (result.incompatible ? '<p class="warning">The old revision now serves requests for orders it cannot read.</p>' : '') +
      table(result, 'Simulated outcomes after your action') +
      '<h3>Operator review</h3><p>' + escape(scenario.review) + '</p><h3>Verify recovery</h3><p>Repeat a real checkout, check its durable order state and compare affected cohorts for a full window. Record who owns unresolved orders.</p>' +
      '<details><summary>Your committed reasoning</summary><p class="ops-note">' + escape(attempt.reason) + '</p></details>' +
      '<div class="backup"><button class="btn" data-rollout="reset">Run this scenario again</button>' +
      '<button class="btn primary" data-view="decisions" data-open-judgment="schema-rollback">Write the release decision</button></div></section>';
  }

  function render() {
    const scenario = scenarios[selected];
    return '<div class="page-intro"><div><a href="#service-release">Own the rollout</a><h1>Rollout simulator</h1><p class="muted">Compare a canary with its control, then commit an action and see its immediate effect.</p></div></div>' +
      '<div class="service-stack"><section class="card card-body"><label for="rollout-scenario" class="field">Scenario</label>' +
      '<select id="rollout-scenario">' + scenarios.map((item, index) => '<option value="' + index + '"' +
      (selected === index ? ' selected' : '') + '>' + escape(item.title) + '</option>').join('') + '</select>' +
      '<p class="muted">Simulated checkout has 10,000 eligible attempts per window. A canary currently serves 5% of traffic. The objective is 99.7% correctly completed within two seconds. Compare cohorts and check that recovery is safe before acting.</p>' +
      root.SQDiagram.flow(['Checkout traffic', '95% control · 5% canary', 'Order outcome', 'Release decision'], {title: 'Checkout canary and control'}) +
      '<div class="backup" aria-label="Evidence sources">' + panes.map((label, index) => '<button class="btn" data-rollout-pane="' +
        index + '" aria-pressed="' + (attempt.pane === index) + '">' + escape(label) + (attempt.opened.has(index) ? ' ✓' : '') + '</button>').join('') +
      '</div><div aria-live="polite">' + evidence(scenario) + '</div></section>' +
      (attempt.result ? outcome(scenario) : '<section class="card card-body"><h2>Make the call</h2>' +
        '<label for="rollout-action" class="field">Action</label><select id="rollout-action"><option value="">Choose your action</option>' +
        Object.entries(actions).map(([id, [label]]) => '<option value="' + id + '"' + (attempt.action === id ? ' selected' : '') +
          '>' + escape(label) + '</option>').join('') + '</select>' +
        '<label for="rollout-reason" class="field">Reason and recovery check</label>' +
        '<textarea id="rollout-reason" rows="3" maxlength="1400" placeholder="Which evidence supports the move? What would you verify?">' +
        escape(attempt.reason) + '</textarea><p class="small muted">This replay is temporary. Use the linked decision case to keep your reasoning.</p>' +
        (attempt.error ? '<p class="warning" role="alert">' + escape(attempt.error) + '</p>' : '') +
        '<button class="btn primary" data-rollout="commit">Commit and advance five minutes</button></section>') +
      '<p class="small muted">The simulator uses representative five-minute windows with fixed input rates. Production release gates need representative exposure, sustained evidence and recovery checks. <a href="https://sre.google/workbook/canarying-releases/">Google SRE’s canarying chapter</a></p></div>';
  }

  function handle(target, rerender) {
    const {rollout, rolloutPane} = target.dataset;
    if (rolloutPane !== undefined) {
      attempt.pane = Number(rolloutPane);
      attempt.opened.add(attempt.pane);
      rerender();
      document.querySelector('[data-rollout-pane="' + attempt.pane + '"]')?.focus();
      return true;
    }
    if (rollout === 'reset') {
      attempt = fresh();
      rerender();
      document.getElementById('rollout-scenario')?.focus();
      return true;
    }
    if (rollout !== 'commit') return false;
    if (attempt.result) return true;
    if (attempt.opened.size < panes.length || !attempt.action || attempt.reason.trim().length < 30) {
      attempt.error = 'Inspect all three evidence sources, choose an action, and give at least 30 characters of reasoning.';
      rerender();
      document.querySelector('[data-rollout="commit"]')?.focus();
      return true;
    }
    attempt.result = measure(scenarios[selected], actions[attempt.action][1], attempt.action);
    rerender();
    document.getElementById('rollout-result')?.focus();
    return true;
  }

  function input(target, rerender) {
    if (target.id === 'rollout-scenario' && scenarios[Number(target.value)]) {
      if (selected !== Number(target.value)) {
        selected = Number(target.value);
        attempt = fresh();
        rerender();
        document.getElementById('rollout-scenario')?.focus();
      }
      return true;
    }
    if (target.id === 'rollout-action' && !attempt.result) {
      attempt.action = Object.hasOwn(actions, target.value) ? target.value : '';
      return true;
    }
    if (target.id === 'rollout-reason' && !attempt.result) {
      attempt.reason = target.value.slice(0, 1400);
      return true;
    }
    return false;
  }

  root.SQRollout = {render, handle, input};
})(globalThis);
