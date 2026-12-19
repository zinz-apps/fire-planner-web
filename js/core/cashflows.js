// Money outside the monthly routine. Shapes, as the Mac app saves them:
//
// Pension      { id, name, monthly, start }            net per month, from `start` on
// ExtraItem    { id, name, amount, isIncome, date, repeatYears, hasEnd, end }
//              amount always positive; repeatYears 0 = once, otherwise every N years;
//              a repeating item runs to the end of the plan unless hasEnd stops it at `end`
// CapitalItem  { id, name, amount, available }         joins the cash on that month
//
// Web only (the Mac app does not have it yet): an ExtraItem that is income and a CapitalItem
// may carry `invest: true`. Then the money goes into investments instead of cash.
// Missing or false means cash, exactly as on the Mac.
//
// All amounts are in today's money.
import { ymIndex, ymAdd } from './yearmonth.js';
import { newId } from './plan.js';

export function newPension(name, monthly, start) {
  return { id: newId(), name, monthly, start };
}

export function newExtra(name, amount, isIncome, date, repeatYears = 0) {
  return { id: newId(), name, amount, isIncome, date, repeatYears, hasEnd: false, end: ymAdd(date, 12 * 20), invest: false };
}

export function newCapital(name, amount, available) {
  return { id: newId(), name, amount, available, invest: false };
}

/** Does this extra item happen in the month with this index? */
export function extraHappens(item, monthIndex) {
  const first = ymIndex(item.date);
  if (monthIndex < first) return false;
  if (!(item.repeatYears > 0)) return monthIndex === first;
  if (item.hasEnd && monthIndex > ymIndex(item.end)) return false;
  return (monthIndex - first) % (12 * item.repeatYears) === 0;
}
