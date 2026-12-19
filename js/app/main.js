// Puts the page together: what you type on one side, what it means on the other.
import { h, icon } from './dom.js';
import { L, Lang, languages, applyLanguage, savedLanguage } from '../i18n/lang.js';
import { ymCurrent } from '../core/yearmonth.js';
import { simulate } from '../core/simulator.js';
import { loadPlan, savePlan, pristinePlan } from './storage.js';
import { buildInputs } from './inputs.js';
import { renderResults } from './results.js';
import * as Wording from './wording.js';

const $ = (id) => document.getElementById(id);
const main = $('app');

const app = {
  plan: loadPlan(),
  today: ymCurrent(),
  /** Every change goes through here: edit the plan, remember it, show what it means. */
  change(edit) {
    edit(app.plan);
    savePlan(app.plan);
    refresh();
  },
};

let inputs = null;

function refresh() {
  const result = simulate(app.plan, app.today);
  inputs.sync();
  renderResults($('results'), app.plan, result, app.today);

  // On a phone: the answer in one line above the fields, so a change shows its effect at once.
  const lasts = !result.depletion;
  $('peek').className = `peek ${result.isEmpty ? '' : lasts ? 'good' : 'critical'}`;
  $('peek').replaceChildren(
    result.isEmpty ? '' : icon(lasts ? 'good' : 'warning', 22),
    h('span', { class: 'peek-text' }, result.isEmpty ? L('Nothing to show yet') : Wording.headline(result, app.plan)),
    icon('chevron', 18));
  $('peek').setAttribute('aria-label', L('See the results'));
}

/** Writes every text again (first time, new language, reset) and redraws. */
function rebuild() {
  document.title = 'FIRE Planner';

  $('reset').replaceChildren(icon('reset', 18), h('span', {}, L('Reset to example')));
  $('reset').title = L('Start again from the example plan');

  $('language').replaceChildren(...languages.map((language) =>
    h('option', { value: language.id }, language.ownName ?? L('Automatic (system)'))));
  $('language').value = Lang.choice;
  $('language').setAttribute('aria-label', L('Language'));
  $('language').title = L('Language');

  $('tab-inputs').replaceChildren(icon('data', 22), h('span', {}, L('Your data')));
  $('tab-results').replaceChildren(icon('chart', 22), h('span', {}, L('Results')));

  $('confirm-title').textContent = L('Reset to example?');
  $('confirm-text').textContent = L('The plan on screen goes back to the example. Your saved scenarios are kept.');
  $('confirm-cancel').textContent = L('Cancel');
  $('confirm-ok').textContent = L('Reset');

  inputs = buildInputs($('inputs-form'), app);
  refresh();
}

function showTab(name) {
  main.dataset.tab = name;
  $('tab-inputs').setAttribute('aria-current', name === 'inputs' ? 'page' : 'false');
  $('tab-results').setAttribute('aria-current', name === 'results' ? 'page' : 'false');
  window.scrollTo(0, 0);
}

$('tab-inputs').addEventListener('click', () => showTab('inputs'));
$('tab-results').addEventListener('click', () => showTab('results'));
$('peek').addEventListener('click', () => showTab('results'));

$('language').addEventListener('change', () => {
  applyLanguage($('language').value);
  rebuild();
});

$('reset').addEventListener('click', () => $('confirm').showModal());
$('confirm-cancel').addEventListener('click', () => $('confirm').close());
$('confirm-ok').addEventListener('click', () => {
  $('confirm').close();
  app.plan = pristinePlan();
  savePlan(app.plan);
  rebuild();
});

applyLanguage(savedLanguage());
showTab('inputs');
rebuild();
