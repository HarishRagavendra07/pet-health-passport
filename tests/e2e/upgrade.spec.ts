// Version 1 runs first, then version 2 takes over at the same web address,
// with the same browser data. tests/v1-app is version 1 as it was.
import { expect, type Page } from '@playwright/test';
import v1 from '../fixtures/v1-records.json' with { type: 'json' };
import { fillDate, root, saved, startApp, test } from './helpers';

async function startVersion1() {
  const { createAppServer } = await import(`${root}tests/v1-app/server.js`);
  const server = createAppServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    port,
    url: `http://127.0.0.1:${port}/`,
    stop: () => new Promise((resolve) => {
      server.closeAllConnections();
      server.close(resolve);
    }),
  };
}

const oldCopy = (page: Page) => page.evaluate(() => localStorage.getItem('pet-passport'));
const expected = (pets: any[]) => pets.map((pet, added) => ({ ...pet, added }));
const petLinks = (page: Page) => page.getByRole('navigation', { name: 'Pets' }).getByRole('link');

test('version 1 records move over unchanged, and changes to them stay', async ({ page }) => {
  const old = await startVersion1();
  await page.goto(old.url);
  await page.evaluate((text) => localStorage.setItem('pet-passport', text), JSON.stringify(v1));
  await page.reload();
  // Add one more pet through version 1 itself, and let its offline copy settle.
  const form = page.locator('#pet-form');
  await form.getByLabel('Pet name').fill('Biscotti');
  await form.getByLabel('Type').fill('Dog');
  await form.getByLabel('Birth date').fill('2022-08-09');
  await form.getByRole('button', { name: 'Add pet' }).click();
  await expect(page.getByRole('button', { name: 'Biscotti (Dog)' })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  const before = await oldCopy(page);
  const pets = JSON.parse(before!).pets;
  expect(pets).toHaveLength(4);
  await old.stop();

  const app = await startApp(old.port);
  try {
    await page.reload();
    await expect(petLinks(page)).toHaveText(['Zoë Müller', 'Pip', 'Rex', 'Biscotti']); // no sample pets
    expect(await saved(page)).toEqual(expected(pets));
    await page.reload();
    await expect(petLinks(page)).toHaveCount(4);
    expect(await saved(page)).toEqual(expected(pets));
    for (const text of ['Leptospirose (rappel) é', '10 Jan 2027', 'Deworming', 'Not given']) {
      await expect(page.locator('main')).toContainText(text);
    }
    expect(await oldCopy(page)).toBe(before); // the safety net is untouched

    // Edit one pet and delete another.
    await page.getByRole('button', { name: 'Edit pet' }).click();
    await page.getByRole('dialog').getByLabel('Pet name').fill('Zoë the cat');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await petLinks(page).filter({ hasText: 'Rex' }).click();
    await page.getByRole('button', { name: 'Edit pet' }).click();
    await page.getByRole('button', { name: 'Delete pet' }).click();
    await page.getByRole('button', { name: 'Delete pet and records' }).click();
    await expect(petLinks(page)).toHaveText(['Zoë the cat', 'Pip', 'Biscotti']);

    await page.reload();
    await expect(petLinks(page)).toHaveText(['Zoë the cat', 'Pip', 'Biscotti']);
    expect((await saved(page)).map((p) => p.name)).toEqual(['Zoë the cat', 'Pip', 'Biscotti']);

    // Deleting every pet must not bring the old ones, or the samples, back.
    for (let left = 3; left > 0; left--) {
      await petLinks(page).first().click();
      await page.getByRole('button', { name: 'Edit pet' }).click();
      await page.getByRole('button', { name: 'Delete pet' }).click();
      await page.getByRole('button', { name: 'Delete pet and records' }).click();
      await expect(petLinks(page)).toHaveCount(left - 1);
    }
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Start a passport' })).toBeVisible();
    expect(await saved(page)).toEqual([]);
  } finally {
    await app.stop();
  }
});

test('damaged version 1 records are reported and left alone', async ({ page, app }) => {
  await page.addInitScript(() => localStorage.setItem('pet-passport', '{broken'));
  await page.goto(app.url);
  await expect(page.getByRole('alert')).toContainText('version 1 records could not be read');
  expect(await saved(page)).toEqual([]); // no sample pets on top of them
  expect(await oldCopy(page)).toBe('{broken');
  // The app still works.
  await page.getByRole('button', { name: 'Add your pet' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Pet name').fill('Nori');
  await dialog.getByLabel('Type').fill('Cat');
  await fillDate(dialog, 'Birth date', '1', 'May', '2024');
  await dialog.getByRole('button', { name: 'Add pet' }).click();
  await expect(page.getByRole('heading', { name: 'Nori', level: 1 })).toBeVisible();
  expect(await oldCopy(page)).toBe('{broken');
});
