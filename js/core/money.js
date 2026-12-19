// Turns numbers into text and back, the way the language and region write them:
// "€1,234,567" in English, "1.234.567 €" in Italian. Same rules as the Mac app.
import { Formats, numberFormat } from './formats.js';

const GAP = '\u00A0';   // a space that never breaks the line

/** Halves go away from zero, as on the Mac (2.5 → 3, -2.5 → -3). */
function rounded(value) {
  return Math.sign(value) * Math.round(Math.abs(value));
}

/** No decimals unless needed, up to `places`; exact halves go to the even digit, as on the Mac. */
function decimals(value, places, locale) {
  return numberFormat(locale, { minimumFractionDigits: 0, maximumFractionDigits: places, roundingMode: 'halfEven' })
    .format(value);
}

/** "1,234,567" */
export function plain(value, locale = Formats.locale) {
  const whole = rounded(value);
  return (whole < 0 ? '-' : '') + decimals(Math.abs(whole), 0, locale);
}

/** "€1,234,567" */
export function full(value, symbol, locale = Formats.locale) {
  const whole = rounded(value);
  return attach(symbol, plain(Math.abs(whole), locale), whole < 0, locale);
}

/** "€950", "€9.5k", "€650k", "€1.25M" */
export function compact(value, symbol, locale = Formats.locale) {
  const size = Math.abs(value);
  let body;
  if (size < 999.5) body = decimals(size, 0, locale);
  else if (size < 9_950) body = decimals(size / 1_000, 1, locale) + 'k';
  else if (size < 999_500) body = decimals(size / 1_000, 0, locale) + 'k';
  else if (size < 999_500_000) body = decimals(size / 1_000_000, size < 9_995_000 ? 2 : 1, locale) + 'M';
  else body = decimals(size / 1_000_000_000, 2, locale) + 'B';
  return attach(symbol, body, value < 0 && size >= 0.5, locale);
}

/** "4.0%" for 0.04 */
export function percent(fraction, places = 1, locale = Formats.locale) {
  const tidy = Math.abs(fraction) < 0.000005 ? 0 : fraction;   // avoid "-0.0%"
  return numberFormat(locale, {
    style: 'percent', minimumFractionDigits: places, maximumFractionDigits: places, roundingMode: 'halfEven',
  }).format(tidy);
}

/** "-30%", "4.5%": no decimals unless they are needed. */
export function percentTidy(fraction, locale = Formats.locale) {
  const tidy = Math.abs(fraction) < 0.0005 ? 0 : fraction;
  return numberFormat(locale, {
    style: 'percent', minimumFractionDigits: 0, maximumFractionDigits: 1, roundingMode: 'halfEven',
  }).format(tidy);
}

/** Reads a typed percentage ("-30", "4,5 %") into a fraction (-0.30, 0.045). Null if unreadable. */
export function parsePercent(text, locale = Formats.locale) {
  const size = parse(text, locale);
  if (size === null) return null;
  const negative = text.includes('-') || text.includes('−');
  return (negative ? -size : size) / 100;
}

/**
 * Reads a typed amount. Keeps the digits and the decimal mark of the language;
 * ignores currency symbols, spaces and thousands separators. Null if unreadable.
 */
export function parse(text, locale = Formats.locale) {
  const decimalMark = numberFormat(locale, { minimumFractionDigits: 1 })
    .formatToParts(1.5).find((part) => part.type === 'decimal')?.value ?? '.';
  let cleaned = '';
  for (const character of text) {
    if (character >= '0' && character <= '9') cleaned += character;
    else if (character === decimalMark) cleaned += '.';
  }
  if (!/^(\d+\.?\d*|\.\d+)$/.test(cleaned)) return null;
  return Number(cleaned);
}

/** English puts the symbol first ("€100"), Italian and Spanish last ("100 €"). */
function attach(symbol, body, negative, locale) {
  const sign = negative ? '-' : '';
  if (symbolComesLast(locale)) return sign + body + GAP + symbol;
  const gap = [...symbol].length > 1 ? GAP : '';
  return sign + symbol + gap + body;
}

function symbolComesLast(locale) {
  const sample = numberFormat(locale, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(1);
  return /^\p{N}/u.test(sample);
}
