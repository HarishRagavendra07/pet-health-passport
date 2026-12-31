// Paper to Passport, read by the real text reader in a real browser.
import { expect, type Page } from '@playwright/test';
import {
  addButton, confirmClinic, fillDate, found, openSamplePassport, openScan, readRows, row, rows,
  saved, scanSample, test, upload,
} from './helpers';

const row3 = (name: string, given: string, due: string) => [name, `Given: ${given}`, `Next due: ${due}`];

const SAMPLES = {
  'Clinic record': [ // tilted 4.5 degrees and creased
    row3('Rabies', '12 Nov 2026', '12 Nov 2029'),
    row3('DHPP', '12 Nov 2026', '12 Nov 2027'),
    row3('Bordetella', '12 Nov 2026', '12 Nov 2027'),
    row3('Leptospirosis', '04 Mar 2026', '04 Mar 2027'),
    row3('Flea and tick treatment', '18 Dec 2026', '18 Jan 2027'),
  ],
  'Cat certificate': [
    row3('FVRCP', '14 Sep 2026', '14 Sep 2027'),
    row3('Rabies', '14 Sep 2026', '14 Sep 2027'),
    row3('FeLV', '02 Oct 2026', '02 Oct 2027'),
  ],
  'Boarding slip': [ // tilted 6 degrees the other way
    row3('Bordetella', '21 Aug 2026', '21 Aug 2027'),
    row3('Canine influenza', '21 Aug 2026', '21 Aug 2027'),
    row3('Deworming', '30 Oct 2026', '30 Jan 2027'),
    row3('Heartworm prevention', '05 Dec 2026', '05 Jan 2027'),
  ],
};

for (const [title, expected] of Object.entries(SAMPLES)) {
  test(`${title}: the expected names and dates are read`, async ({ page, app }) => {
    await openSamplePassport(page, app.url);
    await scanSample(page, title);
    expect(await readRows(page)).toEqual(expected);
  });
}

test('the demo: scan, look closer, confirm, add, and the late mark clears', async ({ page, app }) => {
  await openSamplePassport(page, app.url);
  const headline = page.getByTestId('headline');
  await expect(headline).toHaveText('1 late, 1 due soon');
  const before = await saved(page);

  await openScan(page);
  await page.getByRole('button', { name: 'Clinic record' }).click();
  await expect(page.getByTestId('scan-line')).toBeAttached();
  await expect(rows(page)).toHaveCount(5);

  await row(page, 'Rabies').getByRole('button', { name: /^Next due/ }).click();
  const closeUp = row(page, 'Rabies').getByRole('img', { name: 'Close-up of the next due date of Rabies on your paper' });
  await expect(closeUp).toBeVisible();
  const size = await closeUp.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]);
  // A picture of the date only: much wider than tall, but not the whole line.
  expect(size[0] / size[1]).toBeGreaterThan(1.5);
  expect(size[0] / size[1]).toBeLessThan(10);

  // Nothing can be added until the unclear date is confirmed.
  const unsure = row(page, 'Leptospirosis');
  await expect(unsure.getByText('Check this')).toBeVisible();
  await addButton(page).click();
  await expect(found(page).getByRole('alert').filter({ hasText: 'needs checking' })).toBeVisible();
  await expect(unsure).toBeFocused();
  expect(await saved(page)).toEqual(before);

  await unsure.getByRole('button', { name: '03 Apr 2026', exact: true }).click();
  await unsure.getByRole('button', { name: '04 Mar 2027', exact: true }).click();
  await expect(unsure.getByText('Check this')).toBeHidden();
  await addButton(page).click();

  await expect(page.getByRole('status')).toContainText("5 records added to Biscuit's passport. Nothing is late any more.");
  await expect(headline).toHaveText('2 due soon, nothing late');
  const biscuit = (await saved(page))[0];
  expect(biscuit.entries).toHaveLength(before[0].entries.length + 5);
  expect(biscuit.entries.find((e: any) => e.name === 'Leptospirosis'))
    .toMatchObject({ date: '2026-04-03', nextDue: '2027-03-04' });

  // The close-up stays with the record after a reload.
  await page.reload();
  await page.getByRole('button', { name: '18 Jan 2027: show on the paper' }).click();
  await expect(page.getByRole('img', { name: /Close-up of the next due date of Flea/ })).toBeVisible();
});

test('scanning the same paper twice warns, and adds repeats only if asked', async ({ page, app }) => {
  await openSamplePassport(page, app.url);
  await scanSample(page);
  await confirmClinic(page);
  await addButton(page).click();
  await expect(page.getByRole('status')).toBeVisible();
  const once = await saved(page);

  await scanSample(page);
  await expect(found(page).getByText("Already in Biscuit's passport.")).toHaveCount(5);
  await expect(addButton(page)).toBeDisabled();
  await expect(found(page)).toContainText('There is nothing new to add.');
  expect(await saved(page)).toEqual(once);

  await row(page, 'Rabies').getByLabel('Add it anyway').check();
  await addButton(page).click();
  await expect(page.getByRole('status')).toContainText('1 record added');
  expect((await saved(page))[0].entries).toHaveLength(once[0].entries.length + 1);
});

async function readPhoto(page: Page, file: string) {
  await openScan(page);
  await upload(page, file);
  await page.getByRole('button', { name: 'Read this paper' }).click();
  await expect(found(page)).toBeVisible();
}

test('other column titles and brand names are understood', async ({ page, app }) => {
  await openSamplePassport(page, app.url);
  await readPhoto(page, 'expires.jpg');
  expect(await readRows(page)).toEqual([
    row3('Rabies', '22 May 2026', '22 May 2027'),
    row3('Simparica Trio', '30 Nov 2026', '30 Dec 2026'),
  ]);
  await expect(page.getByRole('region', { name: 'Lines not understood' })).toBeHidden();
});

test('a line that is not understood is shown, and can be added', async ({ page, app }) => {
  await openSamplePassport(page, app.url);
  await readPhoto(page, 'sentences.jpg');
  expect(await readRows(page)).toEqual([
    row3('Bordetella', '02 Sep 2026', '02 Sep 2027'),
    row3('Deworming', '01 Dec 2026', '01 Mar 2027'),
  ]);
  const missed = page.getByRole('region', { name: 'Lines not understood' });
  await expect(missed).toContainText('1 line was not understood');
  await expect(missed).toContainText('Zylkene capsules given 20 December 2026');
  await missed.getByRole('button', { name: /^Add this line/ }).click();
  await expect(missed).toBeHidden();
  const added = row(page, 'Zylkene capsules');
  await expect(added).toBeFocused();
  await added.getByRole('button', { name: 'It is right' }).click();
  await addButton(page).click();
  await expect(page.getByRole('status')).toContainText('3 records added');
  expect((await saved(page))[0].entries.map((e: any) => e.name)).toContain('Zylkene capsules');
});

test('the pet can be changed while checking, without losing the scan', async ({ page, app }) => {
  await openSamplePassport(page, app.url);
  const before = await saved(page);
  await scanSample(page, 'Cat certificate');
  await found(page).getByLabel('Add to').selectOption({ label: 'Miso' });
  await expect(rows(page)).toHaveCount(3);
  await row(page, 'FeLV').getByRole('button', { name: 'It is right' }).click();
  await addButton(page).click();
  await expect(page.getByRole('status')).toContainText("3 records added to Miso's passport");
  const after = await saved(page);
  expect(after[0]).toEqual(before[0]);
  expect(after[1].entries).toHaveLength(before[1].entries.length + 3);
});

test('if the pet is deleted in another tab, the scan is dropped, not moved', async ({ page, context, app }) => {
  await openSamplePassport(page, app.url);
  await scanSample(page);
  const other = await context.newPage();
  await other.goto(app.url);
  await other.getByRole('button', { name: 'Edit pet' }).click();
  await other.getByRole('button', { name: 'Delete pet' }).click();
  await other.getByRole('button', { name: 'Delete pet and records' }).click();
  await expect(page.getByRole('heading', { name: 'Miso', level: 1 })).toBeVisible();
  await expect(found(page)).toBeHidden();
  expect((await saved(page)).map((p) => p.name)).toEqual(['Miso']);
});

test('impossible dates, future given dates and early due dates are refused', async ({ page, app }) => {
  await openSamplePassport(page, app.url);
  await scanSample(page);
  await confirmClinic(page);
  const before = await saved(page);
  const item = row(page, 'Rabies');
  await item.getByRole('button', { name: 'Change' }).click();

  const refused = async (message: string) => {
    await addButton(page).click();
    await expect(item.getByRole('alert')).toContainText(message);
    await expect(page).toHaveURL(/\/scan$/);
    expect(await saved(page)).toEqual(before);
  };
  await fillDate(item, 'Date given', '30', 'February', '2026');
  await refused('Date given is missing or is not a real date');
  await fillDate(item, 'Date given', '1', 'January', '2027');
  await refused('Date given is in the future');
  await fillDate(item, 'Date given', '12', 'November', '2026');
  await fillDate(item, 'Next due', '11', 'November', '2026');
  await refused('Next due date is before the date given');
  await fillDate(item, 'Next due', '31', 'April', '2027');
  await refused('Next due date is not a real date');

  // The same rules apply when typing by hand.
  await page.getByRole('button', { name: 'Cancel, save nothing' }).click();
  await page.getByRole('button', { name: 'Add by hand' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('Rabies');
  await fillDate(dialog, 'Date given', '29', 'February', '2026');
  await dialog.getByRole('button', { name: 'Save record' }).click();
  await expect(dialog.getByRole('alert')).toContainText('not a real date');
  await fillDate(dialog, 'Date given', '1', 'January', '2027');
  await dialog.getByRole('button', { name: 'Save record' }).click();
  await expect(dialog.getByRole('alert')).toContainText('in the future');
  await fillDate(dialog, 'Date given', '2', 'December', '2026');
  await fillDate(dialog, 'Next due, if your vet gave one', '1', 'December', '2026');
  await dialog.getByRole('button', { name: 'Save record' }).click();
  await expect(dialog.getByRole('alert')).toContainText('before the date given');
  expect(await saved(page)).toEqual(before);
});

const notAPicture = { name: 'record.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a picture at all') };
for (const [label, file, message] of [
  ['a blurry photo', 'blurry.jpg', 'blank or too blurry'],
  ['a blank photo', 'blank.jpg', 'blank or too blurry'],
  ['a file that is not a picture', notAPicture, 'not a picture we can open'],
  ['a letter with no shots', 'letter.jpg', 'No shots or treatments with dates were found'],
] as const) {
  test(`${label} shows a friendly message and saves nothing`, async ({ page, app }) => {
    await openSamplePassport(page, app.url);
    const before = await saved(page);
    await openScan(page);
    await upload(page, file);
    // A real picture is first shown, so it can be turned.
    const read = page.getByRole('button', { name: 'Read this paper' });
    if (file !== notAPicture) await read.click();
    await expect(page.getByRole('alert')).toContainText(message);
    await expect(found(page)).toBeHidden();
    expect(await saved(page)).toEqual(before);
  });
}

test('a sideways photo can be turned and then read', async ({ page, app }) => {
  await openSamplePassport(page, app.url);
  await openScan(page);
  await upload(page, 'sideways.jpg');
  const shape = () => page.getByRole('img', { name: 'Your vet paper' })
    .evaluate((img: HTMLImageElement) => `${img.naturalWidth}x${img.naturalHeight}`);
  await expect.poll(shape).toBe('1400x1500');
  await page.getByRole('button', { name: 'Turn left' }).click();
  await expect.poll(shape).toBe('1500x1400');
  await page.getByRole('button', { name: 'Read this paper' }).click();
  await expect(rows(page)).toHaveCount(3);
  expect(await readRows(page)).toEqual(SAMPLES['Cat certificate']);
});

async function leftWithNothingSaved(page: Page, before: unknown) {
  await expect(page.getByRole('heading', { name: 'Health timeline' })).toBeVisible();
  // Wait longer than a scan takes, in case one carried on in the background.
  await page.waitForTimeout(5000);
  expect(await saved(page)).toEqual(before);
}

test('cancelling while reading, or while checking, saves nothing', async ({ page, app }) => {
  await openSamplePassport(page, app.url);
  const before = await saved(page);

  await openScan(page);
  await page.getByRole('button', { name: 'Clinic record' }).click();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await leftWithNothingSaved(page, before);

  await scanSample(page);
  await confirmClinic(page);
  await page.getByRole('button', { name: 'Cancel, save nothing' }).click();
  await leftWithNothingSaved(page, before);
});
