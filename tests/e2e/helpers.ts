// Shared steps for the browser tests. All pets here are made up.
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { expect, test as base, type Locator, type Page } from '@playwright/test';
import { preview } from 'vite';

export const NOW = new Date('2026-12-31T12:00:00-05:00');
export const root = fileURLToPath(new URL('../..', import.meta.url));
export const fixture = (name: string) => `${root}tests/fixtures/${name}`;

async function freePort() {
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const { port } = probe.address() as { port: number };
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

/** Serves the built app, the same way "npm start" does. */
export async function startApp(port?: number) {
  port ??= await freePort();
  const server = await preview({ root, configFile: `${root}vite.config.ts`, preview: { port }, logLevel: 'error' });
  let open = true;
  return {
    port,
    url: `http://127.0.0.1:${port}/`,
    async stop() {
      if (!open) return;
      open = false;
      if ('closeAllConnections' in server.httpServer) server.httpServer.closeAllConnections();
      await server.close();
    },
  };
}

export const test = base.extend<{ app: Awaited<ReturnType<typeof startApp>> }>({
  app: async ({}, use) => {
    const app = await startApp();
    await use(app);
    await app.stop();
  },
  page: async ({ page }, use) => {
    const faults: string[] = [];
    page.on('pageerror', (error) => faults.push(error.message));
    await page.clock.setFixedTime(NOW);
    await use(page);
    expect(faults, 'errors in the page').toEqual([]);
  },
});

/** What is really saved in the browser's database. */
export function saved(page: Page) {
  return page.evaluate(() => new Promise<any[]>((resolve, reject) => {
    const open = indexedDB.open('pet-passport-v2');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const all = open.result.transaction('pets').objectStore('pets').index('added').getAll();
      all.onsuccess = () => {
        open.result.close();
        resolve(all.result.map((pet) => ({
          ...pet,
          entries: pet.entries.map(({ clippings, ...entry }: any) => entry),
          photo: pet.photo === undefined ? undefined : String(pet.photo),
        })));
      };
    };
  }));
}

/** Puts pets in as version 1 would have, before the app first opens. */
export async function startWith(page: Page, url: string, pets: object[]) {
  await page.addInitScript((text) => localStorage.setItem('pet-passport', text), JSON.stringify({ pets }));
  await page.goto(url);
}

export async function openSamplePassport(page: Page, url: string) {
  await page.goto(url);
  await expect(page.getByRole('heading', { name: 'Biscuit', level: 1 })).toBeVisible();
}

export const openScan = (page: Page) => page.getByRole('link', { name: 'Scan a vet paper' }).click();

export const found = (page: Page) => page.getByRole('region', { name: 'What was found' });
export const rows = (page: Page) => found(page).locator('ol > li');
export const row = (page: Page, name: string) => found(page).getByRole('listitem', { name, exact: true });
export const addButton = (page: Page) => page.getByRole('button', { name: 'Add to passport' });

export async function scanSample(page: Page, title = 'Clinic record') {
  await openScan(page);
  await page.getByRole('button', { name: title }).click();
  await expect(found(page)).toBeVisible();
}

export async function upload(page: Page, file: string | { name: string; mimeType: string; buffer: Buffer }) {
  await page.getByLabel('Choose a photo').setInputFiles(typeof file === 'string' ? fixture(file) : file);
}

/** [name, "Given: …", "Next due: …"] for every item found. */
export async function readRows(page: Page) {
  const list: string[][] = [];
  for (const item of await rows(page).all()) {
    const dates = await item.getByRole('button', { name: /Show on the paper/ }).all();
    list.push([
      (await item.getAttribute('aria-label'))!,
      ...(await Promise.all(dates.map(async (d) => (await d.getAttribute('aria-label'))!.replace('. Show on the paper.', '')))),
    ]);
  }
  return list;
}

/** Answers both questions about the unclear date on the clinic record. */
export async function confirmClinic(page: Page) {
  const item = row(page, 'Leptospirosis');
  await item.getByRole('button', { name: '04 Mar 2026', exact: true }).click();
  await item.getByRole('button', { name: '04 Mar 2027', exact: true }).click();
}

export async function fillDate(scope: Locator, label: string, day: string, month: string, year: string) {
  await scope.getByLabel(`${label}: day`).fill(day);
  await scope.getByLabel(`${label}: month`).selectOption({ label: month });
  await scope.getByLabel(`${label}: year`).fill(year);
}
