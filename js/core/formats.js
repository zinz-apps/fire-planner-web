// The language and region used to write numbers and dates.
// Normally the browser's own; the app changes it when the user picks another language.
export const Formats = {
  locale: (typeof navigator !== 'undefined' && navigator.language) || 'en-US',
};

/** "it_IT" (as the Mac writes it) → "it-IT" (as browsers want it). */
export function tag(locale = Formats.locale) {
  return String(locale).replace(/_/g, '-');
}

const cache = new Map();

/** Formatters are slow to build, so each one is built once. */
export function numberFormat(locale, options) {
  const key = 'n' + tag(locale) + JSON.stringify(options);
  let format = cache.get(key);
  if (!format) cache.set(key, (format = new Intl.NumberFormat(tag(locale), options)));
  return format;
}

export function dateFormat(locale, options) {
  const key = 'd' + tag(locale) + JSON.stringify(options);
  let format = cache.get(key);
  if (!format) cache.set(key, (format = new Intl.DateTimeFormat(tag(locale), options)));
  return format;
}
