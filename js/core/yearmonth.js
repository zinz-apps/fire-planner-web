// A calendar month, e.g. March 2031: a plain { year, month } with month 1…12,
// the same shape the Mac app saves.
import { Formats, tag, dateFormat } from './formats.js';

export function ym(year, month) {
  return { year, month: Math.min(Math.max(month, 1), 12) };
}

/** Months counted from year 0. Makes date maths a simple subtraction. */
export function ymIndex(date) {
  return date.year * 12 + (date.month - 1);
}

export function ymFromIndex(index) {
  const year = Math.floor(index / 12);
  return { year, month: index - year * 12 + 1 };
}

export function ymAdd(date, months) {
  return ymFromIndex(ymIndex(date) + months);
}

export function ymCurrent(date = new Date()) {
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

/**
 * The month written the way the language writes it: "Mar 2031", "mar 2031", "marzo de 2031"…
 * style: 'short' or 'long'. startsLine: capitalise it as at the start of a line.
 */
export function ymName(date, style = 'short', locale = Formats.locale, startsLine = false) {
  const format = dateFormat(locale, {
    month: style === 'short' ? 'short' : 'long', year: 'numeric', timeZone: 'UTC', calendar: 'gregory',
  });
  const text = format.format(new Date(Date.UTC(date.year, date.month - 1, 15)));
  return startsLine ? capitalised(text, locale) : text;
}

/** The twelve short month names for a menu: "Jan", "Feb"… or "Gen", "Feb"… */
export function monthNames(locale = Formats.locale) {
  const format = dateFormat(locale, { month: 'short', timeZone: 'UTC', calendar: 'gregory' });
  return Array.from({ length: 12 }, (_, month) =>
    capitalised(format.format(new Date(Date.UTC(2001, month, 15))).toLocaleLowerCase(tag(locale)), locale));
}

function capitalised(text, locale) {
  const first = String.fromCodePoint(text.codePointAt(0) ?? 32);
  return first.toLocaleUpperCase(tag(locale)) + text.slice(first.length);
}
