// With no network at all, and nothing sent anywhere else.
import { expect } from '@playwright/test';
import { addButton, confirmClinic, openSamplePassport, saved, scanSample, test } from './helpers';
import { readQr } from './read-qr';

test('with the network off: open, scan a sample, save it and show the card', async ({ page, context, app }) => {
  const elsewhere: string[] = [];
  const sent: string[] = [];
  context.on('request', (request) => {
    const address = request.url();
    if (!/^(blob|data):/.test(address) && !address.startsWith(app.url)) elsewhere.push(address);
    if (request.method() !== 'GET') sent.push(`${request.method()} ${address}`);
  });

  await openSamplePassport(page, app.url);
  // Wait until the app has saved itself for offline use.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);

  // Turn the network off and stop the server too, so nothing can answer.
  await context.setOffline(true);
  await app.stop();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Biscuit', level: 1 })).toBeVisible();

  await scanSample(page);
  await confirmClinic(page);
  await addButton(page).click();
  await expect(page.getByRole('status')).toContainText('5 records added');
  expect((await saved(page))[0].entries).toHaveLength(10);

  await page.getByRole('link', { name: 'Share card' }).click();
  const card = page.getByRole('img', { name: /Passport card for Biscuit/ });
  await expect(card).toBeVisible();
  expect(await readQr(card)).toContain('Leptospirosis: due 2027-03-04');

  expect(elsewhere).toEqual([]);
  expect(sent).toEqual([]);
});

test('the page is not allowed to reach other websites', async ({ page, app }) => {
  await openSamplePassport(page, app.url);
  const blocked = await page.evaluate(() => new Promise<string>((resolve) => {
    document.addEventListener('securitypolicyviolation', (e) => resolve(e.violatedDirective), { once: true });
    void fetch('https://example.com/').catch(() => {});
  }));
  expect(blocked).toBe('connect-src');
});
