// Copies the text reader's files (program and English language data) out of
// node_modules, so the app serves them itself and never fetches them online.
import { cpSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = `${root}static/reader`;
mkdirSync(out, { recursive: true });

const files = [
  'tesseract.js/dist/worker.min.js',
  'tesseract.js/dist/worker.min.js.LICENSE.txt',
  'tesseract.js-core/LICENSE',
  // The browser picks one of these three, depending on what its processor can do.
  'tesseract.js-core/tesseract-core-lstm.wasm.js',
  'tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  'tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js',
  '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
];
for (const file of files) cpSync(`${root}node_modules/${file}`, `${out}/${file.split('/').pop()}`);
console.log(`Copied ${files.length} text reader files to static/reader.`);
