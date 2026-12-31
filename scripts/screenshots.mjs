// Takes the pictures in docs/ from the real app, using only the made-up sample
// pets. Run "npm run screenshots".
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = 8765;
const server = await preview({ root, preview: { port }, logLevel: 'error' });
const browser = await chromium.launch();

async function open(width, height) {
  const context = await browser.newContext({ viewport: { width, height }, locale: 'en-US', reducedMotion: 'reduce' });
  const page = await context.newPage();
  // A fixed day, so the pictures look the same each time.
  await page.clock.setFixedTime(new Date('2026-12-31T12:00:00'));
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.getByRole('heading', { name: 'Biscuit', level: 1 }).waitFor();
  return page;
}

const save = (page, name, options) => page.screenshot({ path: `${root}docs/${name}.png`, ...options });

const wide = await open(1280, 866);
await save(wide, 'passport');

await wide.getByRole('link', { name: 'Scan a vet paper' }).click();
await wide.getByRole('button', { name: 'Clinic record' }).click();
await wide.getByRole('region', { name: 'What was found' }).waitFor({ timeout: 60_000 });
// Open the close-up of the unclear date.
await wide.getByRole('listitem', { name: 'Leptospirosis', exact: true })
  .getByRole('button', { name: /Show on the paper/ }).first().click();
await wide.getByRole('img', { name: /Close-up of the date given/ }).waitFor();
await wide.evaluate(() => {
  const item = document.querySelector('[aria-label="Leptospirosis"]');
  window.scrollBy(0, item.getBoundingClientRect().top - 20);
});
await save(wide, 'scan');

await wide.getByRole('link', { name: "Back to Biscuit's passport" }).click();
await wide.getByRole('link', { name: 'Share card' }).click();
await wide.getByRole('img', { name: /Passport card/ }).waitFor();
await save(wide, 'card');

const phone = await open(375, 812);
await phone.getByRole('link', { name: 'Ready for boarding?' }).click();
await phone.getByRole('button', { name: 'Next summer' }).click();
await phone.getByText('out of date by then').waitFor();
await save(phone, 'boarding', { fullPage: true });

await browser.close();
await server.close();
console.log('Screenshots saved in docs/.');
