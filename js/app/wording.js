// The sentences that say how the plan ends. Same wording as the Mac app (Report.swift).
import { L } from '../i18n/lang.js';
import * as Money from '../core/money.js';
import { ymIndex, ymName } from '../core/yearmonth.js';

export function headline(result, plan) {
  if (result.depletion) return L('Your capital lasts until age %lld', Math.trunc(result.depletion.age));
  return L('Capital at age %lld: %@', plan.endAge, Money.compact(result.finalCapital, plan.currency));
}

export function detail(result, plan) {
  if (!result.depletion) return L('Your money lasts for the whole plan.');
  const month = ymName(result.depletion.date, 'long');
  const missing = plan.endAge - Math.trunc(result.depletion.age);
  if (missing === 1) return L('It runs out in %@, 1 year before age %lld.', month, plan.endAge);
  return L('It runs out in %@, %lld years before age %lld.', month, missing, plan.endAge);
}

export function stopNote(result, plan, today) {
  if (result.capitalAtStop === null) {
    return ymIndex(plan.stopWork) <= ymIndex(today) ? L('Already stopped') : L('After the plan ends');
  }
  return L('%@ · age %lld', ymName(plan.stopWork, 'short', undefined, true), Math.trunc(result.stopAge));
}

/** "Lasts until age 79" or "€503k at age 100". */
export function verdict(result, plan) {
  if (result.depletion) return L('Lasts until age %lld', Math.trunc(result.depletion.age));
  return L('%@ at age %lld', Money.compact(result.finalCapital, plan.currency), plan.endAge);
}
