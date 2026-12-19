// Remembers the plan between visits. Stays on this device; nothing goes online.
import { defaultPlan, decodePlan, currencies } from '../core/plan.js';
import { newBook, decodeBook } from '../core/scenarios.js';

const KEY = 'fire.plan';
const BOOK_KEY = 'fire.scenarios';

/** The money sign of a few countries, to start with the right one where we offer it. */
const symbolByRegion = {
  US: '$', CA: '$', AU: '$', NZ: '$', MX: '$', AR: '$', CL: '$', CO: '$', SG: '$', HK: '$',
  GB: '£', JP: '¥', CN: '¥', CH: 'CHF', LI: 'CHF', SE: 'kr', NO: 'kr', DK: 'kr', IS: 'kr', IN: '₹',
};

/** The example plan a first visit starts from. */
export function pristinePlan() {
  const plan = defaultPlan();
  const region = (navigator.language || '').split('-')[1]?.toUpperCase();
  const symbol = symbolByRegion[region];
  if (symbol && currencies.includes(symbol)) plan.currency = symbol;
  return plan;
}

export function loadPlan() {
  try {
    const saved = localStorage.getItem(KEY);
    return (saved && decodePlan(JSON.parse(saved))) || pristinePlan();
  } catch {
    return pristinePlan();
  }
}

export function savePlan(plan) {
  try { localStorage.setItem(KEY, JSON.stringify(plan)); } catch { /* private mode or full: carry on */ }
}

export function loadBook() {
  try {
    const saved = localStorage.getItem(BOOK_KEY);
    return saved ? decodeBook(JSON.parse(saved)) : newBook();
  } catch {
    return newBook();
  }
}

export function saveBook(book) {
  try { localStorage.setItem(BOOK_KEY, JSON.stringify(book)); } catch { /* as above */ }
}
