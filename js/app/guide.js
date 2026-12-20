// The Guide: a panel that explains the app in six short parts, opened from the "?" in the top bar.
// Nothing comes from outside: the texts are in js/i18n/guide.js and the example is worked out
// by the app's own calculation, so its numbers are always the true ones.
import { h, icon } from './dom.js';
import { L, Lang } from '../i18n/lang.js';
import texts from '../i18n/guide.js';
import * as Money from '../core/money.js';
import { defaultPlan } from '../core/plan.js';
import { simulate } from '../core/simulator.js';
import { monteCarlo } from '../core/montecarlo.js';
import * as Wording from './wording.js';

/** A text of the Guide in the app's language; {0}, {1}… are replaced by the values. */
export function G(key, ...values) {
  const text = texts[Lang.code]?.[key] ?? texts.en[key];
  return typeof text === 'string' ? text.replace(/\{(\d)\}/g, (_, index) => String(values[index])) : text;
}

/** The example of part 5: round numbers, always in euros. */
function examplePlan(today) {
  const birth = { year: today.year - 40, month: today.month };
  const plan = Object.assign(defaultPlan(), {
    birth, stopWork: { year: birth.year + 60, month: birth.month }, endAge: 100,
    invested: 100_000, cash: 0, monthlySavings: 1_000, monthlySpending: 2_000, realReturn: 0.05, currency: '€',
  });
  plan.pensions = [{ id: 'guide-pension', name: '', monthly: 1_000, start: { year: birth.year + 67, month: birth.month } }];
  plan.extras = [{
    id: 'guide-car', name: '', amount: 10_000, isIncome: false, date: { year: today.year + 5, month: today.month },
    repeatYears: 10, hasEnd: false, end: { year: today.year + 100, month: 1 },
  }];
  return plan;
}

/** Writes the Guide (again, when the language changes). dialog: the <dialog> in the page. */
export function buildGuide(dialog, app) {
  const euro = (value) => Money.full(value, '€');
  const part = (title, ...body) => h('section', {}, h('h3', {}, title), body);
  const outcome = h('p', { class: 'guide-result' }, G('working'));
  const stressLine = h('p', { class: 'guide-result' });

  const close = h('button', { type: 'button', class: 'bin quiet', title: G('close'), 'aria-label': G('close'), onclick: () => dialog.close() }, icon('close', 20));
  const body = h('div', { class: 'sheet-body' },
    part(G('t1'), h('p', {}, G('p1'))),
    part(G('t2'), h('p', {}, G('p2', euro(2_000)))),
    part(G('t3'), h('p', {}, G('p3'))),
    part(G('t4'), h('ul', {}, G('b4').map(([name, text]) => h('li', {}, h('strong', {}, name), ': ', text)))),
    part(G('t5'),
      h('div', { class: 'card guide-example' },
        h('ul', {}, G('e').map((line) => h('li', {},
          line.replace(/\{(\d)\}/g, (_, index) => [euro(100_000), euro(1_000), Money.percent(0.05, 0), euro(2_000), euro(1_000), euro(10_000)][index])))),
        h('p', { class: 'guide-label' }, G('result')),
        outcome, stressLine),
      h('p', {}, G('chart')),
      h('p', {}, G('stress'))),
    part(G('t6'), h('p', {}, G('p6'))),
    h('p', { class: 'note guide-foot' }, L("All amounts are in today's money. This is a simulation, not a forecast or financial advice.")));

  dialog.replaceChildren(h('header', { class: 'sheet-head' }, h('h2', {}, G('button')), close), body);

  // The example's results are worked out the first time the Guide is opened.
  let worked = false;
  dialog.onclick = (event) => { if (event.target === dialog) dialog.close(); };   // a click outside closes it
  return {
    open() {
      dialog.showModal();
      body.scrollTop = 0;
      if (worked) return;
      worked = true;
      setTimeout(() => {
        const plan = examplePlan(app.today);
        const result = simulate(plan, app.today);
        outcome.textContent = `${Wording.headline(result, plan)}. ${Wording.detail(result, plan)}`;
        stressLine.textContent = `Monte Carlo: ${Wording.successHeadline(monteCarlo(plan, app.today, 1_000, 1), plan)}.`;
      }, 60);
    },
  };
}
