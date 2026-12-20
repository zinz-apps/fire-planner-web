// Puts the page together: what you type on one side, what it means on the other.
import { h, icon } from './dom.js';
import { L, Lang, languages, applyLanguage, savedLanguage } from '../i18n/lang.js';
import { ymCurrent } from '../core/yearmonth.js';
import { simulate } from '../core/simulator.js';
import * as Book from '../core/scenarios.js';
import { loadPlan, savePlan, pristinePlan, loadBook, saveBook } from './storage.js';
import { buildInputs } from './inputs.js';
import { buildResults } from './results.js';
import * as Wording from './wording.js';
import { reportContent, saveMarkdown, printReport } from './report.js';
import { stressNow } from './stress.js';
import { canUse } from '../pro.js';
import { fillCoffeeLink } from './coffee.js';
import { buildGuide, G } from './guide.js';

const $ = (id) => document.getElementById(id);
const main = $('app');

const app = {
  plan: loadPlan(),
  book: loadBook(),
  today: ymCurrent(),
  /** Which results are showing: 'plan' or 'monteCarlo'. */
  mode: 'plan',
  /** Which set of 1,000 random cases the stress test draws. "Recalculate" moves to the next. */
  seed: 1,

  /** Every change to the plan goes through here: edit it, remember it, show what it means. */
  change(edit) {
    edit(app.plan);
    savePlan(app.plan);
    refresh();
  },
  /** The same for the saved scenarios. */
  changeBook(edit) {
    edit(app.book);
    saveBook(app.book);
    refresh();
  },
  /** Puts another plan on screen (a scenario being opened, or the example). */
  openPlan(plan) {
    app.plan = plan;
    savePlan(app.plan);
    saveBook(app.book);
    refresh();
  },
  setMode(mode) { app.mode = mode; refresh(); },
  newSeed() { app.seed += 1; refresh(); },
};

let inputs = null;
let results = null;
let guide = null;
let shown = null;   // what is on screen right now, for the report

function refresh() {
  const result = simulate(app.plan, app.today);
  const compared = Book.compared(app.book).map((one) => ({ ...one, result: simulate(one.scenario.plan, app.today) }));
  const current = Book.currentScenario(app.book);
  const ownName = Wording.ownName(current?.name, Book.isModified(app.book, app.plan));
  shown = { result, compared, ownName };

  inputs.sync();
  results.update(result, compared, ownName);

  // On a phone: the answer in one line above the fields, so a change shows its effect at once.
  const lasts = !result.depletion;
  $('peek').className = `peek ${result.isEmpty ? '' : lasts ? 'good' : 'critical'}`;
  $('peek').replaceChildren(
    result.isEmpty ? '' : icon(lasts ? 'good' : 'warning', 22),
    h('span', { class: 'peek-text' }, result.isEmpty ? L('Nothing to show yet') : Wording.headline(result, app.plan)),
    icon('chevron', 18));
  $('peek').setAttribute('aria-label', L('See the results'));
  $('export').disabled = result.isEmpty;
}

/** Writes every text again (first time, new language) and redraws. */
function rebuild() {
  document.title = 'FIRE Planner';

  fillCoffeeLink($('coffee'));

  $('reset').replaceChildren(icon('reset', 18), h('span', {}, L('Reset to example')));
  $('reset').title = L('Start again from the example plan');
  $('export').replaceChildren(icon('share', 18), h('span', {}, L('Export report')));
  $('export').title = L('Save a report of this plan as a file');

  $('help').replaceChildren(icon('help', 18), h('span', {}, G('button')));
  $('help').title = G('button');
  guide = buildGuide($('guide'), app);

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

  $('export-title').textContent = L('Export report');
  $('export-text').textContent = L('Save a report of this plan as a file');
  $('export-pdf').textContent = L('PDF…');
  $('export-markdown').textContent = L('Markdown…');
  $('export-cancel').textContent = L('Cancel');

  inputs = buildInputs($('inputs-form'), app);
  results = buildResults($('results'), app);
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

$('help').addEventListener('click', () => guide.open());

$('reset').addEventListener('click', () => $('confirm').showModal());
$('confirm-cancel').addEventListener('click', () => $('confirm').close());
$('confirm-ok').addEventListener('click', () => {
  $('confirm').close();
  Book.closeCurrent(app.book);
  app.openPlan(pristinePlan());
});

// The report: the plan on screen, the scenarios being compared and the same 1,000 cases
// the Monte Carlo view is showing.
function report() {
  return reportContent({
    plan: app.plan, result: shown.result, compared: shown.compared, name: shown.ownName, today: app.today,
    stress: shown.result.isEmpty ? null : stressNow(app.plan, app.today, app.seed),
  });
}

$('export').addEventListener('click', () => $('export-dialog').showModal());
$('export-cancel').addEventListener('click', () => $('export-dialog').close());
$('export-pdf').addEventListener('click', () => {
  $('export-dialog').close();
  if (!canUse('exportPDF')) return;
  printReport(report(),
    { result: shown.result, symbol: app.plan.currency, compared: shown.compared, ownName: shown.ownName },
    { stress: stressNow(app.plan, app.today, app.seed), symbol: app.plan.currency, stopAge: shown.result.stopAge });
});
$('export-markdown').addEventListener('click', () => {
  $('export-dialog').close();
  if (!canUse('exportMarkdown')) return;
  saveMarkdown(report());
});

applyLanguage(savedLanguage());
showTab('inputs');
rebuild();

// Keep a copy of the app on the device, so it opens with no connection.
// Only on the real site (https): while developing, a kept copy would hide every change.
// To try it on this computer, add ?offline to the address.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.search.includes('offline'))) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* the app works anyway, just not offline */ });
}
