// Asks for the stress test and remembers the last answer.
// The 1,000 cases are worked out in the background when the browser allows it.
import { monteCarlo } from '../core/montecarlo.js';

let worker = null;
let workerBroken = false;
let asked = 0;          // each request gets a number; only the latest answer is used
let timer = null;
let last = { key: null, result: null };

const keyOf = (plan, today, seed) => `${seed}|${today.year}-${today.month}|${JSON.stringify(plan)}`;

function background() {
  if (workerBroken) return null;
  if (!worker) {
    try {
      worker = new Worker(new URL('./stress-worker.js', import.meta.url), { type: 'module' });
      worker.onerror = () => { workerBroken = true; worker = null; };
    } catch {
      workerBroken = true;
    }
  }
  return worker;
}

/**
 * Works out the stress test for this plan and seed, then calls done(result).
 * Gives back true if the answer was already known (done has been called at once).
 */
export function requestStress(plan, today, seed, done) {
  const key = keyOf(plan, today, seed);
  clearTimeout(timer);
  const id = ++asked;
  if (last.key === key) { done(last.result); return true; }

  const copy = JSON.parse(JSON.stringify(plan));
  const finish = (result) => {
    if (id !== asked) return;      // a newer request is on its way
    last = { key, result };
    done(result);
  };
  // Wait a moment: while a slider is being dragged only the last position is worth computing.
  timer = setTimeout(() => {
    const helper = background();
    if (!helper) { finish(monteCarlo(copy, today, 1_000, String(seed))); return; }
    helper.onmessage = (event) => { if (event.data.id === id) finish(event.data.result); };
    helper.onerror = () => { workerBroken = true; worker = null; finish(monteCarlo(copy, today, 1_000, String(seed))); };
    helper.postMessage({ id, plan: copy, today, seed: String(seed) });
  }, 120);
  return false;
}

/** The same, at once (for the report): the 1,000 cases the Monte Carlo view is showing. */
export function stressNow(plan, today, seed) {
  const key = keyOf(plan, today, seed);
  if (last.key !== key) last = { key, result: monteCarlo(plan, today, 1_000, String(seed)) };
  return last.result;
}
