// The online demo lives in a folder of a website, like name.github.io/pet-health-passport/.
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { expect } from '@playwright/test';
import { openSamplePassport, root, scanSample, test } from './helpers';

const HOME = '/pet-health-passport/';
const KINDS: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.gz': 'application/gzip',
};

test('the online demo works in a folder of a website, and then offline', async ({ page, context }) => {
  execFileSync('bash', ['site.sh'], { cwd: root });
  const missing: string[] = [];
  const server = createServer(async (request, answer) => {
    const path = new URL(request.url!, 'http://localhost').pathname;
    const name = path === HOME ? 'index.html' : path.slice(HOME.length);
    try {
      if (!path.startsWith(HOME)) throw new Error('outside the folder');
      const file = await readFile(`${root}site/${name}`);
      answer.writeHead(200, { 'Content-Type': KINDS[extname(name)] ?? 'application/octet-stream' }).end(file);
    } catch {
      missing.push(path);
      answer.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as { port: number };

  try {
    await openSamplePassport(page, `http://127.0.0.1:${port}${HOME}`);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await scanSample(page);
    await expect(page.getByRole('heading', { name: /Found \d+ items/ })).toBeVisible();
    expect(missing).toEqual([]);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
