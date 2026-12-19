// The "Your data" side: everything the user types in.
// Built once; `sync()` then keeps notes and formatted values up to date without
// touching the field the user is typing in.
import { h, icon } from './dom.js';
import { L } from '../i18n/lang.js';
import * as Money from '../core/money.js';
import { Formats, numberFormat } from '../core/formats.js';
import { ym, ymIndex, monthNames } from '../core/yearmonth.js';
import { currencies, nominalReturn } from '../core/plan.js';
import { phaseMonths, phasePerYear, phaseInTotal, phaseProblems, suggestedPhase } from '../core/phases.js';
import { newPension, newExtra, newCapital } from '../core/cashflows.js';
import { buildScenarios } from './scenarios-view.js';

/** "1 month", "24 months" */
function phaseDuration(phase) {
  const months = phaseMonths(phase);
  return months === 1 ? L('1 month') : L('%lld months', months);
}

/**
 * host: where to build. app: { plan (current plan), today, change(fn) } where change(fn)
 * edits the plan and redraws the results.
 */
export function buildInputs(host, app) {
  // What keeps the fields up to date. A list of items swaps in its own while it builds its cards.
  const rootSyncers = [];
  let syncers = rootSyncers;
  const plan = () => app.plan;
  const today = app.today;
  const futureYears = [today.year - 1, today.year + 100];

  // MARK: the kinds of field

  /** A label on the left, a control on the right. */
  function row(label, control, extraClass = '') {
    return h('label', { class: `row ${extraClass}` }, h('span', { class: 'row-label' }, label), control);
  }

  /** A money field. Results update while typing; on leaving, it tidies itself up ("€250,000"). */
  function amountField(label, get, set) {
    const input = h('input', { type: 'text', inputMode: 'decimal', autocomplete: 'off', class: 'field amount', 'aria-label': label });
    const show = () => { input.value = Money.full(get(), plan().currency); };
    input.addEventListener('focus', () => {
      // While typing: just the number, easy to change on a phone keypad.
      const value = get();
      input.value = value === 0 ? '' : numberFormat(Formats.locale, { useGrouping: false, maximumFractionDigits: 2 }).format(value);
      input.select();
    });
    input.addEventListener('input', () => app.change((p) => set(p, Money.parse(input.value) ?? 0)));
    input.addEventListener('blur', show);
    input.addEventListener('keydown', (event) => { if (event.key === 'Enter') input.blur(); });
    syncers.push(() => { if (document.activeElement !== input) show(); });
    return row(label, input);
  }

  /** Picks a month and a year, e.g. "Jan 2040". */
  function monthYearRow(label, get, set, [firstYear, lastYear]) {
    const names = monthNames();
    const title = typeof label === 'function' ? label : () => label;   // a label may change with the item
    const name = h('span', { class: 'row-label' });
    const month = h('select', { class: 'field' }, names.map((text, index) => h('option', { value: index + 1 }, text)));
    const year = h('select', { class: 'field' });
    syncers.push(() => {
      name.textContent = title();
      month.setAttribute('aria-label', `${title()}: ${L('Month')}`);
      year.setAttribute('aria-label', `${title()}: ${L('Year')}`);
    });
    const fillYears = () => {
      const current = get().year;
      const from = Math.min(firstYear, current), to = Math.max(lastYear, current);
      if (year.options.length === to - from + 1 && Number(year.options[0].value) === from) return;
      year.replaceChildren(...Array.from({ length: to - from + 1 }, (_, i) => h('option', { value: from + i }, String(from + i))));
    };
    month.addEventListener('change', () => app.change((p) => set(p, { year: get().year, month: Number(month.value) })));
    year.addEventListener('change', () => app.change((p) => set(p, { year: Number(year.value), month: get().month })));
    syncers.push(() => { fillYears(); month.value = get().month; year.value = get().year; });
    return h('div', { class: 'row' }, name, h('span', { class: 'pair' }, month, year));
  }

  /** A whole number with − and + buttons. `format` can turn the number into words ("Every 2 years"). */
  function stepperRow(label, get, set, min, max, format = String) {
    const value = h('span', { class: 'stepper-value' });
    const button = (text, delta, name) => h('button', {
      type: 'button', class: 'stepper-button', 'aria-label': `${label} ${name}`,
      onclick: () => app.change((p) => set(p, Math.min(max, Math.max(min, get() + delta)))),
    }, text);
    const minus = button('−', -1, '−'), plus = button('+', 1, '+');
    syncers.push(() => { value.textContent = format(get()); minus.disabled = get() <= min; plus.disabled = get() >= max; });
    return h('div', { class: 'row' }, h('span', { class: 'row-label' }, label), h('span', { class: 'stepper' }, minus, value, plus));
  }

  /** A slider for a percentage, with its value on the right. Ends and step are in percent. */
  function percentSlider(label, get, set, min, max, step = 0.1, places = 1, help = null) {
    const shown = h('span', { class: 'slider-value' });
    const input = h('input', { type: 'range', min, max, step, 'aria-label': label });
    input.addEventListener('input', () => {
      const steps = Number(input.value) / step;
      app.change((p) => set(p, Math.sign(steps) * Math.round(Math.abs(steps)) * step / 100));
    });
    syncers.push(() => {
      shown.textContent = Money.percent(get(), places);
      if (document.activeElement !== input) input.value = get() * 100;
    });
    return h('div', { class: 'slider' },
      h('div', { class: 'slider-head' }, h('span', {}, label), shown),
      input,
      help && h('p', { class: 'hint' }, help));
  }

  function checkRow(label, get, set) {
    const input = h('input', { type: 'checkbox' });
    input.addEventListener('change', () => app.change((p) => set(p, input.checked)));
    syncers.push(() => { input.checked = get(); });
    return h('label', { class: 'row check' }, h('span', { class: 'row-label' }, label), input);
  }

  /** A name typed freely. */
  function nameField(get, set) {
    const input = h('input', { type: 'text', class: 'field name', autocomplete: 'off', placeholder: L('Name'), 'aria-label': L('Name') });
    input.addEventListener('input', () => app.change((p) => set(p, input.value)));
    input.addEventListener('keydown', (event) => { if (event.key === 'Enter') input.blur(); });
    syncers.push(() => { if (document.activeElement !== input) input.value = get(); });
    return h('div', { class: 'row' }, input);
  }

  /** A choice between two or three words, side by side. options: [[value, text], …] */
  function choiceRow(label, options, get, set) {
    const buttons = options.map(([value, text]) => h('button', {
      type: 'button', onclick: () => app.change((p) => set(p, value)),
    }, text));
    syncers.push(() => options.forEach(([value], index) => buttons[index].setAttribute('aria-pressed', String(get() === value))));
    return h('div', { class: 'row' }, h('span', { class: 'row-label' }, label),
      h('span', { class: 'choice', role: 'group', 'aria-label': label }, buttons));
  }

  /** A small box for typing a percentage, with a ± button (phone keypads have no minus). */
  function percentRow(label, get, set) {
    const clamp = (fraction) => Math.min(Math.max(fraction, -0.99), 10);
    const input = h('input', { type: 'text', inputMode: 'decimal', autocomplete: 'off', class: 'field percent', 'aria-label': L('Percent') });
    const show = () => { input.value = Money.percentTidy(get()); };
    input.addEventListener('focus', () => {
      input.value = numberFormat(Formats.locale, { useGrouping: false, maximumFractionDigits: 2 }).format(get() * 100);
      input.select();
    });
    input.addEventListener('input', () => {
      const typed = Money.parsePercent(input.value);
      if (typed !== null) app.change((p) => set(p, clamp(typed)));
    });
    input.addEventListener('blur', show);
    input.addEventListener('keydown', (event) => { if (event.key === 'Enter') input.blur(); });
    const flip = h('button', {
      type: 'button', class: 'stepper-button', 'aria-label': '±',
      onclick: () => app.change((p) => set(p, clamp(-get()))),
    }, '±');
    syncers.push(() => { if (document.activeElement !== input) show(); });
    return h('div', { class: 'row' }, h('span', { class: 'row-label' }, label), h('span', { class: 'pair' }, flip, input));
  }

  /** The last row of every list item: a short note on the left, the bin on the right. */
  function removeRow(note, removeLabel, remove) {
    const text = h('span', { class: 'row-note' });
    syncers.push(() => {
      const { words, warning } = note();
      text.className = `row-note ${warning ? 'warning' : ''}`;
      text.replaceChildren(warning ? icon('warning', 16) : '', words);
    });
    return h('div', { class: 'row' }, text,
      h('button', { type: 'button', class: 'bin', title: removeLabel, 'aria-label': removeLabel, onclick: remove }, icon('trash', 20)));
  }

  /**
   * A list of things the user adds one by one: a card each, then the "add" button.
   * items: () => the list in the plan. editor(item, remove) gives the rows of one card.
   */
  function listSection(title, addLabel, footer, items, makeNew, editor) {
    const cards = h('div', { class: 'cards' });
    let ownSyncers = [];
    // Rebuilt whenever the list holds different items (also the same ones reopened from a scenario).
    let built = null;
    const changed = () => !built || built.length !== items().length || items().some((item, index) => item !== built[index]);
    const build = () => {
      const outer = syncers;
      syncers = ownSyncers = [];
      cards.replaceChildren(...items().map((item) => h('div', { class: 'card rows' },
        editor(item, () => app.change(() => { items().splice(items().indexOf(item), 1); })))));
      syncers = outer;
      built = items().slice();
    };
    rootSyncers.push(() => {
      if (changed()) build();
      for (const one of ownSyncers) one();
    });
    return h('section', { class: 'group' },
      h('h2', {}, title),
      cards,
      h('button', { type: 'button', class: 'card add', onclick: () => app.change(() => { items().push(makeNew()); }) },
        icon('plus', 18), h('span', {}, addLabel)),
      h('p', { class: 'note' }, footer));
  }

  /** Rows that only show while something is true. */
  function onlyWhen(condition, ...rows) {
    const box = h('div', { class: 'rows nested' }, rows);
    syncers.push(() => { box.hidden = !condition(); });
    return box;
  }

  /** A titled group of fields with a short explanation underneath. */
  function section(title, rows, note = null) {
    const footer = note && h('p', { class: 'note' });
    if (footer) syncers.push(() => { footer.textContent = typeof note === 'function' ? note() : note; });
    return h('section', { class: 'group' }, h('h2', {}, title), h('div', { class: 'card rows' }, rows), footer);
  }

  // MARK: the form

  const aboutNote = () => {
    const p = plan();
    const ageNow = Math.trunc((ymIndex(today) - ymIndex(p.birth)) / 12);
    const stopAge = Math.trunc((ymIndex(p.stopWork) - ymIndex(p.birth)) / 12);
    const yearsToStop = Math.trunc((ymIndex(p.stopWork) - ymIndex(today) + 11) / 12);
    if (ymIndex(today) - ymIndex(p.birth) < 0) return L('The birth date is in the future.');
    if (ymIndex(p.stopWork) <= ymIndex(today)) return L('You are %lld and have already stopped working.', ageNow);
    if (yearsToStop <= 1) return L('You are %lld and would stop working at %lld, in about a year.', ageNow, stopAge);
    return L('You are %lld and would stop working at %lld, in about %lld years.', ageNow, stopAge, yearsToStop);
  };

  const laterRows = onlyWhen(() => plan().laterSpendingOn,
    monthYearRow(L('From'), () => plan().laterSpendingFrom, (p, v) => { p.laterSpendingFrom = v; }, futureYears),
    amountField(L('Then spend'), () => plan().laterSpending, (p, v) => { p.laterSpending = v; }));

  const ageAt = (date) => Math.trunc((ymIndex(date) - ymIndex(plan().birth)) / 12);

  const capitalSection = listSection(L('Other capital'), L('Add capital'),
    L('Money you will get at a known date, like the sale of a home.'),
    () => plan().otherCapital,
    () => newCapital(L('Other capital'), 50_000, ym(today.year + 5, 1)),
    (item, remove) => [
      nameField(() => item.name, (p, v) => { item.name = v; }),
      amountField(L('Amount'), () => item.amount, (p, v) => { item.amount = v; }),
      monthYearRow(L('Available from'), () => item.available, (p, v) => { item.available = v; }, futureYears),
      checkRow(L('Invest this money'), () => !!item.invest, (p, v) => { item.invest = v; }),
      removeRow(() => {
        const already = ymIndex(item.available) <= ymIndex(today);
        if (item.invest) {
          return { words: already ? L('Already available: counted as invested today.') : L('Joins your investments on that date.') };
        }
        return { words: already ? L('Already available: counted as cash today.') : L('Joins your cash on that date.') };
      }, L('Remove'), remove),
    ]);

  // One card per market phase: from, to, how much, and a line that says the same
  // thing the other way round (per year ↔ in total).
  const phaseSection = listSection(L('Market phases'), L('Add phase'),
    L('A crash, a flat decade, a boom: during a phase its return replaces Real return. It is also on top of inflation, and only affects what is invested.'),
    () => plan().phases,
    () => suggestedPhase(plan(), today),
    (phase, remove) => [
      monthYearRow(L('From'), () => phase.start, (p, v) => { phase.start = v; }, futureYears),
      monthYearRow(L('To'), () => phase.end, (p, v) => { phase.end = v; }, futureYears),
      percentRow(L('Return'), () => phase.percent, (p, v) => { phase.percent = v; }),
      choiceRow(L('Return is'), [[true, L('Total')], [false, L('Per year')]], () => phase.isTotal, (p, v) => { phase.isTotal = v; }),
      removeRow(() => {
        const problem = phaseProblems(plan()).get(phase.id);
        if (problem === 'overlapsAnother') return { words: L('Overlaps another phase, so it is not used.'), warning: true };
        if (problem === 'endsBeforeItStarts') return { words: L('Ends before it starts, so it is not used.'), warning: true };
        // For anything other than exactly one year, total and per-year differ: show both.
        if (phaseMonths(phase) === 12) return { words: phaseDuration(phase) };
        return {
          words: phase.isTotal
            ? L('Same as %@ per year · %@', Money.percentTidy(phasePerYear(phase)), phaseDuration(phase))
            : L('Same as %@ in total · %@', Money.percentTidy(phaseInTotal(phase)), phaseDuration(phase)),
        };
      }, L('Remove phase'), remove),
    ]);

  const pensionSection = listSection(L('Pensions'), L('Add pension'),
    L("Net amounts in today's money. If a pension pays more than you spend, the rest goes to cash."),
    () => plan().pensions,
    () => newPension(L('Pension'), 1_000, ym(plan().birth.year + 67, plan().birth.month)),
    (pension, remove) => [
      nameField(() => pension.name, (p, v) => { pension.name = v; }),
      amountField(L('Net per month'), () => pension.monthly, (p, v) => { pension.monthly = v; }),
      monthYearRow(L('Starts'), () => pension.start, (p, v) => { pension.start = v; }, futureYears),
      removeRow(() => ({ words: L('From age %lld', ageAt(pension.start)) }), L('Remove'), remove),
    ]);

  const repeatText = (years) => (years === 0 ? L('Never') : years === 1 ? L('Every year') : L('Every %lld years', years));

  const extraSection = listSection(L('Extra income and expenses'), L('Add item'),
    L('A new car every 10 years, an inheritance, redoing the roof. Income goes to cash; expenses are paid from cash first, then from investments.'),
    () => plan().extras,
    () => newExtra(L('New item'), 10_000, false, ym(today.year + 5, 1)),
    (item, remove) => [
      nameField(() => item.name, (p, v) => { item.name = v; }),
      choiceRow(L('Kind'), [[false, L('Expense')], [true, L('Income')]], () => item.isIncome, (p, v) => { item.isIncome = v; }),
      amountField(L('Amount'), () => item.amount, (p, v) => { item.amount = v; }),
      monthYearRow(() => (item.repeatYears > 0 ? L('First time') : L('When')), () => item.date, (p, v) => { item.date = v; }, futureYears),
      stepperRow(L('Repeats'), () => item.repeatYears, (p, v) => { item.repeatYears = v; }, 0, 50, repeatText),
      onlyWhen(() => item.repeatYears > 0,
        checkRow(L('Stops at a date'), () => item.hasEnd, (p, v) => { item.hasEnd = v; }),
        onlyWhen(() => item.hasEnd,
          monthYearRow(L('Last time by'), () => item.end, (p, v) => { item.end = v; }, futureYears))),
      onlyWhen(() => item.isIncome,
        checkRow(L('Invest this money'), () => !!item.invest, (p, v) => { item.invest = v; })),
      removeRow(() => ({
        words: L('From age %lld', ageAt(item.date))
          + (item.isIncome && item.invest ? ' · ' + L('Goes into your investments instead of cash.') : ''),
      }), L('Remove'), remove),
    ]);

  const currency = h('select', { class: 'field', 'aria-label': L('Currency') },
    currencies.map((symbol) => h('option', { value: symbol }, symbol)));
  currency.addEventListener('change', () => app.change((p) => { p.currency = currency.value; }));
  syncers.push(() => { currency.value = plan().currency; });

  const scenarioHost = h('div');
  const scenarios = buildScenarios(scenarioHost, app);
  rootSyncers.push(() => scenarios.sync());

  host.replaceChildren(
    scenarioHost,

    section(L('About you'), [
      monthYearRow(L('Born'), () => plan().birth, (p, v) => { p.birth = v; }, [today.year - 100, today.year]),
      monthYearRow(L('Stop working'), () => plan().stopWork, (p, v) => { p.stopWork = v; }, [today.year - 60, today.year + 80]),
      stepperRow(L('Plan until age'), () => plan().endAge, (p, v) => { p.endAge = v; }, 50, 120),
    ], aboutNote),

    section(L('What you have today'), [
      amountField(L('Invested'), () => plan().invested, (p, v) => { p.invested = v; }),
      amountField(L('Cash'), () => plan().cash, (p, v) => { p.cash = v; }),
    ], L("Cash is spent first and doesn't grow.")),

    capitalSection,

    section(L('Each month'), [
      amountField(L('Saved while working'), () => plan().monthlySavings, (p, v) => { p.monthlySavings = v; }),
      amountField(L('Spent after you stop'), () => plan().monthlySpending, (p, v) => { p.monthlySpending = v; }),
      checkRow(L('Change spending later'), () => plan().laterSpendingOn, (p, v) => { p.laterSpendingOn = v; }),
      laterRows,
    ], L("In today's money. Both rise with inflation.")),

    section(L('Assumptions, per year'), [
      percentSlider(L('Real return'), () => plan().realReturn, (p, v) => { p.realReturn = v; }, -2, 10, 0.1, 1,
        L('How much your investments grow each year on top of inflation.')),
      percentSlider(L('Inflation'), () => plan().inflation, (p, v) => { p.inflation = v; }, 0, 10),
      percentSlider(L('Tax on gains'), () => plan().taxRate, (p, v) => { p.taxRate = v; }, 0, 50, 1, 0,
        L("Paid on the profit part of the investments you sell. Set it to 0% if it doesn't apply to you.")),
    ], () => L('Real return is growth on top of inflation: %@ before inflation.', Money.percent(nominalReturn(plan())))),

    phaseSection,
    pensionSection,
    extraSection,

    section(L('Display'), [row(L('Currency'), currency)]),
  );

  const sync = () => { for (const one of rootSyncers) one(); };
  sync();
  return { sync };
}
