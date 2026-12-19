// The calculation: walks month by month from today to the end age.
// A faithful copy of Simulator.swift in the Mac app: same steps, in the same order.
import { ymIndex, ymFromIndex } from './yearmonth.js';
import { usablePhases, phaseMonthlyFactor } from './phases.js';
import { extraHappens } from './cashflows.js';

/**
 * Everything is in today's money ("real" terms):
 * - investments grow by the real return, cash stays flat;
 * - while working, the monthly savings go into investments;
 * - after that, the monthly spending comes out of cash first, then investments;
 * - pensions, extra income and other capital land in cash (so what a pension
 *   leaves over piles up there); extra expenses are paid like spending;
 * - web only: extra income and other capital marked `invest` go into investments instead;
 * - selling investments costs tax on the gain part of what is sold.
 *
 * Tax is charged on gains as the tax office sees them (not inflation-adjusted),
 * so what was paid for the investments is worth a bit less every month.
 *
 * `returns`: for the stress test. What investments are multiplied by in each month, one
 * number per month; when given, it replaces both the real return and the market phases.
 *
 * Gives back:
 *   points      the capital at the start of each month: { id, date, age, cash, invested, total }
 *   years       one line per calendar year: { year, age, saved, income, spent, taxes, growth,
 *               shortfall, cashEnd, investedEnd, total }
 *   startAge, endAge, stopAge
 *   capitalAtStop   capital on the day work stops; null if that day is not in the simulation
 *   depletion       { date, age } of the first month the spending could not be paid, or null
 *   totalTaxes
 *   phaseBands      the market phases inside the simulation: { phase, startAge, endAge }
 *   events          marks for the chart: { id, kind: 'pension'|'income'|'expense', name, amount,
 *                   index, age, total }
 *   startCapital, finalCapital, isEmpty
 */
export function simulate(plan, today, returns = null) {
  const todayIndex = ymIndex(today);
  const birthIndex = ymIndex(plan.birth);
  const monthsLived = todayIndex - birthIndex;
  const totalMonths = Math.max(0, Math.trunc(plan.endAge) * 12 - monthsLived);
  const stopOffset = ymIndex(plan.stopWork) - todayIndex;

  const growthFactor = Math.pow(1 + Math.max(plan.realReturn, -0.99), 1 / 12);
  const basisFactor = Math.pow(1 + Math.max(plan.inflation, -0.99), -1 / 12);
  const taxRate = Math.min(Math.max(plan.taxRate, 0), 1);
  const savings = Math.max(plan.monthlySavings, 0);
  const spending = Math.max(plan.monthlySpending, 0);
  const laterSpending = Math.max(plan.laterSpending, 0);
  const laterFromIndex = ymIndex(plan.laterSpendingFrom);

  const phases = (returns ? [] : usablePhases(plan)).map((phase) => ({
    phase, start: ymIndex(phase.start), end: ymIndex(phase.end), factor: phaseMonthlyFactor(phase),
  }));
  const pensions = plan.pensions.map((pension) => ({ pension, start: ymIndex(pension.start) }));
  const capitals = plan.otherCapital.map((item) => ({ item, available: ymIndex(item.available) }));

  // Other capital that is already available simply counts as cash from the start.
  let cash = Math.max(plan.cash, 0);
  let already = 0;
  let alreadyInvested = 0;   // web only: other capital marked "invest this money"
  for (const { item, available } of capitals) {
    if (available > todayIndex) continue;
    if (item.invest) alreadyInvested += Math.max(item.amount, 0); else already += Math.max(item.amount, 0);
  }
  cash += already;

  let invested = Math.max(plan.invested, 0);
  if (alreadyInvested > 0) invested += alreadyInvested;
  // For tax, today's value is the starting point: only gains from now on are taxed.
  let basis = invested;

  const age = (month) => (monthsLived + month) / 12;

  const points = [{ id: 0, date: today, age: age(0), cash, invested, total: cash + invested }];
  const years = [];
  const events = [];
  let depletion = null;
  let row = null;

  for (let month = 0; month < totalMonths; month++) {
    const dateIndex = todayIndex + month;
    const date = ymFromIndex(dateIndex);
    if (!row || row.year !== date.year) {
      row = {
        year: date.year, age: date.year - plan.birth.year,
        saved: 0, income: 0, spent: 0, taxes: 0, growth: 0, shortfall: 0,
        cashEnd: 0, investedEnd: 0, total: 0,
      };
      years.push(row);
    }

    // 1. Money coming in goes to cash.
    const marks = [];
    let income = 0;
    let toInvest = 0;   // web only: money coming in that is marked "invest this money"
    for (const { pension, start } of pensions) {
      if (dateIndex >= start && pension.monthly > 0) {
        income += pension.monthly;
        if (dateIndex === start || (month === 0 && start < todayIndex)) {
          marks.push({ kind: 'pension', id: `${pension.id}`, name: pension.name, amount: pension.monthly });
        }
      }
    }
    for (const { item, available } of capitals) {
      if (available === dateIndex && month > 0 && item.amount > 0) {
        if (item.invest) toInvest += item.amount; else income += item.amount;
        marks.push({ kind: 'income', id: `${item.id}`, name: item.name, amount: item.amount });
      }
    }
    let extraSpending = 0;
    for (const item of plan.extras) {
      if (item.amount > 0 && extraHappens(item, dateIndex)) {
        if (!item.isIncome) extraSpending += item.amount;
        else if (item.invest) toInvest += item.amount;
        else income += item.amount;
        marks.push({
          kind: item.isIncome ? 'income' : 'expense', id: `${item.id}-${month}`, name: item.name, amount: item.amount,
        });
      }
    }
    cash += income;
    row.income += income;
    if (toInvest > 0) {
      // Bought today at today's price: like savings, only its later gains are taxed.
      invested += toInvest;
      basis += toInvest;
      row.income += toInvest;
    }

    // 2. While working, save.
    const working = month < stopOffset;
    if (working) {
      invested += savings;
      basis += savings;
      row.saved += savings;
    }

    // 3. Pay what is due this month: cash first.
    const usual = (plan.laterSpendingOn && dateIndex >= laterFromIndex) ? laterSpending : spending;
    let need = (working ? 0 : usual) + extraSpending;
    const fromCash = Math.min(cash, need);
    cash -= fromCash;
    need -= fromCash;
    row.spent += fromCash;

    if (need > 0 && invested > 0) {
      // Then sell investments. Only the gain part of a sale is taxed.
      const gainShare = Math.max(0, 1 - basis / invested);
      const keptPerUnitSold = 1 - taxRate * gainShare;
      const toSell = keptPerUnitSold > 0 ? need / keptPerUnitSold : Infinity;

      if (toSell <= invested) {
        basis -= basis * (toSell / invested);
        invested -= toSell;
        row.taxes += toSell - need;
        row.spent += need;
        need = 0;
      } else {
        // Not enough left: sell everything.
        const net = invested * keptPerUnitSold;
        row.taxes += invested - net;
        row.spent += net;
        need -= net;
        invested = 0;
        basis = 0;
      }
    }

    if (need > 0.005) {
      row.shortfall += need;
      if (!depletion) depletion = { date, age: age(month) };
    }

    // Inside a market phase its own return replaces the base one.
    let factor = growthFactor;
    if (returns) {
      factor = returns[month];
    } else {
      for (const phase of phases) {
        if (phase.start <= dateIndex && dateIndex <= phase.end) { factor = phase.factor; break; }
      }
    }
    const grown = invested * (factor - 1);
    invested += grown;
    basis *= basisFactor;
    row.growth += grown;

    row.cashEnd = cash;
    row.investedEnd = invested;
    row.total = cash + invested;

    points.push({
      id: month + 1, date: ymFromIndex(dateIndex + 1), age: age(month + 1), cash, invested, total: cash + invested,
    });

    for (const mark of marks) {
      events.push({ ...mark, index: month + 1, age: age(month + 1), total: cash + invested });
    }
  }

  let totalTaxes = 0;
  for (const year of years) totalTaxes += year.taxes;

  const phaseBands = [];
  for (const { phase, start, end } of phases) {
    const first = Math.max(start - todayIndex, 0);
    const last = Math.min(end - todayIndex + 1, totalMonths);
    if (first < last) phaseBands.push({ phase, startAge: age(first), endAge: age(last) });
  }

  return {
    points,
    years,
    startAge: age(0),
    endAge: age(totalMonths),
    stopAge: (ymIndex(plan.stopWork) - birthIndex) / 12,
    capitalAtStop: (stopOffset > 0 && stopOffset <= totalMonths) ? points[stopOffset].total : null,
    depletion,
    totalTaxes,
    phaseBands,
    events,
    startCapital: points[0].total,
    finalCapital: points[points.length - 1].total,
    // True when there is nothing to show (e.g. "plan until age" is below the current age).
    isEmpty: points.length < 2,
  };
}
