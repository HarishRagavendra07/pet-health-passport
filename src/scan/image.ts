// Gets a photo ready for reading: opens it, turns it, straightens it,
// evens out shadows and checks that it is sharp enough.
import type { Clippings } from '../records/types';
import type { Box } from './parse';

const LONGEST_SIDE = 2000;

export class ScanProblem extends Error {}

export function newCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  return { canvas, context };
}

/** Opens a picture file, the right way up, no larger than we need. */
export async function openPhoto(file: Blob): Promise<HTMLCanvasElement> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new ScanProblem('That file is not a picture we can open. Choose a JPG, PNG or WebP photo.');
  }
  const scale = Math.min(1, LONGEST_SIDE / Math.max(bitmap.width, bitmap.height));
  const { canvas, context } = newCanvas(bitmap.width * scale, bitmap.height * scale);
  context.fillStyle = '#fff'; // see-through pictures become white, not black
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

/** Turns the picture by any angle, growing it so no corner is cut off. */
export function rotate(source: HTMLCanvasElement, degrees: number, background = '#fff') {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  const { canvas, context } = newCanvas(
    source.width * cos + source.height * sin,
    source.width * sin + source.height * cos,
  );
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate(radians);
  context.drawImage(source, -source.width / 2, -source.height / 2);
  return canvas;
}

function greyPixels(source: HTMLCanvasElement, width: number) {
  const scale = Math.min(1, width / source.width);
  const { canvas, context } = newCanvas(source.width * scale, source.height * scale);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const rgba = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const grey = new Float32Array(canvas.width * canvas.height);
  for (let i = 0; i < grey.length; i++) {
    grey[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
  }
  return { grey, width: canvas.width, height: canvas.height };
}

/** For each pixel, the average brightness of the square around it. */
function localAverage(grey: Float32Array, width: number, height: number, radius: number) {
  // sums[y][x] holds the total of everything above and left of (x, y).
  const sums = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += grey[y * width + x];
      sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1] + row;
    }
  }
  const average = new Float32Array(grey.length);
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - radius);
    const bottom = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - radius);
      const right = Math.min(width, x + radius + 1);
      const total =
        sums[bottom * (width + 1) + right] - sums[top * (width + 1) + right] -
        sums[bottom * (width + 1) + left] + sums[top * (width + 1) + left];
      average[y * width + x] = total / ((bottom - top) * (right - left));
    }
  }
  return average;
}

/** How crisp the sharpest edges are. Blank and blurry photos score low. */
export function sharpness(source: HTMLCanvasElement): number {
  const { grey, width, height } = greyPixels(source, 1000);
  const edges: number[] = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      edges.push(Math.abs(4 * grey[i] - grey[i - 1] - grey[i + 1] - grey[i - width] - grey[i + width]));
    }
  }
  edges.sort((a, b) => a - b);
  return edges[Math.floor(edges.length * 0.99)] ?? 0;
}

/**
 * How many degrees to turn the picture so its lines of text are level.
 * Level lines pile their dark pixels into few rows, so we try angles and
 * keep the one with the most uneven rows.
 */
export function findTilt(source: HTMLCanvasElement): number {
  const { grey, width, height } = greyPixels(source, 700);
  const average = localAverage(grey, width, height, 8);
  const ink: [number, number][] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (grey[y * width + x] < average[y * width + x] - 25) ink.push([x - width / 2, y - height / 2]);
    }
  }
  const score = (degrees: number) => {
    const radians = (degrees * Math.PI) / 180;
    const [sin, cos] = [Math.sin(radians), Math.cos(radians)];
    const rows = new Float64Array(width + height);
    for (const [x, y] of ink) rows[Math.round(x * sin + y * cos + (width + height) / 2)]++;
    return rows.reduce((sum, count) => sum + count * count, 0);
  };
  let best = 0;
  let bestScore = score(0);
  for (let degrees = -12; degrees <= 12; degrees += 0.25) {
    const s = score(degrees);
    if (s > bestScore) [best, bestScore] = [degrees, s];
  }
  return best;
}

/**
 * The longest run of `true` in a list, as [first, length]. Short gaps are
 * allowed, so a ruled line or a heading does not cut the sheet in two.
 */
function longestRun(flags: boolean[]): [number, number] {
  const gap = flags.length * 0.04;
  let best: [number, number] = [0, 0];
  let start = -1;
  let last = -1;
  flags.forEach((flag, i) => {
    if (!flag) return;
    if (start < 0 || i - last > gap) start = i;
    last = i;
    if (i + 1 - start > best[1]) best = [start, i + 1 - start];
  });
  return best;
}

/**
 * Where the sheet of paper is in a photo: the big light area. Returns the
 * whole picture if there is no clear sheet, so nothing is lost by mistake.
 */
export function findSheet(source: HTMLCanvasElement): Box {
  const { grey, width, height } = greyPixels(source, 500);
  const whole = { x: 0, y: 0, width: source.width, height: source.height };
  const brightest = grey.reduce((max, value) => Math.max(max, value), 0);
  const light = (x: number, y: number) => grey[y * width + x] > brightest * 0.7;
  const share = (count: number, test: (i: number) => boolean) => {
    let hits = 0;
    for (let i = 0; i < count; i++) if (test(i)) hits++;
    return hits / count;
  };
  const [top, tall] = longestRun(Array.from({ length: height }, (_, y) => share(width, (x) => light(x, y)) > 0.3));
  if (!tall) return whole;
  const [left, wide] = longestRun(Array.from({ length: width }, (_, x) => share(tall, (y) => light(x, top + y)) > 0.3));
  if (wide < width * 0.4 || tall < height * 0.25) return whole;
  const scale = source.width / width;
  const margin = 12;
  const x = Math.max(0, left * scale - margin);
  const y = Math.max(0, top * scale - margin);
  return {
    x,
    y,
    width: Math.min(source.width - x, wide * scale + margin * 2),
    height: Math.min(source.height - y, tall * scale + margin * 2),
  };
}

export function crop(source: HTMLCanvasElement, box: Box): HTMLCanvasElement {
  const { canvas, context } = newCanvas(box.width, box.height);
  context.drawImage(source, box.x, box.y, box.width, box.height, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function enlarge(source: HTMLCanvasElement, scale: number): HTMLCanvasElement {
  const { canvas, context } = newCanvas(source.width * scale, source.height * scale);
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** A black-on-white copy with shadows and paper colour evened out. */
export function cleanForReading(source: HTMLCanvasElement): HTMLCanvasElement {
  const { grey, width, height } = greyPixels(source, source.width);
  const paper = localAverage(grey, width, height, 30);
  const { canvas, context } = newCanvas(width, height);
  const image = context.createImageData(width, height);
  for (let i = 0; i < grey.length; i++) {
    // Compare each pixel with the paper around it, then add contrast.
    const value = (grey[i] / Math.max(paper[i], 1) - 0.5) * 2 * 255;
    image.data.set([value, value, value, 255], i * 4);
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

export function toBlob(canvas: HTMLCanvasElement, type = 'image/jpeg'): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), type, 0.85));
}

/** The close-ups kept for one item: its line, and each date that was found. */
export async function cutClippings(
  paper: HTMLCanvasElement,
  item: { box: Box; givenBox?: Box; dueBox?: Box },
): Promise<Clippings> {
  const [line, given, due] = await Promise.all(
    [item.box, item.givenBox, item.dueBox].map((box) => box && cutOut(paper, box)),
  );
  return { line: line!, given, due };
}

/** A close-up of part of the paper, with a little room around it. */
function cutOut(paper: HTMLCanvasElement, box: Box): Promise<Blob> {
  const pad = box.height * 0.7;
  const x = Math.max(0, box.x - pad);
  const y = Math.max(0, box.y - pad);
  return toBlob(crop(paper, {
    x,
    y,
    width: Math.min(paper.width - x, box.width + pad * 2),
    height: Math.min(paper.height - y, box.height + pad * 2),
  }));
}
