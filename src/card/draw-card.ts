// Draws the passport card as a picture, ready to save or send.
import { showDate } from '../records/dates';
import { headline, newestDoses, statuses, STATUS_WORDS, type Status } from '../records/rules';
import type { Pet } from '../records/types';
import { buildQrText, qrCanvas } from './qr';

const WIDTH = 1080;
const HEIGHT = 1600;
const QR_ROOM = 400;
const MAX_ROWS = 6;
const ROW = 52;

const colour = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();

const serif = (size: number) => `600 ${size}px 'Passport Serif', serif`;
const sans = (size: number, weight = 400) => `${weight} ${size}px 'Passport Sans', sans-serif`;

/** Shortens text with … until it fits. */
function fit(context: CanvasRenderingContext2D, text: string, width: number) {
  if (context.measureText(text).width <= width) return text;
  let letters = [...text];
  while (letters.length && context.measureText(`${letters.join('')}…`).width > width) letters.pop();
  return `${letters.join('')}…`;
}

async function loadPhoto(photo: Blob | string) {
  const image = new Image();
  const address = photo instanceof Blob ? URL.createObjectURL(photo) : photo;
  image.src = address;
  try {
    await image.decode();
    return image;
  } finally {
    if (photo instanceof Blob) URL.revokeObjectURL(address);
  }
}

export async function drawCard(pet: Pet, today: string) {
  const { text, left } = buildQrText(pet, today);
  // Make sure the app's own letters are ready before drawing with them.
  const sample = `${pet.name}${pet.type}${pet.entries.map((e) => e.name).join('')}`;
  await Promise.all([serif(40), sans(40), sans(40, 600), sans(40, 700)].map((font) => document.fonts.load(font, sample)));

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const c = canvas.getContext('2d')!;
  const write = (words: string, x: number, y: number, font: string, ink: string, width = WIDTH) => {
    c.font = font;
    c.fillStyle = ink;
    c.fillText(fit(c, words, width), x, y);
  };

  c.fillStyle = colour('page');
  c.fillRect(0, 0, WIDTH, HEIGHT);
  c.fillStyle = colour('navy');
  c.fillRect(0, 0, WIDTH, 150);
  c.textAlign = 'center';
  write('PET HEALTH PASSPORT', WIDTH / 2, 96, serif(52), colour('gold-light'));
  c.textAlign = 'left';
  c.strokeStyle = colour('gold');
  c.lineWidth = 3;
  c.strokeRect(30, 180, WIDTH - 60, HEIGHT - 210);

  // Photo, cropped to fill its frame.
  const frame = { x: 70, y: 220, w: 360, h: 450 };
  c.fillStyle = colour('none-wash');
  c.fillRect(frame.x, frame.y, frame.w, frame.h);
  if (pet.photo) {
    const image = await loadPhoto(pet.photo);
    const scale = Math.max(frame.w / image.naturalWidth, frame.h / image.naturalHeight);
    const w = frame.w / scale;
    const h = frame.h / scale;
    c.drawImage(image, (image.naturalWidth - w) / 2, (image.naturalHeight - h) / 2, w, h, frame.x, frame.y, frame.w, frame.h);
  } else {
    c.textAlign = 'center';
    write('No photo', frame.x + frame.w / 2, frame.y + frame.h / 2, sans(34), colour('muted'));
    c.textAlign = 'left';
  }
  c.strokeRect(frame.x, frame.y, frame.w, frame.h);

  const column = 470;
  const room = WIDTH - column - 70;
  const fields: [string, string, string][] = [
    ['NAME', pet.name, serif(72)],
    ['SPECIES', pet.type, sans(44, 600)],
    ['BORN', showDate(pet.birth), sans(44, 600)],
  ];
  fields.forEach(([label, value, font], i) => {
    write(label, column, 260 + i * 145, sans(24, 700), colour('muted'));
    write(value, column, 330 + i * 145, font, colour('navy'), room);
  });

  // The overall status, in its colour and in words.
  const banner = (status: Status) => (status === 'replaced' ? 'none' : status);
  const summary = headline(pet.entries, today);
  c.fillStyle = colour(`${banner(summary.status)}-wash`);
  c.fillRect(70, 700, WIDTH - 140, 80);
  write(summary.text, 95, 752, sans(40, 700), colour(banner(summary.status)), WIDTH - 190);

  const status = statuses(pet.entries, today);
  const current = newestDoses(pet.entries).sort((a, b) => (a.nextDue || '9999').localeCompare(b.nextDue || '9999'));
  current.slice(0, MAX_ROWS).forEach((entry, i) => {
    const y = 838 + i * ROW;
    const state = status.get(entry.id)!;
    write(entry.name, 70, y, sans(34, 600), colour('ink'), 420);
    write(entry.nextDue ? `due ${showDate(entry.nextDue)}` : '', 510, y, sans(30), colour('muted'));
    c.textAlign = 'right';
    write(STATUS_WORDS[state], WIDTH - 70, y, sans(30, 700), colour(banner(state)));
    c.textAlign = 'left';
    c.fillStyle = colour('line');
    c.fillRect(70, y + 16, WIDTH - 140, 2);
  });
  if (current.length > MAX_ROWS) {
    write(`and ${current.length - MAX_ROWS} more`, 70, 838 + MAX_ROWS * ROW, sans(28), colour('muted'));
  }

  const qr = await qrCanvas(text, QR_ROOM);
  c.drawImage(qr, 55 + (QR_ROOM - qr.width) / 2, 1165 + (QR_ROOM - qr.height) / 2);
  write('Scan for the health facts', 500, 1310, serif(44), colour('navy'));
  write(`Made ${showDate(today)}`, 500, 1370, sans(30), colour('muted'));
  write('No owner details are on this card.', 500, 1415, sans(30), colour('muted'), 520);
  if (left) write(`QR list is cut short by ${left}.`, 500, 1460, sans(30, 700), colour('late'));
  return canvas;
}
