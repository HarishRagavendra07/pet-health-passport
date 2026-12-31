// Pets and records, the sample pets, the keyboard and small screens.
import { expect, type Page } from '@playwright/test';
import { addButton, fillDate, openSamplePassport, rows, saved, startWith, test } from './helpers';

const petLinks = (page: Page) => page.getByRole('navigation', { name: 'Pets' }).getByRole('link');
const timeline = (page: Page) => page.getByRole('region', { name: 'Health timeline' }).getByRole('listitem');

test('the sample passport has one late shot, said in words and colour', async ({ page, app }) => {
  await openSamplePassport(page, app.url);
  await expect(petLinks(page)).toHaveText(['Biscuit', 'Miso']);
  await expect(page.getByText('Sample', { exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Portrait of Biscuit' }).first()).toBeVisible();
  const late = page.getByRole('img', { name: 'Late' });
  await expect(late).toHaveCount(1);
  await expect(late).toHaveCSS('color', 'rgb(157, 38, 27)');
  await expect(timeline(page).filter({ has: late })).toContainText('Bordetella');
});

test('a late treatment is marked too', async ({ page, app }) => {
  await startWith(page, app.url, [{
    id: 'p', name: 'Fig', type: 'Cat', birth: '2022-01-01',
    entries: [{ id: 't', kind: 'treatment', name: 'Flea drops', date: '2026-01-01', nextDue: '2026-02-01' }],
  }]);
  await expect(page.getByTestId('headline')).toHaveText('1 late');
  await expect(timeline(page).getByRole('img', { name: 'Late' })).toBeVisible();
});

test('sample pets go in one tap and stay gone', async ({ page, app }) => {
  await openSamplePassport(page, app.url);
  await page.getByRole('button', { name: 'Remove sample pets' }).click();
  await expect(page.getByRole('heading', { name: 'Start a passport' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Start a passport' })).toBeVisible();
  expect(await saved(page)).toEqual([]);
});

test('add, edit and delete pets and records; deleting asks first', async ({ page, app }) => {
  await openSamplePassport(page, app.url);
  const dialog = page.getByRole('dialog');

  await page.getByRole('button', { name: 'Add pet' }).click();
  await dialog.getByRole('button', { name: 'Add pet' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Pet name is empty');
  await dialog.getByLabel('Pet name').fill('Nori');
  await dialog.getByLabel('Type').fill('Cat');
  await fillDate(dialog, 'Birth date', '1', 'May', '2024');
  await dialog.getByLabel('Choose photo').setInputFiles({
    name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('nonsense'),
  });
  await expect(dialog.getByRole('alert')).toContainText('not a picture');
  await dialog.getByLabel('Choose photo').setInputFiles('static/samples/clinic-record.jpg');
  await expect(dialog.getByRole('img', { name: 'Portrait of Nori' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Add pet' }).click();
  await expect(page.getByRole('heading', { name: 'Nori', level: 1 })).toBeVisible();

  await page.getByRole('button', { name: 'Add by hand' }).click();
  await dialog.getByLabel('Name').fill('Rabies');
  await fillDate(dialog, 'Date given', '3', 'June', '2026');
  await dialog.getByRole('button', { name: 'Save record' }).click();
  await expect(timeline(page)).toHaveCount(1);

  await page.getByRole('button', { name: 'Edit Rabies given 03 Jun 2026' }).click();
  await fillDate(dialog, 'Next due, if your vet gave one', '3', 'June', '2027');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await page.reload();
  await expect(timeline(page)).toContainText('03 Jun 2027');
  await expect(page.getByRole('img', { name: 'Portrait of Nori' }).first()).toBeVisible();

  const remove = page.getByRole('button', { name: 'Delete Rabies given 03 Jun 2026' });
  await remove.click();
  await dialog.getByRole('button', { name: 'Keep it' }).click();
  await expect(timeline(page)).toHaveCount(1);
  await remove.click();
  await dialog.getByRole('button', { name: 'Delete record' }).click();
  await expect(page.getByText('No records yet. Scan a vet paper')).toBeVisible();

  await page.getByRole('button', { name: 'Edit pet' }).click();
  await dialog.getByRole('button', { name: 'Delete pet' }).click();
  await page.getByRole('button', { name: 'Keep it' }).click();
  await expect(petLinks(page)).toHaveCount(3);
  await dialog.getByRole('button', { name: 'Delete pet' }).click();
  await page.getByRole('button', { name: 'Delete pet and records' }).click();
  await expect(petLinks(page)).toHaveText(['Biscuit', 'Miso']);
  await page.reload();
  await expect(petLinks(page)).toHaveText(['Biscuit', 'Miso']);
});

/** Moves with Tab until the wanted control has the focus. */
async function tabTo(page: Page, name: string | RegExp, role: 'button' | 'link' = 'button') {
  const target = page.getByRole(role, { name, exact: typeof name === 'string' });
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press('Tab');
    if (await target.evaluateAll((all) => (all as Element[]).includes(document.activeElement!))) return;
  }
  throw new Error(`Tab never reached ${name}`);
}

test('the whole demo works with the keyboard alone', async ({ page, app }) => {
  await openSamplePassport(page, app.url);
  await tabTo(page, 'Scan a vet paper', 'link');
  await page.keyboard.press('Enter');
  await tabTo(page, /Clinic record/);
  await page.keyboard.press('Enter');
  await expect(rows(page)).toHaveCount(5);
  await tabTo(page, '04 Mar 2026');
  await page.keyboard.press('Enter');
  await tabTo(page, '04 Mar 2027');
  await page.keyboard.press('Enter');
  await tabTo(page, 'Add to passport');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('5 records added');
});

for (const width of [375, 1280]) {
  test(`every screen fits at ${width} pixels wide`, async ({ page, app }) => {
    await page.setViewportSize({ width, height: 800 });
    await openSamplePassport(page, app.url);
    const fits = async (where: string) => {
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(over, `sideways scrolling on ${where}`).toBeLessThanOrEqual(0);
    };
    await fits('the passport');
    await page.getByRole('link', { name: 'Ready for boarding?' }).click();
    await page.getByRole('button', { name: 'Next summer' }).click();
    await fits('boarding');
    await page.goBack();
    await page.getByRole('link', { name: 'Share card' }).click();
    await expect(page.getByRole('img', { name: /Passport card/ })).toBeVisible();
    await fits('the card');
    await page.goBack();
    await page.getByRole('link', { name: 'Print summary' }).click();
    await expect(page.locator('#sheet[data-ready]')).toBeVisible();
    await fits('the summary');
    await page.goBack();
    await page.getByRole('button', { name: 'Edit pet' }).click();
    await fits('the pet window');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await page.getByRole('link', { name: 'Scan a vet paper' }).click();
    await fits('choosing a photo');
    await page.getByRole('button', { name: 'Clinic record' }).click();
    await expect(addButton(page)).toBeVisible();
    await fits('checking');
    await rows(page).first().getByRole('button', { name: 'Change' }).click();
    await fits('changing an item');
  });
}

test('with reduced motion the results appear without moving', async ({ page, app }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSamplePassport(page, app.url);
  await page.getByRole('link', { name: 'Scan a vet paper' }).click();
  await page.getByRole('button', { name: 'Clinic record' }).click();
  await expect(rows(page)).toHaveCount(5);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});
