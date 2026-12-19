// Which language the app speaks right now.
//
// "Automatic" follows the browser. Picking a language changes texts and number formats at once
// and is remembered on this device.
import strings from './strings.js';
import extra from './extra.js';
import { Formats } from '../core/formats.js';

const KEY = 'fire.language';

/** The languages offered in the language menu; each is listed under its own name. */
export const languages = [
  { id: 'auto', ownName: null },
  { id: 'en', ownName: 'English' },
  { id: 'it', ownName: 'Italiano' },
  { id: 'es', ownName: 'Español' },
];

export const Lang = {
  /** 'auto', 'en', 'it' or 'es': what the user picked. */
  choice: 'auto',
  /** 'en', 'it' or 'es': what is on screen. */
  code: 'en',
};

export function savedLanguage() {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* private mode: just don't remember */ }
  return languages.some((language) => language.id === saved) ? saved : 'auto';
}

export function applyLanguage(choice) {
  try { localStorage.setItem(KEY, choice); } catch { /* as above */ }

  const preferred = navigator.languages?.length ? navigator.languages : [navigator.language || 'en-US'];
  const system = navigator.language || preferred[0] || 'en-US';

  Lang.choice = choice;
  if (choice === 'auto') {
    const known = preferred.map((tag) => tag.slice(0, 2).toLowerCase()).find((code) => ['en', 'it', 'es'].includes(code));
    Lang.code = known ?? 'en';
    Formats.locale = system;
  } else {
    Lang.code = choice;
    // Same country as the device, new language: "en-US" becomes "it-US".
    const region = system.includes('-') ? system.slice(system.indexOf('-')) : '';
    Formats.locale = system.slice(0, 2).toLowerCase() === choice ? system : choice + region;
  }
  document.documentElement.lang = Lang.code;
}

/**
 * A text in the app's current language. The English text is the key; values go where
 * the %@ and %lld are:  L('Capital at age %lld: %@', 100, '€503k')
 */
export function L(key, ...values) {
  const template = strings[Lang.code]?.[key] ?? extra[Lang.code]?.[key] ?? strings.en[key] ?? key;
  let next = 0;
  return template.replace(/%(?:(\d+)\$)?(?:@|lld)/g, (_, position) => String(values[position ? position - 1 : next++]));
}
