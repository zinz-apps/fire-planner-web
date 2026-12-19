// Checks the web maths against the Mac app's own results (tests/golden.json).
// Used both from the command line (tests/run.sh) and from the page tests/index.html.
import { decodePlan, defaultPlan, nominalReturn } from '../js/core/plan.js';
import { simulate } from '../js/core/simulator.js';
import * as Book from '../js/core/scenarios.js';
import { monteCarlo } from '../js/core/montecarlo.js';
import { phaseMonths, phasePerYear, phaseInTotal, phaseProblems, suggestedPhase } from '../js/core/phases.js';
import * as Money from '../js/core/money.js';
import { ymName, monthNames } from '../js/core/yearmonth.js';

/** Numbers this close count as the same: a millionth of a cent on a million. */
const TOLERANCE = 1e-12;

class Group {
  constructor(name) {
    this.name = name;
    this.checks = 0;
    this.exact = 0;
    this.worst = 0;        // largest relative difference seen between two numbers
    this.failures = [];
  }

  get ok() { return this.failures.length === 0; }

  same(expected, actual, path) {
    if (Array.isArray(expected)) {
      if (!Array.isArray(actual) || actual.length !== expected.length) {
        return this.fail(path, `${expected.length} items`, Array.isArray(actual) ? `${actual.length} items` : actual);
      }
      expected.forEach((item, index) => this.same(item, actual[index], `${path}[${index}]`));
    } else if (expected !== null && typeof expected === 'object') {
      if (actual === null || typeof actual !== 'object') return this.fail(path, 'an object', actual);
      for (const key of Object.keys(expected)) this.same(expected[key], actual[key], `${path}.${key}`);
    } else if (typeof expected === 'number') {
      this.checks++;
      if (typeof actual !== 'number') return this.fail(path, expected, actual);
      if (Object.is(expected, actual) || expected === actual) { this.exact++; return; }
      const difference = Math.abs(expected - actual) / Math.max(1, Math.abs(expected));
      if (difference > this.worst) this.worst = difference;
      if (!(difference <= TOLERANCE)) this.fail(path, expected, actual);
    } else {
      this.checks++;
      if (expected === actual) this.exact++; else this.fail(path, expected, actual);
    }
  }

  fail(path, expected, actual) {
    this.failures.push(`${path}: Mac ${JSON.stringify(expected)} ≠ web ${JSON.stringify(actual)}`);
  }
}

function checkSimulation(one) {
  const group = new Group(`Plan: ${one.name}`);
  const plan = decodePlan(one.plan);
  const r = simulate(plan, one.today);
  group.same(one.result, {
    points: r.points.map((p) => [p.id, p.date, p.age, p.cash, p.invested]),
    years: r.years.map((y) => [y.year, y.age, y.saved, y.income, y.spent, y.taxes, y.growth, y.shortfall, y.cashEnd, y.investedEnd]),
    startAge: r.startAge, endAge: r.endAge, stopAge: r.stopAge,
    capitalAtStop: r.capitalAtStop,
    depletion: r.depletion,
    totalTaxes: r.totalTaxes,
    startCapital: r.startCapital, finalCapital: r.finalCapital, isEmpty: r.isEmpty,
    phaseBands: r.phaseBands.map((b) => ({ id: b.phase.id, startAge: b.startAge, endAge: b.endAge })),
    events: r.events,
  }, 'result');
  group.same(one.nominalReturn, nominalReturn(plan), 'nominalReturn');
  const problems = phaseProblems(plan);
  group.same(one.phases, plan.phases.map((phase) => ({
    id: phase.id, months: phaseMonths(phase), perYear: phasePerYear(phase), inTotal: phaseInTotal(phase),
    problem: problems.get(phase.id) ?? null,
  })), 'phases');
  group.same(one.suggestedPhase, suggestedPhase(plan, one.today), 'suggestedPhase');
  return group;
}

function checkMonteCarlo(one) {
  const group = new Group(`Stress test: ${one.name}`);
  const r = monteCarlo(decodePlan(one.plan), one.today, one.runs, one.seed);
  group.same(one.result, {
    runs: r.runs, successRate: r.successRate, startAge: r.startAge, endAge: r.endAge,
    unlucky: r.unlucky, typical: r.typical, lucky: r.lucky,
    bands: r.bands.map((b) => [b.id, b.age, b.p10, b.p25, b.p50, b.p75, b.p90]),
  }, 'result');
  return group;
}

const symbols = ['€', '$', 'CHF', 'kr'];

/** The three languages of the app in their home country: these must match on every browser. */
const mainLocales = ['en_US', 'it_IT', 'es_ES'];

function checkFormats(one) {
  const group = new Group(`Numbers and dates: ${one.locale}`);
  // Elsewhere each browser follows its own language tables (is September "Sep" or "Sept" in
  // British English?), so a difference there is worth knowing but is not an error of ours.
  group.soft = !mainLocales.includes(one.locale);
  const locale = one.locale;
  group.same(one.money, one.money.map(([value]) => [
    value, Money.plain(value, locale),
    ...symbols.map((symbol) => [Money.full(value, symbol, locale), Money.compact(value, symbol, locale)]),
  ]), 'money');
  group.same(one.percent, one.percent.map(([value]) => [
    value, Money.percent(value, 1, locale), Money.percent(value, 0, locale), Money.percentTidy(value, locale),
  ]), 'percent');
  group.same(one.parse, one.parse.map(([text]) => [text, Money.parse(text, locale), Money.parsePercent(text, locale)]), 'parse');
  group.same(one.months, one.months.map((_, index) => {
    const month = { year: 2031, month: index + 1 };
    return [ymName(month, 'short', locale), ymName(month, 'long', locale),
            ymName(month, 'short', locale, true), ymName(month, 'long', locale, true)];
  }), 'months');
  group.same(one.monthNames, monthNames(locale), 'monthNames');
  return group;
}

/**
 * "Invest this money" exists only on the web, so the Mac has no result to compare with.
 * Instead: things that must be true whatever the numbers.
 */
function checkInvestOption() {
  const group = new Group('Plan: web only, "invest this money"');
  const today = { year: 2026, month: 10 };
  const base = () => Object.assign(defaultPlan(), {
    birth: { year: 1975, month: 3 }, stopWork: { year: 2035, month: 6 }, endAge: 95,
    invested: 300_000, cash: 15_000, taxRate: 0.26, realReturn: 0.035, inflation: 0.02,
  });
  const totals = (plan) => simulate(plan, today).points.map((p) => [p.cash, p.invested]);
  const capital = (available, invest) => ({ id: 'C', name: 'c', amount: 80_000, available, invest });
  const extra = (date, invest) => ({
    id: 'E', name: 'e', amount: 80_000, isIncome: true, date, repeatYears: 0, hasEnd: false, end: date, invest,
  });
  const later = { year: 2040, month: 4 };

  // 1. Capital already there and invested = having had it in "Invested" all along.
  const had = base(); had.invested += 80_000;
  const got = base(); got.otherCapital = [capital({ year: 2020, month: 1 }, true)];
  group.same(totals(had), totals(got), 'already available');

  // 2. An invested extra income and an invested capital on the same date are the same thing.
  const asExtra = base(); asExtra.extras = [extra(later, true)];
  const asCapital = base(); asCapital.otherCapital = [capital(later, true)];
  group.same(totals(asCapital), totals(asExtra), 'income or capital');

  // 3. With markets flat and no tax it makes no difference where the money sits…
  const flat = (invest) => {
    const plan = Object.assign(base(), { realReturn: 0, inflation: 0, taxRate: 0 });
    plan.extras = [extra(later, invest)];
    return simulate(plan, today);
  };
  group.same(flat(false).points.map((p) => Math.round(p.total * 1e4)), flat(true).points.map((p) => Math.round(p.total * 1e4)), 'flat markets');
  // …but it does sit in investments, and shows as income of that year either way.
  const at = (later.year - today.year) * 12 + (later.month - today.month) + 1;
  // (that month's spending is then paid by selling, as the cash is not there: hence "nearly all")
  const moved = flat(true).points[at].invested - flat(false).points[at].invested;
  group.same(true, moved > 75_000 && moved <= 80_000, 'lands in invested');
  group.same(flat(false).years.map((y) => y.income), flat(true).years.map((y) => y.income), 'income column');

  // 4. With growing markets, investing it early leaves more at the end; an expense is never "invested".
  const grow = (invest) => { const plan = base(); plan.extras = [extra({ year: 2027, month: 1 }, invest)]; return simulate(plan, today); };
  group.same(true, grow(true).finalCapital > grow(false).finalCapital, 'investing early pays');
  const spend = (invest) => { const plan = base(); plan.extras = [{ ...extra(later, invest), isIncome: false }]; return totals(plan); };
  group.same(spend(false), spend(true), 'expenses ignore the option');
  return group;
}

/** The Mac app's own test of the scenario book, step by step. */
function checkScenarios() {
  const group = new Group('Plan: scenarios (the Mac test, replayed)');
  const yes = (what, name) => group.same(true, what, name);
  const book = Book.newBook();
  const plan = defaultPlan();
  plan.cash = 1_000;

  const base = Book.saveNew(book, 'Base', plan);
  yes(Book.currentScenario(book).name === 'Base' && !Book.isModified(book, plan), 'saved');
  plan.cash = 2_000;
  yes(Book.isModified(book, plan), 'modified');
  const rich = Book.saveNew(book, 'Rich', plan);                   // a new one: Base is untouched
  yes(Book.scenario(book, base).plan.cash === 1_000 && book.scenarios.length === 2, 'base untouched');
  plan.cash = 3_000;
  Book.updateCurrent(book, plan);                                  // updates Rich only
  yes(Book.scenario(book, rich).plan.cash === 3_000 && Book.scenario(book, base).plan.cash === 1_000, 'update');
  yes(Book.openScenario(book, base).cash === 1_000 && book.currentID === base, 'open');
  Book.rename(book, base, '  Basic ');
  yes(Book.scenario(book, base).name === 'Basic', 'rename');

  const extra = [1, 2].map((n) => Book.saveNew(book, `Extra ${n}`, plan));
  Book.toggleCompare(book, rich); Book.toggleCompare(book, extra[0]); Book.toggleCompare(book, extra[1]);
  yes(!Book.canToggleCompare(book, base), 'three at most');
  Book.toggleCompare(book, extra[0]);
  group.same([0, 2], Book.compared(book).map((one) => one.slot), 'the others keep their place');
  yes(Book.canToggleCompare(book, base), 'room again');

  // Closing and reopening the app keeps everything.
  group.same(JSON.parse(JSON.stringify(book)), Book.decodeBook(JSON.parse(JSON.stringify(book))), 'reopened');

  Book.deleteScenario(book, rich);
  yes(!Book.scenario(book, rich) && !Book.isCompared(book, rich) && book.scenarios.length === 3, 'delete');
  Book.deleteScenario(book, extra[1]);                             // it was the open one
  yes(book.currentID === null, 'no longer open');
  group.same('Scenario 3', Book.suggestedName(book, (n) => `Scenario ${n}`), 'suggested name');
  return group;
}

/** Runs every check. `report(group)` is called as each one finishes. */
export function runAll(golden, report = () => {}) {
  const groups = [];
  const run = (items, check) => {
    for (const item of items) {
      const started = Date.now();
      const group = check(item);
      group.ms = Date.now() - started;
      groups.push(group);
      report(group);
    }
  };
  run(golden.simulations, checkSimulation);
  run([null], checkInvestOption);
  run([null], checkScenarios);
  run(golden.formats, checkFormats);
  run(golden.monteCarlo, checkMonteCarlo);
  return groups;
}
