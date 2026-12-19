// The "Results" side: the verdict, three key numbers, the chart and the table;
// or, in the other view, the stress test (Monte Carlo).
import { h, icon } from './dom.js';
import { L } from '../i18n/lang.js';
import * as Money from '../core/money.js';
import { usablePhases } from '../core/phases.js';
import * as Wording from './wording.js';
import { drawChart, drawFan, compareColour } from './chart.js';
import { requestStress } from './stress.js';
import { canUse } from '../pro.js';

/**
 * Builds the frame once; `update` then fills it in.
 * app: { plan, today, mode ('plan' | 'monteCarlo'), seed, change(fn), setMode(mode), newSeed() }.
 */
export function buildResults(host, app) {
  const choice = (mode, text) => h('button', {
    type: 'button',
    onclick: () => { if (mode === 'plan' || canUse('monteCarlo')) app.setMode(mode); },
  }, text);
  const planButton = choice('plan', L('Plan')), stressButton = choice('monteCarlo', L('Monte Carlo'));
  const picker = h('div', { class: 'choice view-picker', role: 'group', 'aria-label': L('View') }, planButton, stressButton);

  const emptyBox = h('div', { class: 'empty' },
    h('h2', {}, L('Nothing to show yet')),
    h('p', {}, L('“Plan until age” needs to be higher than your age today.')));
  const planBox = h('div');
  const stressBox = h('div');
  const stress = buildStress(stressBox, app);
  host.replaceChildren(picker, emptyBox, planBox, stressBox);

  return {
    /** compared: [{ scenario, slot, result }]; ownName: how the plan on screen is called next to them. */
    update(result, compared, ownName) {
      const showStress = app.mode === 'monteCarlo';
      planButton.setAttribute('aria-pressed', String(!showStress));
      stressButton.setAttribute('aria-pressed', String(showStress));
      picker.hidden = result.isEmpty;
      emptyBox.hidden = !result.isEmpty;
      planBox.hidden = result.isEmpty || showStress;
      stressBox.hidden = result.isEmpty || !showStress;
      if (result.isEmpty) return;
      if (showStress) stress.update(result);
      else renderPlan(planBox, app, result, compared, ownName);
    },
  };
}

// MARK: - The plan as typed

function renderPlan(host, app, result, compared, ownName) {
  const { plan, today } = app;
  const lasts = !result.depletion;
  const symbol = plan.currency;
  const chartHost = h('div', { class: 'chart' });

  host.replaceChildren(...[
    // The one-line answer: does the money last?
    outcome(lasts ? 'good' : 'warning', lasts ? 'good' : 'critical', Wording.headline(result, plan), Wording.detail(result, plan)),

    // The same verdict, one line each, for the scenarios being compared.
    compared.length > 0 && h('div', { class: 'compare-tiles' },
      compareTile('var(--series)', ownName, Wording.verdict(result, plan)),
      compared.map((other) => compareTile(compareColour(other.slot), other.scenario.name, Wording.verdict(other.result, other.scenario.plan)))),

    h('div', { class: 'tiles' },
      statTile(L('Today'), Money.compact(result.startCapital, symbol), L('Age %lld', Math.trunc(result.startAge))),
      statTile(L('When you stop working'),
        result.capitalAtStop === null ? '–' : Money.compact(result.capitalAtStop, symbol),
        Wording.stopNote(result, plan, today)),
      statTile(L('Tax over the whole plan'), Money.compact(result.totalTaxes, symbol), L('On investment gains'))),

    h('div', { class: 'card chart-card' },
      h('div', { class: 'chart-head' },
        h('h2', {}, L('Capital by age')),
        h('span', { class: 'legend' },
          result.events.length > 0 && [h('span', {}, L('◆ Pension')), h('span', {}, L('▲ Money in')), h('span', {}, L('■ Money out'))],
          h('span', {}, L("In today's money")))),
      chartHost),

    h('h2', { class: 'table-title' }, L('Year by year')),
    yearTable(result.years),
  ].filter(Boolean));

  drawChart(chartHost, { result, symbol, compared, ownName });
}

function outcome(iconName, tone, headline, detail) {
  return h('div', { class: `outcome ${tone}` },
    icon(iconName, 30),
    h('div', {}, h('p', { class: 'headline' }, headline), h('p', { class: 'detail' }, detail)));
}

/** A key number with a label above and a short note below. */
function statTile(label, value, note) {
  return h('div', { class: 'card tile' },
    h('p', { class: 'tile-label' }, label),
    h('p', { class: 'tile-value' }, value),
    h('p', { class: 'tile-note' }, note));
}

/** One scenario in a comparison: its line colour, its name, how it ends. */
function compareTile(colour, name, verdict) {
  return h('div', { class: 'card compare-tile' },
    h('i', { style: `background:${colour}` }),
    h('div', {}, h('p', { class: 'compare-name' }, name), h('p', { class: 'compare-verdict' }, verdict)));
}

/** Year by year, the same numbers the chart draws. */
function yearTable(rows) {
  // Whole numbers; a dash instead of a column full of zeros.
  const amount = (value, strong = false) => (Math.abs(value) < 0.5
    ? h('td', { class: 'dash' }, '–')
    : h('td', { class: strong ? 'strong' : '' }, Money.plain(value)));

  const head = ['Year', 'Age', 'Saved', 'Income', 'Spent', 'Tax', 'Growth', 'Cash', 'Invested', 'Total'];
  return h('div', { class: 'card table-wrap', tabIndex: 0 },
    h('table', {},
      h('thead', {}, h('tr', {}, head.map((name) => h('th', { scope: 'col' }, L(name))))),
      h('tbody', {}, rows.map((row) => h('tr', {},
        h('th', { scope: 'row' }, String(row.year)),
        h('td', {}, String(row.age)),
        amount(row.saved), amount(row.income), amount(row.spent), amount(row.taxes), amount(row.growth),
        amount(row.cashEnd), amount(row.investedEnd), amount(row.total, true))))));
}

// MARK: - The stress test: the same plan through 1,000 different market histories

function buildStress(host, app) {
  const picture = h('div', { class: 'stress-picture' }, h('div', { class: 'spinner', role: 'status' }));

  // The slider stays put while it is dragged: only the picture above is redrawn.
  const shown = h('span', { class: 'slider-value' });
  const slider = h('input', { type: 'range', min: 0, max: 40, step: 1, 'aria-label': L('Market swings in a year') });
  slider.addEventListener('input', () => app.change((plan) => { plan.volatility = Math.round(Number(slider.value)) / 100; }));
  const phasesNote = h('p', { class: 'hint' },
    L('Your market phases are not used here: each of the 1,000 cases has its own ups and downs.'));

  host.replaceChildren(
    picture,
    h('div', { class: 'card stress-controls' },
      h('div', { class: 'slider' },
        h('div', { class: 'slider-head' }, h('span', {}, L('Market swings in a year')), shown),
        slider,
        h('p', { class: 'hint' }, L('15% is typical for a portfolio of shares from all over the world.')),
        phasesNote),
      h('button', { type: 'button', class: 'small-button', title: L('Draw 1,000 new cases'), onclick: () => app.newSeed() },
        icon('dice', 18), h('span', {}, L('Recalculate')))));

  function paint(stress, plan, stopAge) {
    const rate = stress.successRate;
    // Green, yellow or red for the share of cases that end well. Always with an icon and words.
    const [iconName, tone] = rate >= 0.85 ? ['good', 'good'] : rate >= 0.65 ? ['caution', 'warn'] : ['warning', 'critical'];
    const fanHost = h('div', { class: 'chart' });
    const swatch = (cssClass, name) => h('span', {}, h('i', { class: cssClass }), name);

    picture.replaceChildren(
      outcome(iconName, tone, Wording.successHeadline(stress, plan),
        L('%@ cases, each with its own random market years around your real return of %@.', Money.plain(stress.runs), Money.percent(plan.realReturn))),
      h('div', { class: 'tiles' },
        statTile(L('Unlucky case'), Wording.ending(stress.unlucky, plan), L('9 in 10 go better than this')),
        statTile(L('Typical case'), Wording.ending(stress.typical, plan), L('Half go better, half go worse')),
        statTile(L('Lucky case'), Wording.ending(stress.lucky, plan), L('Only 1 in 10 goes better than this'))),
      h('div', { class: 'card chart-card' },
        h('div', { class: 'chart-head' },
          h('h2', {}, L('Where the capital could go')),
          h('span', { class: 'legend swatches' },
            swatch('swatch-line', L('Typical case')), swatch('swatch-narrow', L('Half of the cases')), swatch('swatch-wide', L('8 in 10 cases')))),
        fanHost));
    drawFan(fanHost, { stress, symbol: plan.currency, stopAge });
  }

  return {
    update(result) {
      const plan = app.plan;
      shown.textContent = Money.percent(plan.volatility, 0);
      if (document.activeElement !== slider) slider.value = Math.round(plan.volatility * 100);
      phasesNote.hidden = usablePhases(plan).length === 0;

      // The old picture stays, dimmed, while the new one is worked out.
      picture.classList.add('working');
      requestStress(plan, app.today, app.seed, (stress) => {
        picture.classList.remove('working');
        if (stress.runs > 0) paint(stress, plan, result.stopAge);
      });
    },
  };
}
