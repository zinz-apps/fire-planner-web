// Checks the web maths against the Mac app's own results (tests/golden.json).
// Used both from the command line (tests/run.sh) and from the page tests/index.html.
import { decodePlan, nominalReturn } from '../js/core/plan.js';
import { simulate } from '../js/core/simulator.js';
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
  run(golden.formats, checkFormats);
  run(golden.monteCarlo, checkMonteCarlo);
  return groups;
}
