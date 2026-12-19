// Plans saved under a name, to reopen or compare later. Same rules as Scenarios.swift in the Mac app.
//
// A book is a plain object:
//   { scenarios: [{ id, name, plan }], currentID, compareSlots: [id|null, id|null, id|null] }
// currentID: the scenario the plan on screen was opened from or last saved to.
// compareSlots: three places on the chart. A scenario keeps its place (and so its colour) while ticked.
import { decodePlan, defaultPlan, newId } from './plan.js';

export const maxCompared = 3;

export function newBook() {
  return { scenarios: [], currentID: null, compareSlots: [null, null, null] };
}

/** Reads a saved book; anything odd in it is dropped rather than breaking the app. */
export function decodeBook(saved) {
  const book = newBook();
  if (!saved || !Array.isArray(saved.scenarios)) return book;
  for (const one of saved.scenarios) {
    const plan = decodePlan(one?.plan);
    if (plan && typeof one.id === 'string' && typeof one.name === 'string') book.scenarios.push({ id: one.id, name: one.name, plan });
  }
  const known = (id) => (book.scenarios.some((one) => one.id === id) ? id : null);
  book.currentID = known(saved.currentID);
  book.compareSlots = [0, 1, 2].map((slot) => known(saved.compareSlots?.[slot]));
  return book;
}

/** A plan of its own, sharing nothing with the one it was copied from. */
export function copyPlan(plan) {
  return decodePlan(JSON.parse(JSON.stringify(plan))) ?? defaultPlan();
}

/** The same plan always gives the same text, whatever order its fields were written in. */
function fingerprint(value) {
  if (Array.isArray(value)) return '[' + value.map(fingerprint).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort()
      .filter((key) => !(key === 'invest' && !value[key]))   // "don't invest" and "never asked" are the same
      .map((key) => JSON.stringify(key) + ':' + fingerprint(value[key])).join(',') + '}';
  }
  return JSON.stringify(value);
}

export function samePlan(a, b) {
  return fingerprint(a) === fingerprint(b);
}

export function currentScenario(book) {
  return book.scenarios.find((one) => one.id === book.currentID) ?? null;
}

export function scenario(book, id) {
  return book.scenarios.find((one) => one.id === id) ?? null;
}

/** True when the plan on screen has changes its scenario does not have yet. */
export function isModified(book, plan) {
  const current = currentScenario(book);
  return current ? !samePlan(current.plan, plan) : false;
}

/** "Scenario 3": a name not used yet. `make` turns a number into the translated "Scenario %d". */
export function suggestedName(book, make) {
  let number = book.scenarios.length + 1;
  while (book.scenarios.some((one) => one.name === make(number))) number += 1;
  return make(number);
}

/** Saves the plan as a new scenario and makes it the open one. Never touches the others. */
export function saveNew(book, name, plan) {
  const one = { id: newId(), name, plan: copyPlan(plan) };
  book.scenarios.push(one);
  book.currentID = one.id;
  return one.id;
}

/** Writes the plan over the open scenario. */
export function updateCurrent(book, plan) {
  const current = currentScenario(book);
  if (current) current.plan = copyPlan(plan);
}

/** Marks a scenario as the open one and hands back (a copy of) its plan. */
export function openScenario(book, id) {
  const one = scenario(book, id);
  if (!one) return null;
  book.currentID = id;
  return copyPlan(one.plan);
}

/** The plan on screen stops belonging to a scenario (the scenario itself is kept). */
export function closeCurrent(book) {
  book.currentID = null;
}

export function rename(book, id, name) {
  const trimmed = name.trim();
  const one = scenario(book, id);
  if (trimmed && one) one.name = trimmed;
}

/** Removes a scenario. The plan on screen stays; it just no longer belongs to a scenario. */
export function deleteScenario(book, id) {
  book.scenarios = book.scenarios.filter((one) => one.id !== id);
  if (book.currentID === id) book.currentID = null;
  book.compareSlots = book.compareSlots.map((slot) => (slot === id ? null : slot));
}

export function isCompared(book, id) {
  return book.compareSlots.includes(id);
}

/** False when three are already ticked and this is not one of them. */
export function canToggleCompare(book, id) {
  return isCompared(book, id) || book.compareSlots.includes(null);
}

export function toggleCompare(book, id) {
  const slot = book.compareSlots.indexOf(id);
  if (slot >= 0) {
    book.compareSlots[slot] = null;
  } else {
    const free = book.compareSlots.indexOf(null);
    if (free >= 0 && scenario(book, id)) book.compareSlots[free] = id;
  }
}

/** The ticked scenarios with their place on the chart (0, 1 or 2). */
export function compared(book) {
  const list = [];
  book.compareSlots.forEach((id, slot) => {
    const one = id && scenario(book, id);
    if (one) list.push({ slot, scenario: one });
  });
  return list;
}
