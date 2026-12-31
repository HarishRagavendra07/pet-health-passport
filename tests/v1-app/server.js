// A small web server that shows the app on your own computer only.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const HTML = 'text/html; charset=utf-8';
const JS = 'text/javascript; charset=utf-8';

// Only these files can be asked for.
const FILES = {
  '/': ['index.html', HTML],
  '/index.html': ['index.html', HTML],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/app.js': ['app.js', JS],
  '/records.js': ['records.js', JS],
  '/sw.js': ['sw.js', JS],
  '/vendor/qrcode.js': ['vendor/qrcode.js', JS],
};

export function createAppServer() {
  return createServer(async (request, response) => {
    const path = request.url.split('?')[0];
    if (!Object.hasOwn(FILES, path)) {
      response.writeHead(404).end('Not found');
      return;
    }
    const [file, type] = FILES[path];
    const body = await readFile(new URL(file, import.meta.url));
    response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' }).end(body);
  });
}

// Start the server when run as "node server.js".
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.env.PORT) || 8000;
  createAppServer().listen(port, '127.0.0.1', () => {
    console.log(`Open http://127.0.0.1:${port} in your browser. Press Ctrl+C to stop.`);
  });
}
