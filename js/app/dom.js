// A tiny helper to build page elements without writing HTML by hand.

/** h('button', { class: 'ghost', onclick: … }, 'Text', child…) */
export function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') element.className = value;
    else if (key.startsWith('on')) element.addEventListener(key.slice(2), value);
    else if (key in element && key !== 'list') element[key] = value;
    else element.setAttribute(key, value === true ? '' : value);
  }
  element.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return element;
}

const SVG = 'http://www.w3.org/2000/svg';

/** The same for drawings. */
export function s(tag, attributes = {}, ...children) {
  const element = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (value !== undefined && value !== null && value !== false) element.setAttribute(key, value);
  }
  element.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return element;
}

const line = { fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
const cut = { ...line, stroke: 'var(--card)' };

const icons = {
  good: () => [s('circle', { cx: 12, cy: 12, r: 10, fill: 'currentColor' }), s('path', { d: 'M7.5 12.5l3 3 6-6.5', ...cut })],
  warning: () => [
    s('path', { d: 'M12 4 21 19.500H3Z', fill: 'currentColor', stroke: 'currentColor', 'stroke-width': 3, 'stroke-linejoin': 'round' }),
    s('path', { d: 'M12 9.500v4.500', ...cut }), s('circle', { cx: 12, cy: 17, r: 1.200, fill: 'var(--card)' }),
  ],
  globe: () => [
    s('circle', { cx: 12, cy: 12, r: 9, ...line }), s('ellipse', { cx: 12, cy: 12, rx: 4, ry: 9, ...line }),
    s('path', { d: 'M3 12h18', ...line }),
  ],
  reset: () => [s('path', { d: 'M5 12a7 7 0 1 0 2.200-5.100', ...line }), s('path', { d: 'M4.500 4v4h4', ...line })],
  data: () => [s('path', { d: 'M5 7h14M5 12h14M5 17h9', ...line })],
  chart: () => [s('path', { d: 'M4 5v14h16', ...line }), s('path', { d: 'M8 15l3.500-4 3 2.500L19 8', ...line })],
  trash: () => [s('path', { d: 'M4 7h16M10 11v6M14 11v6M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12M9 7V4.500h6V7', ...line })],
  plus: () => [s('path', { d: 'M12 5v14M5 12h14', ...line })],
  // A softer warning: a circle instead of a triangle.
  caution: () => [s('circle', { cx: 12, cy: 12, r: 10, fill: 'currentColor' }), s('path', { d: 'M12 7v6', ...cut }), s('circle', { cx: 12, cy: 16.500, r: 1.200, fill: 'var(--card)' })],
  share: () => [s('path', { d: 'M12 15V4M8 7.500 12 3.500l4 4', ...line }), s('path', { d: 'M6 11H5v9h14v-9h-1', ...line })],
  pencil: () => [s('path', { d: 'M4 20l1-4L16 5l3 3L8 19Z', ...line })],
  check: () => [s('path', { d: 'M5 12.500l4.500 4.500L19 7', ...line })],
  dice: () => [
    s('rect', { x: 4, y: 4, width: 16, height: 16, rx: 3, ...line }),
    ...[[8.500, 8.500], [15.500, 8.500], [12, 12], [8.500, 15.500], [15.500, 15.500]].map(([cx, cy]) => s('circle', { cx, cy, r: 1.200, fill: 'currentColor' })),
  ],
  help: () => [s('circle', { cx: 12, cy: 12, r: 9, ...line }), s('path', { d: 'M9.500 9.700a2.500 2.500 0 1 1 3.700 2.200c-.800.500-1.200 1-1.200 1.800', ...line }), s('circle', { cx: 12, cy: 16.800, r: 1.100, fill: 'currentColor' })],
  close: () => [s('path', { d: 'M6 6l12 12M18 6 6 18', ...line })],
  chevron: () => [s('path', { d: 'M9 6l6 6-6 6', ...line })],
};

/** A small picture: 'good', 'warning', 'globe', 'reset', 'data', 'chart', 'trash', 'plus', 'chevron'. */
export function icon(name, size = 20) {
  return s('svg', { viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', class: `icon icon-${name}` }, icons[name]());
}
