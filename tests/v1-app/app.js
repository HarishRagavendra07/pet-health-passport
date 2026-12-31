// Handles the screens, buttons and forms. The rules live in records.js.
import qrcode from './vendor/qrcode.js';
import {
  STORAGE_KEY, todayString, checkPet, checkEntry, lateIds, newestFirst,
  buildQrText, loadData, saveData,
} from './records.js';

// Store names with accents correctly inside the QR code.
qrcode.stringToBytes = (text) => Array.from(new TextEncoder().encode(text));

// The tallest the summary may be. A Letter page (the shorter of A4 and
// Letter) has about 259 mm between its margins. CSS uses 96 pixels per inch.
const SHEET_LIMIT = (250 * 96) / 25.4;

const $ = (selector) => document.querySelector(selector);
const petForm = $('#pet-form');
const entryForm = $('#entry-form');

let data = { pets: [] };
let view = 'home'; // 'home', 'pet' or 'summary'
let petId = null;
let editingId = null;

const currentPet = () => data.pets.find((pet) => pet.id === petId);
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

// Makes an element. textContent keeps typed text from being run as HTML.
function el(tag, text = '', className = '') {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

function showProblem(message) {
  $('#problem').textContent = message;
  $('#problem').hidden = !message;
}

function reload() {
  try {
    data = loadData(localStorage);
    return true;
  } catch {
    showProblem('The saved records could not be read. Nothing has been changed or erased.');
    return false;
  }
}

// Reads the newest records, changes them and saves. Another open tab may
// have saved since we last looked, so never save an old copy.
function change(edit) {
  if (!reload()) return false;
  if (edit(data) === false) {
    showProblem('That record no longer exists. It may have been deleted in another tab.');
    return false;
  }
  try {
    saveData(localStorage, data);
  } catch {
    showProblem('NOT SAVED. The browser refused to store the records.');
    reload();
    return false;
  }
  showProblem('');
  return true;
}

// Reads a form. A half-typed or impossible date has an empty value, so it
// must be caught here or it would look like "no date".
function readForm(form) {
  const errors = [...form.querySelectorAll('input[type=date]')]
    .filter((input) => input.validity.badInput)
    .map((input) => `"${input.parentElement.textContent.trim()}" is not a real date.`);
  return { fields: Object.fromEntries(new FormData(form)), errors };
}

// Shows the errors, if there are any. Returns true when the form is fine.
function formIsGood(form, errors) {
  form.querySelector('.errors').textContent = errors.join('\n');
  return errors.length === 0;
}

function resetEntryForm() {
  editingId = null;
  entryForm.reset();
  formIsGood(entryForm, []);
  $('#entry-heading').textContent = 'Add a record';
  $('#save-entry').textContent = 'Save record';
  $('#cancel-edit').hidden = true;
}

function open(nextView) {
  view = nextView;
  render();
  window.scrollTo(0, 0);
}

const describePet = (pet) => `${pet.type}, born ${pet.birth}`;

function render() {
  const pet = currentPet();
  if (!pet) view = 'home';
  for (const name of ['home', 'pet', 'summary']) $(`#${name}-view`).hidden = name !== view;
  if (view === 'home') renderHome();
  if (view === 'pet') renderPet(pet);
  if (view === 'summary') renderSummary(pet);
}

function renderHome() {
  const items = data.pets.map((pet) => {
    const button = el('button', `${pet.name} (${pet.type})`);
    button.type = 'button';
    button.onclick = () => {
      petId = pet.id;
      resetEntryForm();
      open('pet');
    };
    const item = el('li');
    item.append(button);
    if (lateIds(pet.entries, todayString()).size) item.append(el('span', 'OVERDUE', 'badge'));
    return item;
  });
  $('#pet-list').replaceChildren(...(items.length ? items : [el('li', 'No pets yet.')]));
}

function renderPet(pet) {
  $('#pet-title').textContent = pet.name;
  $('#pet-details').textContent = describePet(pet);
  const late = lateIds(pet.entries, todayString());
  const items = newestFirst(pet.entries).map((entry) => {
    const item = el('li');
    const kind = entry.kind === 'shot' ? 'Shot' : 'Treatment';
    item.append(el('strong', entry.name), ` (${kind}), given ${entry.date}`);
    if (entry.nextDue) item.append(`, next due ${entry.nextDue}`);
    if (late.has(entry.id)) item.append(el('span', 'OVERDUE', 'badge'));

    const editButton = el('button', 'Edit');
    editButton.type = 'button';
    editButton.onclick = () => startEdit(entry);
    const deleteButton = el('button', 'Delete');
    deleteButton.type = 'button';
    deleteButton.onclick = () => deleteEntry(entry);
    item.append(el('br'), editButton, deleteButton);
    return item;
  });
  $('#entry-list').replaceChildren(...(items.length ? items : [el('li', 'No records yet.')]));
}

function startEdit(entry) {
  resetEntryForm();
  editingId = entry.id;
  for (const field of ['kind', 'name', 'date', 'nextDue']) {
    entryForm.elements[field].value = entry[field];
  }
  $('#entry-heading').textContent = 'Edit record';
  $('#save-entry').textContent = 'Save changes';
  $('#cancel-edit').hidden = false;
  entryForm.elements.name.focus();
}

function deleteEntry(entry) {
  if (!confirm(`Delete "${entry.name}" given ${entry.date}? This cannot be undone.`)) return;
  change(() => {
    const pet = currentPet();
    if (!pet) return false;
    pet.entries = pet.entries.filter((other) => other.id !== entry.id);
  });
  if (editingId === entry.id) resetEntryForm();
  render();
}

function summaryRow(entry, late) {
  const row = el('tr');
  const what = el('td', entry.name);
  if (entry.kind === 'treatment') what.append(' (treatment)');
  const due = el('td', entry.nextDue ? `next due ${entry.nextDue}` : '');
  if (late) due.append(el('span', 'OVERDUE', 'badge'));
  row.append(el('td', entry.date), what, due);
  return row;
}

function renderSummary(pet) {
  const today = todayString();
  $('#sheet-title').textContent = pet.name;
  $('#sheet-details').textContent = describePet(pet);
  $('#sheet-date').textContent = `Pet health summary, made ${today}. Dates are year-month-day.`;

  const { text, left } = buildQrText(pet, today);
  const qr = qrcode(0, 'M'); // 0 = pick the smallest size that holds the text
  qr.addData(text, 'Byte');
  qr.make();
  $('#qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
  $('#qr').dataset.text = text;
  $('#qr-note').textContent = left
    ? `QR list is cut short: ${left} shots are not in it.`
    : 'QR: shots and due dates';

  // Late shots are listed first. Everything else goes in the history.
  const late = lateIds(pet.entries, today);
  const sorted = newestFirst(pet.entries);
  const lateRows = sorted.filter((e) => late.has(e.id)).map((e) => summaryRow(e, true));
  const otherRows = sorted.filter((e) => !late.has(e.id)).map((e) => summaryRow(e, false));
  // No page holds 100 rows, so there is no need to draw more than that.
  $('#late-rows').replaceChildren(...lateRows.slice(0, 100));
  $('#history-rows').replaceChildren(...otherRows.slice(0, 100));
  $('#late-section').hidden = lateRows.length === 0;
  fitOnePage(lateRows.length, otherRows.length);
}

// Removes the oldest history rows (then late rows, if there are very many)
// until the sheet fits on one page, and says how many were left off.
function fitOnePage(lateTotal, otherTotal) {
  const lateBody = $('#late-rows');
  const historyBody = $('#history-rows');
  const note = () => {
    const lateLeft = lateTotal - lateBody.rows.length;
    const otherLeft = otherTotal - historyBody.rows.length;
    const lines = [];
    if (otherLeft) lines.push(`${otherLeft} older items are left off this page.`);
    if (lateLeft) lines.push(`${lateLeft} more OVERDUE shots are left off this page.`);
    if (!lateTotal && !otherTotal) lines.push('No records yet.');
    $('#left-off').textContent = lines.join(' ');
  };
  note();
  while ($('#sheet').offsetHeight > SHEET_LIMIT) {
    const body = historyBody.rows.length ? historyBody : lateBody;
    if (!body.rows.length) break;
    body.deleteRow(-1);
    note();
  }
}

petForm.onsubmit = (event) => {
  event.preventDefault();
  const form = readForm(petForm);
  const { errors, value } = checkPet(form.fields, todayString());
  if (!formIsGood(petForm, form.errors.length ? form.errors : errors)) return;
  if (!change((d) => { d.pets.push({ id: newId(), ...value, entries: [] }); })) return;
  petForm.reset();
  render();
};

entryForm.onsubmit = (event) => {
  event.preventDefault();
  const form = readForm(entryForm);
  const { errors, value } = checkEntry(form.fields, todayString());
  if (!formIsGood(entryForm, form.errors.length ? form.errors : errors)) return;
  const saved = change(() => {
    const pet = currentPet();
    if (!pet) return false;
    if (!editingId) {
      pet.entries.push({ id: newId(), ...value });
      return true;
    }
    const entry = pet.entries.find((e) => e.id === editingId);
    if (!entry) return false;
    Object.assign(entry, value);
    return true;
  });
  if (saved) resetEntryForm();
  render();
};

for (const button of document.querySelectorAll('.back-home')) button.onclick = () => open('home');
$('#cancel-edit').onclick = resetEntryForm;
$('#show-summary').onclick = () => open('summary');
$('#back-to-pet').onclick = () => open('pet');

// Keep the screen right if another tab saves, the day changes or we print.
window.addEventListener('storage', (event) => {
  if ((event.key === STORAGE_KEY || event.key === null) && reload()) render();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
window.addEventListener('beforeprint', render);

reload();
render();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {
    showProblem('This browser could not set up offline use.');
  });
}
