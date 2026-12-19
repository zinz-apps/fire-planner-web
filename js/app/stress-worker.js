// Runs the stress test off the page's own thread, so sliders and scrolling stay smooth.
import { monteCarlo } from '../core/montecarlo.js';

self.onmessage = (event) => {
  const { id, plan, today, seed } = event.data;
  self.postMessage({ id, result: monteCarlo(plan, today, 1_000, seed) });
};
