// The report: everything it says, as plain text in the app's current language.
// The Markdown file and the PDF are two ways of laying out the same content (as in the Mac app).
import { h, icon } from './dom.js';
import { L } from '../i18n/lang.js';
import * as Money from '../core/money.js';
import { Formats, dateFormat } from '../core/formats.js';
import { ymName } from '../core/yearmonth.js';
import { usablePhases } from '../core/phases.js';
import * as Wording from './wording.js';
import { capitalChart, fanChart, compareColour } from './chart.js';

/**
 * plan, result: the plan on screen and its simulation. compared: [{ scenario, slot, result }].
 * stress: the stress test of the same plan (or null). name: how the plan is called.
 */
export function reportContent({ plan, result, compared, stress, name, today, date = new Date() }) {
  const symbol = plan.currency;
  const money = (value) => Money.full(value, symbol);
  const day = dateFormat(Formats.locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(date);

  const groups = [];
  groups.push({ title: L('About you'), rows: [
    [L('Born'), ymName(plan.birth, 'long', undefined, true)],
    [L('Stop working'), ymName(plan.stopWork, 'long', undefined, true)],
    [L('Plan until age'), String(plan.endAge)],
  ] });

  const invested = (item) => (item.invest ? ` · ${L('Invest this money')}` : '');
  groups.push({ title: L('What you have today'), rows: [
    [L('Invested'), money(plan.invested)],
    [L('Cash'), money(plan.cash)],
    ...plan.otherCapital.map((item) => [item.name, `${money(item.amount)} · ${ymName(item.available)}${invested(item)}`]),
  ] });

  const monthly = [
    [L('Saved while working'), money(plan.monthlySavings)],
    [L('Spent after you stop'), money(plan.monthlySpending)],
  ];
  if (plan.laterSpendingOn) monthly.push([L('Change spending later'), `${money(plan.laterSpending)} · ${ymName(plan.laterSpendingFrom)}`]);
  groups.push({ title: L('Each month'), rows: monthly });

  groups.push({ title: L('Assumptions, per year'), rows: [
    [L('Real return'), Money.percent(plan.realReturn)],
    [L('Inflation'), Money.percent(plan.inflation)],
    [L('Tax on gains'), Money.percent(plan.taxRate, 0)],
  ] });

  const phases = usablePhases(plan);
  if (phases.length > 0) {
    groups.push({ title: L('Market phases'), rows: phases.map((phase) => [`${ymName(phase.start)} – ${ymName(phase.end)}`, Wording.phaseLabel(phase)]) });
  }
  if (plan.pensions.length > 0) {
    groups.push({ title: L('Pensions'), rows: plan.pensions.map((pension) => [pension.name, `${L('%@ a month', money(pension.monthly))} · ${ymName(pension.start)}`]) });
  }
  if (plan.extras.length > 0) {
    groups.push({ title: L('Extra income and expenses'), rows: plan.extras.map((item) => {
      const parts = [(item.isIncome ? '+' : '-') + money(item.amount), ymName(item.date)];
      if (item.repeatYears === 1) parts.push(L('Every year'));
      if (item.repeatYears > 1) parts.push(L('Every %lld years', item.repeatYears));
      if (item.repeatYears > 0 && item.hasEnd) parts.push(`→ ${ymName(item.end)}`);
      return [item.name, parts.join(' · ') + (item.isIncome ? invested(item) : '')];
    }) });
  }
  // The stress test, in the same words as its screen. It gets a part of its own, right after
  // the plan's chart (on the Mac it is just five lines among the other groups).
  let stressPart = null;
  if (stress && stress.runs > 0) {
    stressPart = { title: L('Stress test (Monte Carlo)'),
      headline: Wording.successHeadline(stress, plan),
      detail: L('%@ cases, each with its own random market years around your real return of %@.', Money.plain(stress.runs), Money.percent(plan.realReturn)),
      level: stress.successRate >= 0.85 ? 'good' : stress.successRate >= 0.65 ? 'warn' : 'critical',
      chartTitle: L('Where the capital could go'),
      legend: [L('Typical case'), L('Half of the cases'), L('8 in 10 cases')],
      rows: [
      [L('Cases where the capital lasts'), L('%@ of %@', Money.percent(stress.successRate, 0), Money.plain(stress.runs))],
      [L('Unlucky case'), Wording.ending(stress.unlucky, plan)],
      [L('Typical case'), Wording.ending(stress.typical, plan)],
      [L('Lucky case'), Wording.ending(stress.lucky, plan)],
      [L('Market swings in a year'), Money.percent(plan.volatility, 0)],
    ] };
  }

  const cell = (value) => (Math.abs(value) < 0.5 ? '–' : Money.plain(value));
  return {
    title: L('FIRE Planner report'),
    subtitle: `${name} · ${day}`,
    fileName: `${L('FIRE Planner report')} – ${name}`.replaceAll('/', '-'),
    headline: Wording.headline(result, plan),
    detail: Wording.detail(result, plan),
    lasts: !result.depletion,
    numbers: [
      [L('Today'), Money.compact(result.startCapital, symbol), L('Age %lld', Math.trunc(result.startAge))],
      [L('When you stop working'), result.capitalAtStop === null ? '–' : Money.compact(result.capitalAtStop, symbol), Wording.stopNote(result, plan, today)],
      [L('Tax over the whole plan'), Money.compact(result.totalTaxes, symbol), L('On investment gains')],
    ],
    // Same order and colours as the lines on the chart.
    compared: compared.length === 0 ? [] : [
      { name, verdict: Wording.verdict(result, plan), colour: 'var(--series)' },
      ...compared.map((other) => ({ name: other.scenario.name, verdict: Wording.verdict(other.result, other.scenario.plan), colour: compareColour(other.slot) })),
    ],
    stress: stressPart,
    groups,
    tableHeader: ['Year', 'Age', 'Saved', 'Income', 'Spent', 'Tax', 'Growth', 'Cash', 'Invested', 'Total'].map((text) => L(text)),
    tableRows: result.years.map((row) => [String(row.year), String(row.age), cell(row.saved), cell(row.income), cell(row.spent),
      cell(row.taxes), cell(row.growth), cell(row.cashEnd), cell(row.investedEnd), cell(row.total)]),
    footnote: L("All amounts are in today's money. This is a simulation, not a forecast or financial advice."),
  };
}

// MARK: - Markdown

export function markdown(content) {
  const out = [];
  out.push(`# ${content.title}`, '', content.subtitle, '', `## ${content.headline}`, '', content.detail, '');
  for (const [label, value, note] of content.numbers) out.push(`- **${label}:** ${value} (${note})`);
  if (content.compared.length > 0) {
    out.push('', `## ${L('Scenarios')}`, '');
    for (const other of content.compared) out.push(`- **${other.name}:** ${other.verdict}`);
  }
  if (content.stress) {
    out.push('', `## ${content.stress.title}`, '', `**${content.stress.headline}**`, '', content.stress.detail, '');
    for (const [label, value] of content.stress.rows) out.push(`- ${label}: ${value}`);
  }
  for (const group of content.groups) {
    out.push('', `## ${group.title}`, '');
    for (const [label, value] of group.rows) out.push(`- ${label}: ${value}`);
  }
  out.push('', `## ${L('Year by year')}`, '');
  out.push('| ' + content.tableHeader.join(' | ') + ' |');
  out.push('|' + content.tableHeader.map((_, index) => (index < 2 ? ' --- ' : ' ---: ')).join('|') + '|');
  for (const row of content.tableRows) out.push('| ' + row.join(' | ') + ' |');
  out.push('', `_${content.footnote}_`, '');
  return out.join('\n');
}

/** Hands the Markdown file to the device: the share sheet on a phone, a download elsewhere. */
export async function saveMarkdown(content) {
  const name = `${content.fileName}.md`;
  const file = new File([markdown(content)], name, { type: 'text/markdown' });
  const onPhone = matchMedia('(pointer: coarse)').matches;
  if (onPhone && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: content.title }); return; } catch (error) {
      if (error.name === 'AbortError') return;   // the person changed their mind
    }
  }
  const link = h('a', { href: URL.createObjectURL(file), download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

// MARK: - PDF

/**
 * Lays the report out for paper and opens the device's own "Print" panel, where
 * "Save as PDF" writes the file. Nothing leaves the device and nothing extra is needed.
 */
export function printReport(content, chartData, fanData = null) {
  const page = document.getElementById('print-report');
  const onPaper = (svg) => { svg.removeAttribute('width'); svg.removeAttribute('height'); return svg; };   // takes the width of the paper
  const chart = onPaper(capitalChart(chartData, 680, 250)[0]);
  const stress = content.stress;
  const stressIcon = { good: 'good', warn: 'caution', critical: 'warning' };

  page.replaceChildren(...[
    h('h1', {}, content.title),
    h('p', { class: 'print-sub' }, content.subtitle),
    h('div', { class: `outcome ${content.lasts ? 'good' : 'critical'}` },
      icon(content.lasts ? 'good' : 'warning', 22),
      h('div', {}, h('p', { class: 'headline' }, content.headline), h('p', { class: 'detail' }, content.detail))),
    h('div', { class: 'print-numbers' }, content.numbers.map(([label, value, note]) => h('div', {},
      h('p', { class: 'print-label' }, label), h('p', { class: 'print-value' }, value), h('p', { class: 'print-label' }, note)))),
    content.compared.length > 0 && h('div', { class: 'print-numbers' }, content.compared.map((other) => h('div', {},
      h('p', { class: 'print-label' }, h('i', { style: `background:${other.colour}` }), other.name),
      h('p', { class: 'print-verdict' }, other.verdict)))),
    h('h2', {}, L('Capital by age')),
    h('div', { class: 'print-chart' }, chart),
    stress && h('div', { class: 'print-stress' },
      h('h2', {}, stress.title),
      h('div', { class: `outcome ${stress.level}` },
        icon(stressIcon[stress.level], 18),
        h('div', {}, h('p', { class: 'print-verdict' }, stress.headline), h('p', { class: 'print-label' }, stress.detail))),
      h('div', { class: 'print-stress-body' },
        h('div', {}, stress.rows.map(([label, value]) => h('p', { class: 'print-row' }, h('span', {}, label), h('span', {}, value)))),
        fanData && h('div', {},
          h('p', { class: 'print-label swatches' },
            h('span', {}, h('i', { class: 'swatch-line' }), stress.legend[0]),
            h('span', {}, h('i', { class: 'swatch-narrow' }), stress.legend[1]),
            h('span', {}, h('i', { class: 'swatch-wide' }), stress.legend[2])),
          h('div', { class: 'print-chart' }, onPaper(fanChart(fanData, 420, 190)[0]))))),
    h('div', { class: 'print-groups' }, content.groups.map((group) => h('div', { class: 'print-group' },
      h('h3', {}, group.title),
      group.rows.map(([label, value]) => h('p', { class: 'print-row' }, h('span', {}, label), h('span', {}, value)))))),
    h('h2', { class: 'print-break' }, L('Year by year')),
    h('table', {},
      h('thead', {}, h('tr', {}, content.tableHeader.map((text) => h('th', {}, text)))),
      h('tbody', {}, content.tableRows.map((row) => h('tr', {}, row.map((text) => h('td', {}, text)))))),
    h('p', { class: 'print-foot' }, content.footnote),
  ].filter(Boolean));

  // The PDF takes its name from the page title.
  const title = document.title;
  document.title = content.fileName;
  const restore = () => { document.title = title; page.replaceChildren(); removeEventListener('afterprint', restore); };
  addEventListener('afterprint', restore);
  window.print();
}
