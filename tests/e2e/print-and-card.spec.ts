// The one-page summary, the share card and their QR codes.
import { readFile } from 'node:fs/promises';
import { expect, type Page } from '@playwright/test';
import { startWith, test } from './helpers';
import { readQr } from './read-qr';

// Screenshots of the sheet are taken at print-like sharpness.
test.use({ deviceScaleFactor: 3 });

const entry = (i: number, name: string, date: string, nextDue: string) =>
  ({ id: `e${i}`, kind: i % 5 === 4 ? 'treatment' : 'shot', name, date, nextDue });

async function openSummary(page: Page, url: string, name: string, entries: object[]) {
  await startWith(page, url, [{ id: 'p', name, type: 'Dog', birth: '2015-01-01', entries }]);
  await page.getByRole('link', { name: 'Print summary' }).click();
  await expect(page.locator('#sheet[data-ready]')).toBeVisible();
  await expect(page.locator('#qr svg')).toBeVisible();
}

async function pageCount(page: Page, format: 'A4' | 'Letter') {
  const pdf = await page.pdf({ format, printBackground: true });
  return pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)!.length;
}

// 50 records, including an old late one that must not be cut.
const fifty = (name: string) => [
  entry(0, 'Old late shot', '2016-01-01', '2017-01-01'),
  ...Array.from({ length: 49 }, (_, i) => entry(i + 1, `${name} ${i}`,
    `2025-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`, '2028-01-01')),
];
const bodyRows = (page: Page) => page.locator('#sheet tbody tr');

for (const [label, name] of [['short', 'Shot'], ['very long', 'W'.repeat(55)]]) {
  test(`50 records with ${label} names print as one page and count what is left off`, async ({ page, app }) => {
    await openSummary(page, app.url, 'Biscuit', fifty(name));
    await expect(page.locator('#late')).toContainText('Old late shot');
    const shown = await bodyRows(page).count();
    expect(shown).toBeGreaterThan(5);
    expect(shown).toBeLessThan(50);
    await expect(page.locator('#left-off')).toHaveText(`${50 - shown} older items are left off this page.`);
    expect(await pageCount(page, 'A4')).toBe(1);
    expect(await pageCount(page, 'Letter')).toBe(1);
  });
}

test('very many late items still print on one page and are counted', async ({ page, app }) => {
  await openSummary(page, app.url, 'Biscuit',
    Array.from({ length: 70 }, (_, i) => entry(i, `Late ${i}`, '2020-01-01', '2021-01-01')));
  const shown = await bodyRows(page).count();
  await expect(page.locator('#left-off')).toHaveText(`${70 - shown} more late items are left off this page.`);
  expect(await pageCount(page, 'Letter')).toBe(1);
});

test('the page counter does see a second page', async ({ page, app }) => {
  await openSummary(page, app.url, 'Biscuit', fifty('Shot'));
  await page.locator('#sheet').evaluate((sheet) => { sheet.style.height = '400mm'; });
  expect(await pageCount(page, 'Letter')).toBe(2);
});

const ACCENTS = [
  entry(0, 'Leptospirose (rappel) é', '2026-01-01', '2028-01-01'),
  entry(1, 'Rabies', '2024-01-01', '2025-01-01'),
];
const FACTS = 'Pet: Zoë Müller (Dog)\nBorn: 2015-01-01\nRabies: late, was due 2025-01-01\nLeptospirose (rappel) é: due 2028-01-01';

test('the QR codes on the sheet and the card read back, with accents', async ({ page, app }) => {
  await openSummary(page, app.url, 'Zoë Müller', ACCENTS);
  expect(await readQr(page.locator('#qr'))).toBe(FACTS);

  await page.goBack();
  await page.getByRole('link', { name: 'Share card' }).click();
  const card = page.getByRole('img', { name: /Passport card for Zoë Müller/ });
  await expect(card).toBeVisible();
  expect(await readQr(card)).toBe(FACTS);

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Save picture' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('Zoë-Müller-passport.png');
  const file = await readFile(await download.path());
  expect(file.subarray(1, 4).toString()).toBe('PNG');
  expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([1080, 1600]);
});

test('with too many facts, the QR code and the page say the list is cut short', async ({ page, app }) => {
  await openSummary(page, app.url, 'Zoë',
    Array.from({ length: 50 }, (_, i) => entry(i, `Vaccin numéro ${i}`, '2026-01-01', '2028-01-01')));
  const text = await readQr(page.locator('#qr'));
  const left = Number(/LIST CUT SHORT: (\d+) more not shown$/.exec(text)![1]);
  expect(text.split('\n').length - 3 + left).toBe(50);
  await expect(page.locator('figcaption')).toHaveText(`QR list is cut short: ${left} are not in it.`);
  expect(await pageCount(page, 'Letter')).toBe(1);

  await page.goBack();
  await page.getByRole('link', { name: 'Share card' }).click();
  const card = page.getByRole('img', { name: /Passport card/ });
  await expect(card).toBeVisible();
  expect(await readQr(card)).toBe(text);
});
