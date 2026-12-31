// Reads a QR code from a picture on screen, the way a phone camera would.
import { expect, type Locator } from '@playwright/test';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';

export async function readQr(picture: Locator) {
  // For an <img>, read its real pixels rather than the shrunken view of it.
  const png = await picture.evaluate((element) => {
    if (!(element instanceof HTMLImageElement)) return null;
    const canvas = document.createElement('canvas');
    canvas.width = element.naturalWidth;
    canvas.height = element.naturalHeight;
    canvas.getContext('2d')!.drawImage(element, 0, 0);
    return canvas.toDataURL().split(',')[1];
  });
  const { data, width, height } = PNG.sync.read(png ? Buffer.from(png, 'base64') : await picture.screenshot());
  const result = jsQR(new Uint8ClampedArray(data), width, height);
  expect(result, 'the QR code could not be read').not.toBeNull();
  return new TextDecoder().decode(new Uint8Array(result!.binaryData));
}
