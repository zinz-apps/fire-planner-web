// "Buy me a coffee": a plain link to the author's Ko-fi page, next to the app's name.
// No tracking and nothing loaded from outside: the cup is a picture kept with the app,
// and the other site learns nothing until the link is actually followed.
import { h } from './dom.js';
import { L } from '../i18n/lang.js';

const PAGE = 'https://ko-fi.com/zinz_';

/** Writes the link (again, when the language changes) into the <a> kept in the top bar. */
export function fillCoffeeLink(link) {
  const text = L('Buy me a coffee');
  link.href = PAGE;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.title = text;                       // on a small phone only the cup shows: this names it
  link.setAttribute('aria-label', text);
  link.replaceChildren(h('img', { src: 'icons/coffee.png', alt: '', width: 20, height: 20 }), h('span', {}, text));
}
