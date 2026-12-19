// The list of saved scenarios: save, reopen, rename, delete, tick to compare.
// Everything happens in place, with no pop-up windows (as in the Mac app).
import { h, icon } from './dom.js';
import { L } from '../i18n/lang.js';
import * as Book from '../core/scenarios.js';
import { pristinePlan } from './storage.js';
import { compareColour } from './chart.js';
import { canUse } from '../pro.js';

/** app: { plan, book, changeBook(fn), openPlan(plan) }. Gives back { sync() }. */
export function buildScenarios(host, app) {
  // What the section is busy with: 'idle', 'naming', or 'renaming' / 'deleting' / 'opening' one scenario.
  let mode = { kind: 'idle', id: null };
  let draft = '';

  const idle = () => { mode = { kind: 'idle', id: null }; render(); };
  const button = (text, action, cssClass = '') => h('button', { type: 'button', class: `small-button ${cssClass}`, onclick: action }, text);
  const iconButton = (name, label, action, cssClass = '') => h('button', {
    type: 'button', class: `bin ${cssClass}`, title: label, 'aria-label': label, onclick: action,
  }, icon(name, 19));

  /** A box to type a name in, with its buttons. Enter confirms. */
  function nameRow(confirmText, confirm) {
    const input = h('input', { type: 'text', class: 'field name', value: draft, placeholder: L('Name'), 'aria-label': L('Name') });
    const ok = button(confirmText, () => confirm(input.value), 'primary');
    input.addEventListener('input', () => { draft = input.value; ok.disabled = !input.value.trim(); });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && input.value.trim()) confirm(input.value);
      if (event.key === 'Escape') idle();
    });
    ok.disabled = !draft.trim();
    queueMicrotask(() => { input.focus(); input.select(); });
    return h('div', { class: 'row wrap' }, input, h('span', { class: 'pair' }, ok, button(L('Cancel'), idle)));
  }

  function row(one) {
    const book = app.book;
    const modified = Book.isModified(book, app.plan);
    // Work that would be lost by opening another scenario.
    const unsaved = Book.currentScenario(book) ? modified : !Book.samePlan(app.plan, pristinePlan());
    const open = () => {
      const plan = Book.openScenario(book, one.id);
      mode = { kind: 'idle', id: null };
      if (plan) app.openPlan(plan);
    };

    if (mode.id === one.id && mode.kind === 'renaming') {
      return nameRow(L('Done'), (name) => { mode = { kind: 'idle', id: null }; app.changeBook((b) => Book.rename(b, one.id, name)); });
    }
    if (mode.id === one.id && mode.kind === 'deleting') {
      return h('div', { class: 'row wrap' },
        h('span', { class: 'row-label' }, L('Delete “%@”?', one.name)),
        h('span', { class: 'pair' },
          button(L('Delete'), () => { mode = { kind: 'idle', id: null }; app.changeBook((b) => Book.deleteScenario(b, one.id)); }, 'destructive'),
          button(L('Cancel'), idle)));
    }
    if (mode.id === one.id && mode.kind === 'opening') {
      return h('div', { class: 'row wrap' },
        h('span', { class: 'row-label' }, L('Open “%@”? Changes you have not saved will be lost.', one.name)),
        h('span', { class: 'pair' }, button(L('Open'), open, 'primary'), button(L('Cancel'), idle)));
    }

    const isOpen = one.id === book.currentID;
    const slot = book.compareSlots.indexOf(one.id);
    const tick = h('input', {
      type: 'checkbox', checked: slot >= 0, disabled: !Book.canToggleCompare(book, one.id),
      title: L('Compare on the chart'), 'aria-label': `${L('Compare on the chart')}: ${one.name}`,
      style: slot >= 0 ? `accent-color:${compareColour(slot)}` : '',
      onchange: () => {
        if (!canUse('compareScenarios')) { render(); return; }
        app.changeBook((b) => Book.toggleCompare(b, one.id));
      },
    });
    return h('div', { class: 'row scenario' },
      h('label', { class: 'tick' }, tick),
      h('button', {
        type: 'button', class: `scenario-name ${isOpen ? 'open' : ''}`, title: L('Open'),
        onclick: () => {
          if (isOpen && !modified) return;                       // already open and unchanged: nothing to do
          if (unsaved) { mode = { kind: 'opening', id: one.id }; render(); } else open();
        },
      }, h('span', {}, one.name), isOpen && h('span', { class: 'open-mark', title: L('Open now'), role: 'img', 'aria-label': L('Open now') }, icon('check', 15))),
      iconButton('pencil', L('Rename'), () => { draft = one.name; mode = { kind: 'renaming', id: one.id }; render(); }, 'quiet'),
      iconButton('trash', L('Delete'), () => { mode = { kind: 'deleting', id: one.id }; render(); }));
  }

  function render() {
    const book = app.book;
    const current = Book.currentScenario(book);
    const modified = Book.isModified(book, app.plan);

    const status = current
      ? (modified
        ? L('“%@” has changes that are not saved. Update it, or save them as a new scenario.', current.name)
        : L('“%@” is open and saved. Tick up to 3 scenarios to compare them on the chart.', current.name))
      : (book.scenarios.length === 0
        ? L('Save this plan under a name to reopen it later or compare it with others.')
        : L('This plan is not saved as a scenario. Tick up to 3 scenarios to compare them on the chart.'));

    const saving = mode.kind === 'naming'
      ? nameRow(L('Save'), (name) => {
        mode = { kind: 'idle', id: null };
        if (name.trim()) app.changeBook((b) => Book.saveNew(b, name.trim(), app.plan));
      })
      : h('div', { class: 'row wrap start' },
        // Named after the scenario it overwrites, so it can't be mistaken for "new".
        current && modified && button(L('Update “%@”', current.name), () => app.changeBook((b) => Book.updateCurrent(b, app.plan)), 'primary'),
        button(L('Save as new…'), () => {
          draft = Book.suggestedName(book, (number) => L('Scenario %lld', number));
          mode = { kind: 'naming', id: null };
          render();
        }));

    host.replaceChildren(h('section', { class: 'group' },
      h('h2', {}, L('Scenarios')),
      h('div', { class: 'card rows' }, book.scenarios.map(row), saving),
      h('p', { class: 'note' }, status)));
  }

  return {
    sync() {
      // Don't pull the box away from under someone typing a name.
      const active = document.activeElement;
      if (active && host.contains(active) && active.tagName === 'INPUT' && active.type === 'text') return;
      if (mode.id && !Book.scenario(app.book, mode.id)) mode = { kind: 'idle', id: null };
      render();
    },
  };
}
