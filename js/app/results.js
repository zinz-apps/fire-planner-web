// The "Results" side: the verdict, three key numbers, the chart and the table.
import { h, icon } from './dom.js';
import { L } from '../i18n/lang.js';
import * as Money from '../core/money.js';
import * as Wording from './wording.js';
import { drawChart } from './chart.js';

export function renderResults(host, plan, result, today) {
  if (result.isEmpty) {
    host.replaceChildren(h('div', { class: 'empty' },
      h('h2', {}, L('Nothing to show yet')),
      h('p', {}, L('“Plan until age” needs to be higher than your age today.'))));
    return;
  }

  const lasts = !result.depletion;
  const symbol = plan.currency;
  const chartHost = h('div', { class: 'chart' });

  host.replaceChildren(
    // The one-line answer: does the money last?
    h('div', { class: `outcome ${lasts ? 'good' : 'critical'}` },
      icon(lasts ? 'good' : 'warning', 30),
      h('div', {},
        h('p', { class: 'headline' }, Wording.headline(result, plan)),
        h('p', { class: 'detail' }, Wording.detail(result, plan)))),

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
  );

  drawChart(chartHost, { result, symbol });
}

/** A key number with a label above and a short note below. */
function statTile(label, value, note) {
  return h('div', { class: 'card tile' },
    h('p', { class: 'tile-label' }, label),
    h('p', { class: 'tile-value' }, value),
    h('p', { class: 'tile-note' }, note));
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
