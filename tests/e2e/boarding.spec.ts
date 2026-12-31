// "Ready for boarding?" on screen.
import { expect, type Page } from '@playwright/test';
import { fillDate, startWith, test } from './helpers';

const entry = (id: string, name: string, date: string, nextDue: string) =>
  ({ id, kind: 'shot', name, date, nextDue });
const PETS = [
  {
    id: 'a', name: 'Juno', type: 'Dog', birth: '2020-01-01',
    entries: [
      entry('1', 'Day before', '2026-01-01', '2027-07-14'),
      entry('2', 'On the day', '2026-01-01', '2027-07-15'),
      entry('3', 'Rabies', '2023-01-01', '2024-01-01'),
      entry('4', 'Rabies', '2026-01-01', '2029-01-01'),
    ],
  },
  { id: 'b', name: 'Nobody', type: 'Cat', birth: '2024-01-01', entries: [] },
];

const card = (page: Page) => page.getByTestId('boarding-result');
const names = (page: Page, heading: string) =>
  card(page).locator('section', { has: page.getByRole('heading', { name: heading }) }).locator('strong');

test('shows what will be out of date on the chosen day', async ({ page, app }) => {
  await startWith(page, app.url, PETS);
  await page.getByRole('link', { name: 'Ready for boarding?' }).click();
  await expect(card(page)).toContainText('No day chosen yet');

  await page.getByRole('button', { name: 'Next summer' }).click(); // 15 July 2027
  await expect(card(page)).toContainText('On 15 Jul 2027');
  await expect(card(page)).toContainText('1 out of date by then');
  await expect(names(page, 'Out of date')).toHaveText(['Day before']);
  // Due that day is fine, and the newer rabies dose clears the old one.
  await expect(names(page, 'Still in date')).toHaveText(['On the day', 'Rabies']);

  await fillDate(page.locator('main'), 'Day of the stay', '1', 'January', '2026');
  await expect(page.getByRole('alert')).toContainText('Pick today or a later day');
  await expect(card(page)).toContainText('No day chosen yet');
});

test('a pet with no records is never shown as ready', async ({ page, app }) => {
  await startWith(page, app.url, PETS);
  await page.getByRole('navigation', { name: 'Pets' }).getByRole('link', { name: 'Nobody' }).click();
  await page.getByRole('link', { name: 'Ready for boarding?' }).click();
  for (const shortcut of ['In two weeks', 'In three months', 'Next summer']) {
    await page.getByRole('button', { name: shortcut }).click();
    await expect(card(page)).toContainText('Cannot tell: no records saved');
    await expect(card(page)).not.toContainText(/nothing out of date|in date|ready/i);
  }
});
