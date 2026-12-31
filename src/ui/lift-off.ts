// The "lift off": a copy of each line rises from the paper and flies to its
// place in the list.
import type { ReviewItem } from '../records/review';

export const stillness = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function liftOff(
  picture: string,
  size: { width: number; height: number },
  paper: HTMLImageElement,
  items: ReviewItem[],
  list: HTMLElement,
) {
  await paper.decode();
  const from = paper.getBoundingClientRect();
  const scale = from.width / size.width;
  const rows = [...list.children] as HTMLElement[];

  const flights = items.map((item, i) => {
    const row = rows[i];
    const to = row.getBoundingClientRect();
    // Wait for the sweeping line to pass this item first.
    const delay = 900 + i * 140;
    row.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
      { duration: 250, delay: delay + 450, fill: 'backwards' });

    const slip = document.createElement('div');
    slip.setAttribute('aria-hidden', 'true');
    const { x, y, width, height } = item.box;
    Object.assign(slip.style, {
      position: 'fixed', zIndex: '10', pointerEvents: 'none',
      left: `${from.left + x * scale}px`, top: `${from.top + y * scale}px`,
      width: `${width * scale}px`, height: `${height * scale}px`,
      backgroundImage: `url(${picture})`,
      backgroundSize: `${from.width}px ${from.height}px`,
      backgroundPosition: `${-x * scale}px ${-y * scale}px`,
      borderRadius: '4px', boxShadow: '0 8px 24px rgb(0 0 0 / 35%)', transformOrigin: '0 0',
    });
    document.body.append(slip);
    const dx = to.left + 16 - (from.left + x * scale);
    const dy = to.top + 14 - (from.top + y * scale);
    const shrink = Math.min(1.2, (to.width - 32) / (width * scale));
    return slip.animate([
      { transform: 'none', opacity: 0 },
      { transform: 'translate(0, -10px) scale(1.06)', opacity: 1, offset: 0.2 },
      { transform: `translate(${dx}px, ${dy}px) scale(${shrink})`, opacity: 0.2 },
    ], { duration: 700, delay, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'backwards' })
      .finished.finally(() => slip.remove());
  });
  await Promise.all(flights);
}
