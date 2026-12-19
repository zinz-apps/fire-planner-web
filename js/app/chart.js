// Capital by age: one line, with a marker for the day work stops and, if it happens,
// the day the money runs out. Move the pointer (or a finger) over it to read any month.
import { h, s } from './dom.js';
import { L } from '../i18n/lang.js';
import * as Money from '../core/money.js';
import { ymName } from '../core/yearmonth.js';

let watcher = null;

/** Draws into `host` and redraws whenever its width changes. data: { result, symbol }. */
export function drawChart(host, data) {
  watcher?.disconnect();
  let paintedWidth = -1;
  const paint = () => {
    const width = Math.floor(host.clientWidth);
    if (width < 80 || width === paintedWidth) return;   // hidden, or nothing changed
    paintedWidth = width;
    render(host, data, width);
  };
  watcher = new ResizeObserver(paint);
  watcher.observe(host);
  paint();
}

/** Round steps for the money axis: 1, 2, 2.5 or 5 times a power of ten. */
function niceStep(top, wanted) {
  const raw = top / wanted;
  const power = Math.pow(10, Math.floor(Math.log10(raw)));
  return [1, 2, 2.5, 5, 10].map((unit) => unit * power).find((step) => step >= raw);
}

function render(host, { result, symbol }, width) {
  const points = result.points;
  const height = Math.round(Math.min(340, Math.max(220, width * 0.5)));

  let peak = 0;
  for (const point of points) if (point.total > peak) peak = point.total;
  const top = peak > 0 ? peak * 1.08 : 1;

  const step = niceStep(top, height < 260 ? 4.5 : 5.5);
  const moneyTicks = [];
  for (let value = 0; value <= top; value += step) moneyTicks.push(value);
  const moneyLabels = moneyTicks.map((value) => Money.compact(value, symbol));

  const left = Math.ceil(Math.max(...moneyLabels.map((label) => label.length)) * 6.4 + 12);
  const right = 14, topGap = 26, bottom = 24;
  const plotWidth = width - left - right, plotHeight = height - topGap - bottom;
  const span = (result.endAge - result.startAge) || 1;
  const x = (age) => left + ((age - result.startAge) / span) * plotWidth;
  const y = (value) => topGap + plotHeight - (value / top) * plotHeight;
  const fixed = (number) => number.toFixed(1);

  const svg = s('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': L('Capital by age') });

  /** Text that never runs out of the drawing: its middle is pushed back inside. */
  const label = (text, centre, baseline, cssClass) => {
    const half = text.length * 3.1;
    const safe = Math.min(Math.max(centre, left + half), width - right - half);
    return s('text', { x: fixed(safe), y: fixed(baseline), 'text-anchor': 'middle', class: cssClass }, text);
  };

  // Market phases sit behind everything, each with its number at the top
  // (on alternating rows, so neighbours don't write over each other).
  result.phaseBands.forEach((band, index) => {
    const percent = band.phase.percent;
    const tint = percent < -0.0005 ? 'var(--critical)' : percent > 0.0005 ? 'var(--good)' : 'gray';
    const from = x(band.startAge), to = x(band.endAge);
    svg.append(
      s('rect', { x: fixed(from), y: topGap, width: fixed(Math.max(to - from, 1)), height: plotHeight, fill: tint, opacity: 0.13 }),
      label(Money.percentTidy(percent), (from + to) / 2, topGap + (index % 2 === 0 ? 13 : 26), 'chart-small'));
  });

  // Grid and axes.
  moneyTicks.forEach((value, index) => {
    svg.append(
      s('line', { x1: left, x2: width - right, y1: fixed(y(value)), y2: fixed(y(value)), class: 'chart-grid' }),
      s('text', { x: left - 8, y: fixed(y(value) + 4), 'text-anchor': 'end', class: 'chart-axis' }, moneyLabels[index]));
  });
  // A tick every 5 years for short plans, every 10 for long ones.
  const ageStep = span <= 35 ? 5 : 10;
  for (let age = Math.ceil(result.startAge / ageStep) * ageStep; age <= result.endAge; age += ageStep) {
    svg.append(
      s('line', { x1: fixed(x(age)), x2: fixed(x(age)), y1: topGap, y2: topGap + plotHeight, class: 'chart-grid' }),
      s('text', { x: fixed(x(age)), y: height - 6, 'text-anchor': 'middle', class: 'chart-axis' }, String(age)));
  }

  // The capital: a soft area with the line on top.
  let path = '';
  for (const point of points) path += `${path ? 'L' : 'M'}${fixed(x(point.age))} ${fixed(y(point.total))}`;
  svg.append(
    s('path', { d: `${path}L${fixed(x(result.endAge))} ${fixed(y(0))}L${fixed(x(result.startAge))} ${fixed(y(0))}Z`, class: 'chart-area' }),
    s('path', { d: path, class: 'chart-line' }));

  if (result.stopAge > result.startAge && result.stopAge < result.endAge) {
    const at = x(result.stopAge);
    svg.append(
      s('line', { x1: fixed(at), x2: fixed(at), y1: topGap, y2: topGap + plotHeight, class: 'chart-stop' }),
      label(L('Stop working · age %lld', Math.trunc(result.stopAge)), at, topGap - 9, 'chart-note'));
  }

  // Pensions starting and extra money moving: a shape each, on the line.
  for (const event of result.events) {
    const cx = x(event.age), cy = y(event.total);
    const shape = (size) => {
      if (event.kind === 'pension') return `M${cx} ${cy - size}L${cx + size} ${cy}L${cx} ${cy + size}L${cx - size} ${cy}Z`;
      if (event.kind === 'income') return `M${cx} ${cy - size}L${cx + size} ${cy + size * 0.8}L${cx - size} ${cy + size * 0.8}Z`;
      return `M${cx - size * 0.8} ${cy - size * 0.8}h${size * 1.6}v${size * 1.6}h${-size * 1.6}Z`;
    };
    svg.append(s('path', { d: shape(6.5), class: 'chart-halo' }), s('path', { d: shape(4.2), class: 'chart-mark' }));
  }

  if (result.depletion) {
    const at = x(result.depletion.age);
    const text = L('Runs out · age %lld', Math.trunc(result.depletion.age));
    const pill = label(text, at, y(0) - 15, 'chart-runs-out');
    const half = text.length * 3.3 + 8;
    svg.append(
      s('rect', { x: fixed(Number(pill.getAttribute('x')) - half), y: fixed(y(0) - 29), width: fixed(half * 2), height: 20, rx: 10, class: 'chart-pill' }),
      pill,
      s('circle', { cx: fixed(at), cy: fixed(y(0)), r: 5.5, class: 'chart-critical' }));
  }

  // What follows the pointer.
  const rule = s('line', { y1: topGap, y2: topGap + plotHeight, class: 'chart-rule' });
  const halo = s('circle', { r: 7, class: 'chart-halo' });
  const dot = s('circle', { r: 4.5, class: 'chart-dot' });
  const hover = s('g', { visibility: 'hidden' }, rule, halo, dot);
  const card = h('div', { class: 'hover-card', hidden: true });
  svg.append(hover);

  const show = (index) => {
    if (index === null) { hover.setAttribute('visibility', 'hidden'); card.hidden = true; return; }
    const point = points[index];
    const lineX = x(point.age);
    rule.setAttribute('x1', fixed(lineX)); rule.setAttribute('x2', fixed(lineX));
    for (const circle of [halo, dot]) { circle.setAttribute('cx', fixed(lineX)); circle.setAttribute('cy', fixed(y(point.total))); }
    hover.setAttribute('visibility', 'visible');

    const money = (value) => Money.full(value, symbol);
    const line = (name, value) => h('div', { class: 'hover-line' }, h('span', {}, name), h('span', { class: 'num' }, value));
    card.replaceChildren(
      h('div', { class: 'hover-when' }, L('Age %lld · %@', Math.trunc(point.age), ymName(point.date))),
      h('div', { class: 'hover-total' }, h('i', {}), h('span', { class: 'num' }, money(point.total))),
      line(L('Invested'), money(point.invested)),
      line(L('Cash'), money(point.cash)),
      // What happens around this month.
      result.events.filter((event) => Math.abs(event.index - point.id) <= 6).slice(0, 3).map((event) => line(event.name,
        event.kind === 'pension' ? L('%@ a month', money(event.amount)) : (event.kind === 'income' ? '+' : '-') + money(event.amount))));
    card.hidden = false;
    const cardWidth = Math.min(190, width - 16);
    card.style.width = `${cardWidth}px`;
    const wanted = lineX > left + plotWidth / 2 ? lineX - cardWidth - 12 : lineX + 12;
    card.style.left = `${Math.min(Math.max(wanted, 4), width - cardWidth - 4)}px`;
    card.style.top = `${topGap + 6}px`;
  };

  const indexAt = (event) => {
    const box = svg.getBoundingClientRect();
    const px = event.clientX - box.left, py = event.clientY - box.top;
    if (px < left - 4 || px > width - right + 4 || py < topGap - 4 || py > topGap + plotHeight + 4) return null;
    const months = Math.round(((px - left) / plotWidth) * span * 12);
    return Math.min(Math.max(months, 0), points.length - 1);
  };
  svg.addEventListener('pointermove', (event) => show(indexAt(event)));
  svg.addEventListener('pointerdown', (event) => show(indexAt(event)));
  // A mouse leaving hides the panel; after a finger lifts it stays, so it can be read.
  svg.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') show(null); });

  host.replaceChildren(svg, card);
}
