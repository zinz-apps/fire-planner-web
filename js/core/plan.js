// Everything the user types in. All money is in today's money.
// A plan is a plain object with exactly the fields the Mac app saves.
import { ym } from './yearmonth.js';

export const currencies = ['€', '$', '£', '¥', 'CHF', 'kr', '₹'];

/** The example plan: the same one the Mac app starts with. */
export function defaultPlan() {
  return {
    // About you
    birth: ym(1990, 1),
    stopWork: ym(2042, 1),
    endAge: 100,
    // What you have today
    invested: 200_000,
    cash: 20_000,
    // Saving and spending, per month
    monthlySavings: 1_500,
    monthlySpending: 2_200,
    // Optional: from `laterSpendingFrom` on, spend `laterSpending` a month instead.
    laterSpendingOn: false,
    laterSpendingFrom: ym(2060, 1),
    laterSpending: 1_800,
    // Tax on investment gains, 0.20 = 20%
    taxRate: 0.20,
    // Markets, per year. 0.04 = 4%
    realReturn: 0.04,
    inflation: 0.02,
    // How much markets swing in a year, for the stress test. 0.15 = 15%.
    volatility: 0.15,
    // Stretches of months where a different return replaces `realReturn`.
    phases: [],
    pensions: [],
    extras: [],
    otherCapital: [],
    currency: '€',
  };
}

/**
 * Reads a saved plan. Anything missing falls back to the default, so a plan saved
 * by an older version keeps working; fields the app no longer has are dropped.
 */
export function decodePlan(saved) {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return null;
  const plan = defaultPlan();
  for (const key of Object.keys(plan)) {
    if (saved[key] !== undefined && saved[key] !== null) plan[key] = saved[key];
  }
  return plan;
}

/** Return before taking inflation out. */
export function nominalReturn(plan) {
  return (1 + plan.realReturn) * (1 + plan.inflation) - 1;
}

/** A new identifier for a list item, written as the Mac app writes them. */
export function newId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID().toUpperCase();
  return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'
    .replace(/x/g, () => Math.floor(Math.random() * 16).toString(16)).toUpperCase();
}
