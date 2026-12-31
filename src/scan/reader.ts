// The whole scan, from a photo file to the list of things found on it.
// Everything happens in the browser. The text reader's files come from this app.
import { createWorker, PSM, type Worker } from 'tesseract.js';
import { cleanForReading, crop, enlarge, findSheet, findTilt, openPhoto, rotate, ScanProblem, sharpness } from './image';
import { parseLines, type Line, type Reading } from './parse';

// Below this the photo is blank or too blurry to read (sharp print scores far higher).
const SHARP_ENOUGH = 18;

export interface ScanResult extends Reading {
  /** The straightened and trimmed photo. The boxes of the items are positions on it. */
  paper: HTMLCanvasElement;
}

export interface ScanHooks {
  /** Called with the straightened photo before reading starts. */
  onPaper(paper: HTMLCanvasElement): void;
  onProgress(fraction: number): void;
  signal: AbortSignal;
}

const BLURRY =
  'This photo is blank or too blurry to read. Hold the phone still, in good light, and try again.';

async function startReader(onProgress: (fraction: number) => void) {
  const folder = new URL('reader/', document.baseURI).href;
  const worker = await createWorker('eng', 1, {
    workerPath: `${folder}worker.min.js`,
    corePath: folder,
    langPath: folder,
    workerBlobURL: false,
    cacheMethod: 'none', // the app's offline copy already keeps these files
    logger: (message) => {
      if (message.status === 'recognizing text') onProgress(message.progress);
    },
    errorHandler: () => {}, // errors also reject the call that caused them
  });
  // Treat the page as one block, so that a table row stays one line.
  await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
  return worker;
}

// The reader does best with large letters, so small photos are enlarged for it.
const READING_WIDTH = 2200;

async function readLines(worker: Worker, paper: HTMLCanvasElement): Promise<Line[]> {
  const scale = Math.min(2, Math.max(1, READING_WIDTH / paper.width));
  const picture = cleanForReading(enlarge(paper, scale));
  const { data } = await worker.recognize(picture, {}, { blocks: true });
  return (data.blocks ?? [])
    .flatMap((block) => block.paragraphs)
    .flatMap((paragraph) => paragraph.lines)
    .map((line) => ({
      words: line.words.map((word) => ({
        text: word.text,
        confidence: word.confidence,
        box: { // back to positions on the photo as shown
          x: word.bbox.x0 / scale,
          y: word.bbox.y0 / scale,
          width: (word.bbox.x1 - word.bbox.x0) / scale,
          height: (word.bbox.y1 - word.bbox.y0) / scale,
        },
      })),
    }));
}

/** Reads a photo. `turns` is how many quarter turns the user asked for. */
export async function scanPhoto(file: Blob, turns: number, hooks: ScanHooks): Promise<ScanResult> {
  let photo = await openPhoto(file);
  if (turns % 4) photo = rotate(photo, (turns % 4) * 90);
  if (sharpness(photo) < SHARP_ENOUGH) throw new ScanProblem(BLURRY);

  const tilt = findTilt(photo);
  // Straighten, then cut away the table around the sheet.
  const level = tilt ? rotate(photo, tilt, '#000') : photo;
  const paper = crop(level, findSheet(level));
  hooks.onPaper(paper);

  let worker: Worker | undefined;
  const stop = () => void worker?.terminate();
  hooks.signal.addEventListener('abort', stop);
  try {
    worker = await startReader(hooks.onProgress);
    hooks.signal.throwIfAborted();
    const lines = await readLines(worker, paper);
    const reading = parseLines(lines);
    if (!reading.items.length && !reading.skipped.length) {
      throw new ScanProblem(
        'No shots or treatments with dates were found. If the paper is sideways, turn it and try again. You can also type records by hand.',
      );
    }
    return { paper, ...reading };
  } catch (error) {
    if (error instanceof ScanProblem || hooks.signal.aborted) throw error;
    console.error(error);
    throw new ScanProblem('The text reader could not start. Reload the page and try again.');
  } finally {
    hooks.signal.removeEventListener('abort', stop);
    stop();
  }
}
