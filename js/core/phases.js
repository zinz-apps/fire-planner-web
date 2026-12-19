// A market phase: a stretch of months in which the markets do something different from
// the base "real return": a crash, a flat decade, a boom…
//
// Its percentage replaces the real return for those months (it is not added to it),
// is on top of inflation like the real return, and only touches investments.
//
// Shape: { id, start, end, percent, isTotal }. `end` is the last month, included.
// percent -0.30 = -30%. isTotal true: the change over the whole phase; false: per year.
import { ym, ymIndex, ymAdd } from './yearmonth.js';
import { newId } from './plan.js';

/** How many months it lasts. Zero or less means the dates are the wrong way round. */
export function phaseMonths(phase) {
  return ymIndex(phase.end) - ymIndex(phase.start) + 1;
}

function safePercent(phase) {
  return Math.max(phase.percent, -0.99);
}

/** The same phase expressed per year. */
export function phasePerYear(phase) {
  const months = phaseMonths(phase);
  if (!phase.isTotal || months <= 0) return safePercent(phase);
  return Math.pow(1 + safePercent(phase), 12 / months) - 1;
}

/** The same phase expressed as one change from its first to its last month. */
export function phaseInTotal(phase) {
  const months = phaseMonths(phase);
  if (phase.isTotal || months <= 0) return safePercent(phase);
  return Math.pow(1 + safePercent(phase), months / 12) - 1;
}

/** What investments are multiplied by each month: the change is spread evenly. */
export function phaseMonthlyFactor(phase) {
  return Math.pow(1 + phasePerYear(phase), 1 / 12);
}

/**
 * Phases that cannot be used, and why: a Map from phase id to 'endsBeforeItStarts' or
 * 'overlapsAnother'. The first phase in the list wins: a later one that overlaps it is left out.
 */
export function phaseProblems(plan) {
  const problems = new Map();
  const accepted = [];
  for (const phase of plan.phases) {
    const start = ymIndex(phase.start), end = ymIndex(phase.end);
    if (end - start + 1 <= 0) {
      problems.set(phase.id, 'endsBeforeItStarts');
    } else if (accepted.some((other) => other.start <= end && start <= other.end)) {
      problems.set(phase.id, 'overlapsAnother');
    } else {
      accepted.push({ start, end });
    }
  }
  return problems;
}

/** The phases the calculation really uses. */
export function usablePhases(plan) {
  const problems = phaseProblems(plan);
  return plan.phases.filter((phase) => !problems.has(phase.id));
}

/** A sensible new phase: one year long, right after the last one (or from next January). */
export function suggestedPhase(plan, today) {
  const usable = usablePhases(plan);
  let start = ym(today.year + 1, 1);
  if (usable.length > 0) {
    const last = usable.reduce((latest, phase) => (ymIndex(phase.end) > ymIndex(latest.end) ? phase : latest));
    start = ymAdd(last.end, 1);
  }
  return { id: newId(), start, end: ymAdd(start, 11), percent: -0.30, isTotal: true };
}
