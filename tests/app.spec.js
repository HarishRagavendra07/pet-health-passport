// Browser tests: they click through the real app. All pets here are made up.
import { test, expect } from '@playwright/test';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import { createAppServer } from '../server.js';

const NOW = new Date('2026-06-15T23:30:00-04:00'); // already 16 June in UTC
let server;
let url;

test.beforeEach(async ({ page }) => {
  server = createAppServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${server.address().port}/`;
  await page.clock.setFixedTime(NOW);
  await page.goto(url);
});

test.afterEach(stopServer);

async function stopServer() {
  if (!server.listening) return;
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}

const entries = (page) => page.locator('#entry-list li');

async function addPet(page, name = 'Biscuit') {
  const form = page.locator('#pet-form');
  await form.getByLabel('Pet name').fill(name);
  await form.getByLabel('Type').fill('Dog');
  await form.getByLabel('Birth date').fill('2020-03-04');
  await form.getByRole('button', { name: 'Add pet' }).click();
}

const openPet = (page, name = 'Biscuit') => page.getByRole('button', { name: `${name} (Dog)` }).click();

async function fillEntry(page, { name, date, nextDue = '', kind = 'shot' }) {
  const form = page.locator('#entry-form');
  await form.getByLabel('Kind').selectOption(kind);
  await form.getByLabel('Name').fill(name);
  await form.getByLabel('Date given').fill(date);
  await form.getByLabel('Next due').fill(nextDue);
}

async function addEntry(page, entry) {
  await fillEntry(page, entry);
  await page.locator('#save-entry').click();
}

// Puts records straight into storage, for tests that need many of them.
async function seed(page, name, list) {
  const pet = {
    id: 'p1', name, type: 'Dog', birth: '2015-01-01',
    entries: list.map((e, i) => ({ id: `e${i}`, kind: 'shot', nextDue: '', ...e })),
  };
  await page.evaluate((data) => localStorage.setItem('pet-passport', data), JSON.stringify({ pets: [pet] }));
  await page.reload();
  await openPet(page, name);
  await page.getByRole('button', { name: 'One-page summary' }).click();
}

// Reads the QR code from a picture of the screen, the way a phone would.
async function readQr(page) {
  const png = PNG.sync.read(await page.locator('#qr svg').screenshot());
  const result = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  expect(result, 'the QR code could not be read').not.toBeNull();
  return new TextDecoder().decode(new Uint8Array(result.binaryData));
}

async function pageCount(page, format) {
  const pdf = await page.pdf({ format, preferCSSPageSize: false });
  return pdf.toString('latin1').match(/\/Type\s*\/Page\b/g).length;
}

test('a shot due yesterday shows OVERDUE in color; today and later do not', async ({ page }) => {
  await addPet(page);
  await openPet(page);
  await addEntry(page, { name: 'Yesterday', date: '2025-06-01', nextDue: '2026-06-14' });
  await addEntry(page, { name: 'Today', date: '2025-06-01', nextDue: '2026-06-15' });
  await addEntry(page, { name: 'Later', date: '2025-06-01', nextDue: '2026-06-16' });
  await expect(entries(page)).toHaveCount(3);
  const badge = entries(page).filter({ hasText: 'Yesterday (Shot)' }).getByText('OVERDUE');
  await expect(badge).toBeVisible();
  await expect(badge).toHaveCSS('background-color', 'rgb(176, 0, 32)');
  await expect(entries(page).filter({ hasText: 'OVERDUE' })).toHaveCount(1);
});

test('a newer dose clears OVERDUE, even with other capitals and spaces', async ({ page }) => {
  await addPet(page);
  await openPet(page);
  await addEntry(page, { name: 'Kennel Cough', date: '2024-01-01', nextDue: '2025-01-01' });
  await expect(page.locator('#entry-list .badge')).toHaveCount(1);
  await addEntry(page, { name: '  kennel    COUGH ', date: '2026-01-01', nextDue: '2027-01-01' });
  await expect(entries(page)).toHaveCount(2);
  await expect(page.locator('#entry-list .badge')).toHaveCount(0);
});

test('bad input shows an error and is not saved', async ({ page }) => {
  const stored = () => page.evaluate(() => localStorage.getItem('pet-passport'));

  const petForm = page.locator('#pet-form');
  await petForm.getByRole('button', { name: 'Add pet' }).click();
  await expect(petForm.getByRole('alert')).toContainText('Pet name is empty');
  expect(await stored()).toBeNull();

  await addPet(page);
  await openPet(page);
  const before = await stored();
  const alert = page.locator('#entry-form').getByRole('alert');
  const refused = async (message) => {
    await page.locator('#save-entry').click();
    await expect(alert).toContainText(message);
    expect(await stored()).toBe(before);
    await page.locator('#entry-form').evaluate((form) => form.reset());
  };

  await fillEntry(page, { name: '   ', date: '2026-01-01' });
  await refused('Name is empty');
  await fillEntry(page, { name: 'Rabies', date: '2026-06-16' });
  await refused('Date given is in the future');
  await fillEntry(page, { name: 'Rabies', date: '2026-01-10', nextDue: '2026-01-09' });
  await refused('Next due date is before the date given');

  // 30 February has to be typed: month, day, year.
  await page.getByLabel('Name').last().fill('Rabies');
  await page.locator('#entry-form [name=date]').pressSequentially('02302026');
  await refused('"Date given" is not a real date');
  // An impossible next due date must not be saved as "no date".
  await fillEntry(page, { name: 'Rabies', date: '2026-01-10' });
  await page.locator('#entry-form [name=nextDue]').pressSequentially('02302027');
  await refused('is not a real date');
  await expect(entries(page)).toHaveText(['No records yet.']);
});

test('added, edited and deleted records stay that way after a reload', async ({ page }) => {
  await addPet(page);
  await openPet(page);
  await addEntry(page, { name: 'Rabies', date: '2025-01-01', nextDue: '2028-01-01' });
  await addEntry(page, { name: 'Flea drops', date: '2025-02-01', kind: 'treatment' });

  const reloadPet = async () => {
    await page.reload();
    await openPet(page);
  };
  await reloadPet();
  await expect(entries(page)).toHaveCount(2);

  await entries(page).filter({ hasText: 'Rabies' }).getByRole('button', { name: 'Edit' }).click();
  await page.locator('#entry-form').getByLabel('Name').fill('Rabies booster');
  await page.locator('#entry-form').getByLabel('Next due').fill('2029-05-05');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await reloadPet();
  await expect(entries(page)).toHaveCount(2);
  await expect(entries(page).filter({ hasText: 'Rabies booster' })).toContainText('next due 2029-05-05');

  const deleteFlea = () =>
    entries(page).filter({ hasText: 'Flea drops' }).getByRole('button', { name: 'Delete' }).click();
  page.once('dialog', (dialog) => dialog.dismiss());
  await deleteFlea();
  await expect(entries(page)).toHaveCount(2);
  page.once('dialog', (dialog) => dialog.accept());
  await deleteFlea();
  await expect(entries(page)).toHaveCount(1);
  await reloadPet();
  await expect(entries(page)).toHaveCount(1);
  await expect(entries(page)).toContainText('Rabies booster');
});

// 50 records, including an old late shot that must not be cut.
const fifty = (name) => [
  { name: 'Old late shot', date: '2016-01-01', nextDue: '2017-01-01' },
  ...Array.from({ length: 49 }, (_, i) => ({
    name: `${name} ${i}`,
    date: `2025-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`,
    nextDue: '2027-01-01',
  })),
];

for (const [label, name] of [['short', 'Shot'], ['very long', 'W'.repeat(55)]]) {
  test(`50 records with ${label} names print as exactly one page`, async ({ page }) => {
    await seed(page, 'Biscuit', fifty(name));
    await expect(page.locator('#late-rows')).toContainText('Old late shot');
    await expect(page.locator('#late-rows')).toContainText('OVERDUE');

    const shown = await page.locator('#sheet tbody tr').count();
    expect(shown).toBeGreaterThan(5);
    expect(shown).toBeLessThan(50);
    await expect(page.locator('#left-off')).toHaveText(`${50 - shown} older items are left off this page.`);
    // The history keeps the newest items.
    const dates = await page.locator('#history-rows td:first-child').allTextContents();
    const all = fifty(name).slice(1).map((e) => e.date).sort().reverse();
    expect(dates).toEqual(all.slice(0, dates.length));

    expect(await pageCount(page, 'A4')).toBe(1);
    expect(await pageCount(page, 'Letter')).toBe(1);
  });
}

test('very many late shots still print on one page and are counted', async ({ page }) => {
  await seed(page, 'Biscuit', Array.from({ length: 60 }, (_, i) => (
    { name: `Late ${i}`, date: '2020-01-01', nextDue: '2021-01-01' })));
  const shown = await page.locator('#late-rows tr').count();
  await expect(page.locator('#left-off')).toHaveText(
    `${60 - shown} more OVERDUE shots are left off this page.`);
  expect(await pageCount(page, 'Letter')).toBe(1);
});

test('the page counter does see a second page', async ({ page }) => {
  await seed(page, 'Biscuit', fifty('Shot'));
  await page.locator('#sheet').evaluate((sheet) => { sheet.style.height = '400mm'; });
  expect(await pageCount(page, 'Letter')).toBe(2);
});

test('the QR code reads back as the saved facts, with accents', async ({ page }) => {
  await seed(page, 'Zoë Müller', [
    { name: 'Leptospirose (rappel) é', date: '2026-01-01', nextDue: '2027-01-01' },
    { name: 'Rabies', date: '2024-01-01', nextDue: '2025-01-01' },
    { name: 'Deworming', date: '2026-01-01', kind: 'treatment' },
  ]);
  expect(await readQr(page)).toBe(
    'Pet: Zoë Müller\nRabies: due 2025-01-01\nLeptospirose (rappel) é: due 2027-01-01');
  await expect(page.locator('#qr-note')).toHaveText('QR: shots and due dates');
});

test('with too many facts the QR code and the page say the list is cut short', async ({ page }) => {
  await seed(page, 'Zoë', Array.from({ length: 50 }, (_, i) => (
    { name: `Vaccin numéro ${i}`, date: '2026-01-01', nextDue: '2027-01-01' })));
  const text = await readQr(page);
  const left = Number(/LIST CUT SHORT: (\d+) more not shown$/.exec(text)[1]);
  expect(text.split('\n').length - 2 + left).toBe(50);
  await expect(page.locator('#qr-note')).toHaveText(`QR list is cut short: ${left} shots are not in it.`);
  expect(await pageCount(page, 'Letter')).toBe(1);
});

test('with the network off: reload, save a record, show the summary', async ({ page, context }) => {
  await addPet(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  // Turn the network off and also stop the server, so nothing can answer.
  await context.setOffline(true);
  await stopServer();

  await page.reload();
  await openPet(page);
  await addEntry(page, { name: 'Rabies', date: '2026-01-01', nextDue: '2027-01-01' });
  await page.reload();
  await openPet(page);
  await expect(entries(page)).toContainText('Rabies');
  await page.getByRole('button', { name: 'One-page summary' }).click();
  await expect(page.locator('#sheet')).toContainText('Rabies');
  expect(await readQr(page)).toBe('Pet: Biscuit\nRabies: due 2027-01-01');
});

test('records are sent nowhere', async ({ page }) => {
  const requests = [];
  page.context().on('request', (request) => requests.push(request));
  await addPet(page);
  await openPet(page);
  await addEntry(page, { name: 'Rabies', date: '2026-01-01' });
  await page.getByRole('button', { name: 'One-page summary' }).click();
  await page.reload();
  expect(requests.length).toBeGreaterThan(0);
  for (const request of requests) {
    expect(request.url().startsWith(url) || request.url().startsWith('data:')).toBe(true);
    expect(request.method()).toBe('GET');
    expect(request.url()).not.toContain('Biscuit');
  }
});
