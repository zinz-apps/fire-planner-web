// The stress test: the same plan lived through many different market histories.
// A faithful copy of MonteCarlo.swift in the Mac app, random numbers included,
// so the same "seed" draws the same histories on both.
import { ymIndex } from './yearmonth.js';
import { simulate } from './simulator.js';

/**
 * Runs the plan `runs` times, each with its own random market returns.
 *
 * Each month's return is drawn so that the average year grows by the plan's real return
 * and years differ from each other by about `plan.volatility`. With a volatility of zero
 * every history is the plan itself. Market phases typed in by hand are not used.
 *
 * `seed`: a whole number (or its digits as text, for very large ones). The same seed draws
 * the same histories again, so changing the plan shows the effect of the change, not new luck.
 *
 * Gives back:
 *   runs, successRate (share of histories in which the money never ran out, 0…1)
 *   bands     the spread of the capital every third month: { id, age, p10, p25, p50, p75, p90 }
 *   unlucky, typical, lucky    how the 10%, 50% and 90% history ended: { finalCapital, depletionAge }
 *   startAge, endAge
 */
export function monteCarlo(plan, today, runs = 1_000, seed = 1) {
  const monthsLived = ymIndex(today) - ymIndex(plan.birth);
  const months = Math.max(0, Math.trunc(plan.endAge) * 12 - monthsLived);
  const startAge = monthsLived / 12;
  if (!(months > 0 && runs > 0)) {
    const none = { finalCapital: 0, depletionAge: null };
    return { runs: 0, successRate: 0, bands: [], unlucky: none, typical: none, lucky: none, startAge, endAge: startAge };
  }

  // Yearly growth 1 + r with spread v, turned into the monthly bell curve that produces it.
  const growth = 1 + Math.max(plan.realReturn, -0.99);
  const spread = Math.max(plan.volatility, 0);
  const logVariance = Math.log(1 + (spread * spread) / (growth * growth));
  const monthlyMean = (Math.log(growth) - logVariance / 2) / 12;
  const monthlySpread = Math.sqrt(logVariance / 12);

  const random = new SeededRandom(seed);
  const totals = Array.from({ length: months + 1 }, () => new Float64Array(runs));   // per month, one value per history
  const endings = [];
  const returns = new Float64Array(months);

  for (let run = 0; run < runs; run++) {
    for (let month = 0; month < months; month++) {
      returns[month] = Math.exp(monthlyMean + monthlySpread * random.nextGaussian());
    }
    const result = simulate(plan, today, returns);
    for (let month = 0; month <= months; month++) totals[month][run] = result.points[month].total;
    endings.push({ depletedAt: result.depletion ? result.depletion.age : null, final: result.finalCapital });
  }

  // Every third month is plenty for a smooth fan; always keep the last one.
  const picked = [];
  for (let month = 0; month <= months; month += 3) picked.push(month);
  if (months % 3 !== 0) picked.push(months);

  const bands = picked.map((month) => {
    const sorted = totals[month].sort();
    const at = (share) => sorted[Math.min(sorted.length - 1, Math.trunc(share * sorted.length))];
    return { id: month, age: startAge + month / 12, p10: at(0.10), p25: at(0.25), p50: at(0.50), p75: at(0.75), p90: at(0.90) };
  });

  // From worst to best: running out early is worse than running out late,
  // and both are worse than ending with money left.
  const ranked = endings.slice().sort((a, b) => {
    if (a.depletedAt !== null && b.depletedAt !== null) return a.depletedAt - b.depletedAt;
    if (a.depletedAt !== null) return -1;
    if (b.depletedAt !== null) return 1;
    return a.final - b.final;
  });
  const ending = (share) => {
    const one = ranked[Math.min(ranked.length - 1, Math.trunc(share * ranked.length))];
    return { finalCapital: one.final, depletionAge: one.depletedAt };
  };

  return {
    runs,
    successRate: endings.filter((one) => one.depletedAt === null).length / runs,
    bands,
    unlucky: ending(0.10), typical: ending(0.50), lucky: ending(0.90),
    startAge, endAge: startAge + months / 12,
  };
}

/**
 * A source of random numbers that gives the same sequence for the same seed (SplitMix64).
 * The Mac works with 64-bit whole numbers; here each one is kept as two 32-bit halves.
 */
export class SeededRandom {
  constructor(seed) {
    const whole = BigInt.asUintN(64, BigInt(seed));
    this.hi = Number(whole >> 32n);
    this.lo = Number(whole & 0xFFFFFFFFn);
    this.spare = null;
    this.step();   // state = seed + 0x9E3779B97F4A7C15
  }

  /** state += 0x9E3779B97F4A7C15 */
  step() {
    const lo = (this.lo + 0x7F4A7C15) >>> 0;
    this.hi = (this.hi + 0x9E3779B9 + (lo < this.lo ? 1 : 0)) >>> 0;
    this.lo = lo;
  }

  /** A number strictly between 0 and 1. */
  nextUnit() {
    this.step();
    let hi = this.hi, lo = this.lo, t;

    // z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9
    t = (lo ^ ((lo >>> 30) | (hi << 2))) >>> 0; hi = (hi ^ (hi >>> 30)) >>> 0; lo = t;
    [hi, lo] = multiply(hi, lo, 0xBF58476D, 0x1CE4E5B9);
    // z = (z ^ (z >> 27)) * 0x94D049BB133111EB
    t = (lo ^ ((lo >>> 27) | (hi << 5))) >>> 0; hi = (hi ^ (hi >>> 27)) >>> 0; lo = t;
    [hi, lo] = multiply(hi, lo, 0x94D049BB, 0x133111EB);
    // z ^ (z >> 31)
    t = (lo ^ ((lo >>> 31) | (hi << 1))) >>> 0; hi = (hi ^ (hi >>> 31)) >>> 0; lo = t;

    // (top 53 bits + 0.5) / 2^53
    return (hi * 2097152 + (lo >>> 11) + 0.5) / 9007199254740992;
  }

  /** A draw from the bell curve (mean 0, spread 1), by Box–Muller. */
  nextGaussian() {
    if (this.spare !== null) {
      const spare = this.spare;
      this.spare = null;
      return spare;
    }
    const radius = Math.sqrt(-2 * Math.log(this.nextUnit()));
    const angle = 2 * Math.PI * this.nextUnit();
    this.spare = radius * Math.sin(angle);
    return radius * Math.cos(angle);
  }
}

/** The low 64 bits of a 64-bit multiplication, on 32-bit halves. */
function multiply(aHi, aLo, bHi, bLo) {
  const a0 = aLo & 0xFFFF, a1 = aLo >>> 16;
  const b0 = bLo & 0xFFFF, b1 = bLo >>> 16;
  const low = a0 * b0;
  const middle = a0 * b1 + a1 * b0 + (low >>> 16);
  const lo = ((((middle % 65536) << 16) >>> 0) + (low & 0xFFFF)) >>> 0;
  const carry = a1 * b1 + Math.floor(middle / 65536);
  const hi = (carry + Math.imul(aHi, bLo) + Math.imul(aLo, bHi)) >>> 0;
  return [hi, lo];
}
