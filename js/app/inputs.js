// The "Your data" side: everything the user types in.
// Built once; `sync()` then keeps notes and formatted values up to date without
// touching the field the user is typing in.
import { h } from './dom.js';
import { L } from '../i18n/lang.js';
import * as Money from '../core/money.js';
import { Formats, numberFormat } from '../core/formats.js';
import { ymIndex, monthNames } from '../core/yearmonth.js';
import { currencies, nominalReturn } from '../core/plan.js';

/**
 * host: where to build. app: { plan (current plan), today, change(fn) } where change(fn)
 * edits the plan and redraws the results.
 */
export function buildInputs(host, app) {
  const syncers = [];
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
    const month = h('select', { class: 'field', 'aria-label': `${label}: ${L('Month')}` },
      names.map((name, index) => h('option', { value: index + 1 }, name)));
    const year = h('select', { class: 'field', 'aria-label': `${label}: ${L('Year')}` });
    const fillYears = () => {
      const current = get().year;
      const from = Math.min(firstYear, current), to = Math.max(lastYear, current);
      if (year.options.length === to - from + 1 && Number(year.options[0].value) === from) return;
      year.replaceChildren(...Array.from({ length: to - from + 1 }, (_, i) => h('option', { value: from + i }, String(from + i))));
    };
    month.addEventListener('change', () => app.change((p) => set(p, { year: get().year, month: Number(month.value) })));
    year.addEventListener('change', () => app.change((p) => set(p, { year: Number(year.value), month: get().month })));
    syncers.push(() => { fillYears(); month.value = get().month; year.value = get().year; });
    return h('div', { class: 'row' }, h('span', { class: 'row-label' }, label), h('span', { class: 'pair' }, month, year));
  }

  /** A whole number with − and + buttons. */
  function stepperRow(label, get, set, min, max) {
    const value = h('span', { class: 'stepper-value' });
    const button = (text, delta, name) => h('button', {
      type: 'button', class: 'stepper-button', 'aria-label': `${label} ${name}`,
      onclick: () => app.change((p) => set(p, Math.min(max, Math.max(min, get() + delta)))),
    }, text);
    const minus = button('−', -1, '−'), plus = button('+', 1, '+');
    syncers.push(() => { value.textContent = String(get()); minus.disabled = get() <= min; plus.disabled = get() >= max; });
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

  const laterRows = h('div', { class: 'rows nested' },
    monthYearRow(L('From'), () => plan().laterSpendingFrom, (p, v) => { p.laterSpendingFrom = v; }, futureYears),
    amountField(L('Then spend'), () => plan().laterSpending, (p, v) => { p.laterSpending = v; }));
  syncers.push(() => { laterRows.hidden = !plan().laterSpendingOn; });

  const currency = h('select', { class: 'field', 'aria-label': L('Currency') },
    currencies.map((symbol) => h('option', { value: symbol }, symbol)));
  currency.addEventListener('change', () => app.change((p) => { p.currency = currency.value; }));
  syncers.push(() => { currency.value = plan().currency; });

  host.replaceChildren(
    section(L('About you'), [
      monthYearRow(L('Born'), () => plan().birth, (p, v) => { p.birth = v; }, [today.year - 100, today.year]),
      monthYearRow(L('Stop working'), () => plan().stopWork, (p, v) => { p.stopWork = v; }, [today.year - 60, today.year + 80]),
      stepperRow(L('Plan until age'), () => plan().endAge, (p, v) => { p.endAge = v; }, 50, 120),
    ], aboutNote),

    section(L('What you have today'), [
      amountField(L('Invested'), () => plan().invested, (p, v) => { p.invested = v; }),
      amountField(L('Cash'), () => plan().cash, (p, v) => { p.cash = v; }),
    ], L("Cash is spent first and doesn't grow.")),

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

    section(L('Display'), [row(L('Currency'), currency)]),
  );

  const sync = () => { for (const one of syncers) one(); };
  sync();
  return { sync };
}
