// The two charts. Capital by age: one line, a marker for the day work stops and, if it
// happens, the day the money runs out. The fan: where the capital could go in the stress test.
// Move the pointer (or a finger) over either to read any month.
import { h, s } from './dom.js';
import { L } from '../i18n/lang.js';
import * as Money from '../core/money.js';
import { ymName } from '../core/yearmonth.js';
import { phaseLabel } from './wording.js';

const fixed = (number) => number.toFixed(1);

/** Draws into `host` now and again whenever its width changes. */
function keepDrawn(host, render) {
  host.chartWatcher?.disconnect();
  let paintedWidth = -1;
  const paint = () => {
    const width = Math.floor(host.clientWidth);
    if (width < 80 || width === paintedWidth) return;   // hidden, or nothing changed
    paintedWidth = width;
    render(width);
  };
  host.chartWatcher = new ResizeObserver(paint);
  host.chartWatcher.observe(host);
  paint();
}

/** Round steps for the money axis: 1, 2, 2.5 or 5 times a power of ten. */
function niceStep(top, wanted) {
  const raw = top / wanted;
  const power = Math.pow(10, Math.floor(Math.log10(raw)));
  return [1, 2, 2.5, 5, 10].map((unit) => unit * power).find((step) => step >= raw);
}

/**
 * The empty chart both drawings start from: size, scales, grid, the two axes,
 * the "stop working" line, and the rule that follows the pointer.
 */
function frame(width, { startAge, endAge, peak, symbol, stopAge, title, tall }) {
  const height = tall ?? Math.round(Math.min(340, Math.max(220, width * 0.5)));
  const top = peak > 0 ? peak * 1.08 : 1;

  const step = niceStep(top, height < 260 ? 4.5 : 5.5);
  const moneyTicks = [];
  for (let value = 0; value <= top; value += step) moneyTicks.push(value);
  const moneyLabels = moneyTicks.map((value) => Money.compact(value, symbol));

  const left = Math.ceil(Math.max(...moneyLabels.map((label) => label.length)) * 6.4 + 12);
  const right = 14, topGap = 26, bottom = 24;
  const plotWidth = width - left - right, plotHeight = height - topGap - bottom;
  const span = (endAge - startAge) || 1;
  const x = (age) => left + ((age - startAge) / span) * plotWidth;
  const y = (value) => topGap + plotHeight - (value / top) * plotHeight;

  const svg = s('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': title });
  const back = s('g'), marks = s('g'), front = s('g');
  svg.append(back, marks, front);

  /** Text that never runs out of the drawing: its middle is pushed back inside. */
  const label = (text, centre, baseline, cssClass) => {
    const half = text.length * 3.1;
    const safe = Math.min(Math.max(centre, left + half), width - right - half);
    return s('text', { x: fixed(safe), y: fixed(baseline), 'text-anchor': 'middle', class: cssClass }, text);
  };

  moneyTicks.forEach((value, index) => {
    marks.append(
      s('line', { x1: left, x2: width - right, y1: fixed(y(value)), y2: fixed(y(value)), class: 'chart-grid' }),
      s('text', { x: left - 8, y: fixed(y(value) + 4), 'text-anchor': 'end', class: 'chart-axis' }, moneyLabels[index]));
  });
  // A tick every 5 years for short plans, every 10 for long ones.
  const ageStep = span <= 35 ? 5 : 10;
  for (let age = Math.ceil(startAge / ageStep) * ageStep; age <= endAge; age += ageStep) {
    marks.append(
      s('line', { x1: fixed(x(age)), x2: fixed(x(age)), y1: topGap, y2: topGap + plotHeight, class: 'chart-grid' }),
      s('text', { x: fixed(x(age)), y: height - 6, 'text-anchor': 'middle', class: 'chart-axis' }, String(age)));
  }

  if (stopAge > startAge && stopAge < endAge) {
    front.append(
      s('line', { x1: fixed(x(stopAge)), x2: fixed(x(stopAge)), y1: topGap, y2: topGap + plotHeight, class: 'chart-stop' }),
      label(L('Stop working · age %lld', Math.trunc(stopAge)), x(stopAge), topGap - 9, 'chart-note'));
  }

  // What follows the pointer.
  const rule = s('line', { y1: topGap, y2: topGap + plotHeight, class: 'chart-rule' });
  const halo = s('circle', { r: 7, class: 'chart-halo' });
  const dot = s('circle', { r: 4.5, class: 'chart-dot' });
  const hover = s('g', { visibility: 'hidden' }, rule, halo, dot);
  const card = h('div', { class: 'hover-card', hidden: true });

  /**
   * Makes the chart answer to pointer and finger. find(age) → what to show there:
   * { age, value, rows: [elements for the panel] }, or null.
   */
  const listen = (find) => {
    svg.append(hover);
    const show = (found) => {
      if (!found) { hover.setAttribute('visibility', 'hidden'); card.hidden = true; return; }
      const lineX = x(found.age);
      rule.setAttribute('x1', fixed(lineX)); rule.setAttribute('x2', fixed(lineX));
      for (const circle of [halo, dot]) { circle.setAttribute('cx', fixed(lineX)); circle.setAttribute('cy', fixed(y(found.value))); }
      hover.setAttribute('visibility', 'visible');
      card.replaceChildren(...found.rows);
      card.hidden = false;
      const cardWidth = Math.min(200, width - 16);
      card.style.width = `${cardWidth}px`;
      const wanted = lineX > left + plotWidth / 2 ? lineX - cardWidth - 12 : lineX + 12;
      card.style.left = `${Math.min(Math.max(wanted, 4), width - cardWidth - 4)}px`;
      card.style.top = `${topGap + 6}px`;
    };
    const at = (event) => {
      const box = svg.getBoundingClientRect();
      const px = event.clientX - box.left, py = event.clientY - box.top;
      if (px < left - 4 || px > width - right + 4 || py < topGap - 4 || py > topGap + plotHeight + 4) return null;
      return find(startAge + ((px - left) / plotWidth) * span);
    };
    svg.addEventListener('pointermove', (event) => show(at(event)));
    svg.addEventListener('pointerdown', (event) => show(at(event)));
    // A mouse leaving hides the panel; after a finger lifts it stays, so it can be read.
    svg.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') show(null); });
  };

  return { svg, card, back, marks, front, x, y, label, listen, left, right, topGap, plotWidth, plotHeight, width };
}

/** One line of the panel that follows the pointer. */
function hoverLine(name, value, colour = null, strong = false) {
  return h('div', { class: `hover-line ${strong ? 'strong' : ''}` },
    h('span', {}, colour && h('i', { style: `background:${colour}` }), name),
    h('span', { class: 'num' }, value));
}

/** The colour of a compared scenario: its place among the three comparison colours. */
export function compareColour(slot) {
  return `var(--compare-${slot % 3})`;
}

// MARK: - Capital by age

/**
 * data: { result, symbol, compared: [{ scenario, slot, result }], ownName }.
 * compared: saved scenarios drawn next to the plan on screen (just their line).
 */
export function drawChart(host, data) {
  keepDrawn(host, (width) => host.replaceChildren(...capitalChart(data, width)));
}

/** The drawing itself, at a given width: [the chart, the panel that follows the pointer]. */
export function capitalChart({ result, symbol, compared = [], ownName = '' }, width, tall) {
  const points = result.points;
  let peak = 0;
  for (const point of points) if (point.total > peak) peak = point.total;
  const others = compared.map((other) => ({
    ...other,
    points: other.result.points.filter((point) => point.age >= result.startAge && point.age <= result.endAge),
  }));
  for (const other of others) for (const point of other.points) if (point.total > peak) peak = point.total;

  const chart = frame(width, {
    startAge: result.startAge, endAge: result.endAge, peak, symbol, stopAge: result.stopAge, title: L('Capital by age'), tall,
  });
  const { x, y, label, topGap, plotHeight } = chart;

  // Market phases sit behind everything, each with its number at the top
  // (on alternating rows, so neighbours don't write over each other).
  result.phaseBands.forEach((band, index) => {
    const percent = band.phase.percent;
    const tint = percent < -0.0005 ? 'var(--critical)' : percent > 0.0005 ? 'var(--good)' : 'gray';
    const from = x(band.startAge), to = x(band.endAge);
    chart.back.append(
      s('rect', { x: fixed(from), y: topGap, width: fixed(Math.max(to - from, 1)), height: plotHeight, fill: tint, opacity: 0.13 }),
      label(Money.percentTidy(percent), (from + to) / 2, topGap + (index % 2 === 0 ? 13 : 26), 'chart-small'));
  });

  // The capital: a soft area with the line on top.
  const trace = (list) => list.map((point, index) => `${index ? 'L' : 'M'}${fixed(x(point.age))} ${fixed(y(point.total))}`).join('');
  const path = trace(points);
  chart.marks.append(
    s('path', { d: `${path}L${fixed(x(result.endAge))} ${fixed(y(0))}L${fixed(x(result.startAge))} ${fixed(y(0))}Z`, class: 'chart-area' }),
    s('path', { d: path, class: 'chart-line' }));

  // Compared scenarios: just their line, in their own colour.
  for (const other of others) {
    if (other.points.length > 1) chart.marks.append(s('path', { d: trace(other.points), class: 'chart-line', style: `stroke:${compareColour(other.slot)}` }));
  }

  // Pensions starting and extra money moving: a shape each, on the line.
  for (const event of result.events) {
    const cx = x(event.age), cy = y(event.total);
    const shape = (size) => {
      if (event.kind === 'pension') return `M${cx} ${cy - size}L${cx + size} ${cy}L${cx} ${cy + size}L${cx - size} ${cy}Z`;
      if (event.kind === 'income') return `M${cx} ${cy - size}L${cx + size} ${cy + size * 0.8}L${cx - size} ${cy + size * 0.8}Z`;
      return `M${cx - size * 0.8} ${cy - size * 0.8}h${size * 1.6}v${size * 1.6}h${-size * 1.6}Z`;
    };
    chart.front.append(s('path', { d: shape(6.5), class: 'chart-halo' }), s('path', { d: shape(4.2), class: 'chart-mark' }));
  }

  if (result.depletion) {
    const at = x(result.depletion.age);
    const text = L('Runs out · age %lld', Math.trunc(result.depletion.age));
    const pill = label(text, at, y(0) - 15, 'chart-runs-out');
    const half = text.length * 3.3 + 8;
    chart.front.append(
      s('rect', { x: fixed(Number(pill.getAttribute('x')) - half), y: fixed(y(0) - 29), width: fixed(half * 2), height: 20, rx: 10, class: 'chart-pill' }),
      pill,
      s('circle', { cx: fixed(at), cy: fixed(y(0)), r: 5.5, class: 'chart-critical' }));
  }

  const money = (value) => Money.full(value, symbol);
  chart.listen((age) => {
    const index = Math.min(Math.max(Math.round((age - result.startAge) * 12), 0), points.length - 1);
    const point = points[index];
    return {
      age: point.age,
      value: point.total,
      rows: [
        h('div', { class: 'hover-when' }, L('Age %lld · %@', Math.trunc(point.age), ymName(point.date))),
        h('div', { class: 'hover-total' }, h('i', {}), h('span', { class: 'num' }, money(point.total))),
        others.length > 0 && h('div', { class: 'hover-when' }, ownName),
        hoverLine(L('Invested'), money(point.invested)),
        hoverLine(L('Cash'), money(point.cash)),
        // The compared scenarios at the same age.
        ...others.map((other) => {
          const same = other.points.find((one) => Math.abs(one.age - point.age) < 0.05);
          return same && hoverLine(other.scenario.name, money(same.total), compareColour(other.slot));
        }),
        // What happens around this month.
        ...result.events.filter((event) => Math.abs(event.index - point.id) <= 6).slice(0, 3).map((event) => hoverLine(event.name,
          event.kind === 'pension' ? L('%@ a month', money(event.amount)) : (event.kind === 'income' ? '+' : '-') + money(event.amount))),
        ...result.phaseBands.filter((band) => band.startAge <= point.age && point.age < band.endAge).slice(0, 1)
          .map((band) => hoverLine(L('Market phase'), phaseLabel(band.phase))),
      ].filter(Boolean),
    };
  });

  return [chart.svg, chart.card];
}

// MARK: - The stress test's fan

/**
 * A wide band holding 8 cases in 10, a narrower one holding half, and the typical case as a line.
 * data: { stress (what monteCarlo() gives back), symbol, stopAge }.
 */
export function drawFan(host, data) {
  keepDrawn(host, (width) => host.replaceChildren(...fanChart(data, width)));
}

/** The drawing itself, at a given width: [the chart, the panel that follows the pointer]. */
export function fanChart({ stress, symbol, stopAge }, width, tall) {
  {
    const bands = stress.bands;
    let peak = 0;
    for (const band of bands) if (band.p90 > peak) peak = band.p90;
    const chart = frame(width, {
      startAge: stress.startAge, endAge: Math.max(stress.endAge, stress.startAge + 0.1), peak, symbol, stopAge,
      title: L('Where the capital could go'), tall,
    });
    const { x, y } = chart;

    const between = (low, high) => {
      let path = '';
      bands.forEach((band, index) => { path += `${index ? 'L' : 'M'}${fixed(x(band.age))} ${fixed(y(band[high]))}`; });
      for (let index = bands.length - 1; index >= 0; index--) path += `L${fixed(x(bands[index].age))} ${fixed(y(bands[index][low]))}`;
      return path + 'Z';
    };
    chart.marks.append(
      s('path', { d: between('p10', 'p90'), class: 'fan-wide' }),
      s('path', { d: between('p25', 'p75'), class: 'fan-narrow' }),
      s('path', { d: bands.map((band, index) => `${index ? 'L' : 'M'}${fixed(x(band.age))} ${fixed(y(band.p50))}`).join(''), class: 'chart-line' }));

    const money = (value) => Money.full(value, symbol);
    chart.listen((age) => {
      let band = bands[0];
      for (const one of bands) if (Math.abs(one.age - age) < Math.abs(band.age - age)) band = one;
      return {
        age: band.age,
        value: band.p50,
        rows: [
          h('div', { class: 'hover-when' }, L('Age %lld', Math.trunc(band.age))),
          hoverLine(L('Lucky case'), money(band.p90)),
          hoverLine(L('Typical case'), money(band.p50), null, true),
          hoverLine(L('Unlucky case'), money(band.p10)),
        ],
      };
    });

    return [chart.svg, chart.card];
  }
}
