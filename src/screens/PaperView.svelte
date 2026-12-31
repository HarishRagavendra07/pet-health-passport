<!-- The photo of the paper, with the scan line and a mark on each item found. -->
<script lang="ts">
  import type { ReviewItem } from '../records/review';
  import type { SkippedLine } from '../scan/parse';

  let { picture, size, scanning = false, items = [], skipped = [], focused = '', onpick }: {
    picture: string;
    size: { width: number; height: number };
    scanning?: boolean;
    items?: ReviewItem[];
    skipped?: SkippedLine[];
    focused?: string;
    onpick?: (id: string) => void;
  } = $props();

  let img: HTMLImageElement;
  export const image = () => img;

  const percent = (value: number, of: number) => `${(value / of) * 100}%`;
</script>

<div class={['paper', { scanning }]}>
  <img bind:this={img} src={picture} alt="Your vet paper" width={size.width} height={size.height}>
  {#each items as item (item.id)}
    {#if !item.removed}
      <!-- The list beside this does the same job for keyboard and screen reader users. -->
      <button class={['mark', { on: item.id === focused, doubt: item.doubts.length > 0 }]} type="button" tabindex="-1" aria-hidden="true"
       
        style:left={percent(item.box.x - 6, size.width)} style:top={percent(item.box.y - 6, size.height)}
        style:width={percent(item.box.width + 12, size.width)} style:height={percent(item.box.height + 12, size.height)}
        style:animation-delay="{(item.box.y / size.height) * 0.9}s"
        onclick={() => onpick?.(item.id)}></button>
    {/if}
  {/each}
  {#each skipped as { item: { box } }}
    <div class="mark missed" aria-hidden="true"
      style:left={percent(box.x - 6, size.width)} style:top={percent(box.y - 6, size.height)}
      style:width={percent(box.width + 12, size.width)} style:height={percent(box.height + 12, size.height)}></div>
  {/each}
  {#if scanning}<div class="beam" data-testid="scan-line"></div>{/if}
  {#if items.length}<div class="beam once"></div>{/if}
</div>

<style>
  .paper { position: relative; margin: 0 auto; width: fit-content; max-width: 100%; border-radius: 8px;
    overflow: hidden; box-shadow: var(--shadow); background: #3b3a38; }
  img { display: block; max-width: 100%; max-height: min(78vh, 60rem); width: auto; height: auto; }
  .mark { position: absolute; padding: 0; border: 2px solid var(--gold); border-radius: 4px; cursor: pointer;
    background: rgb(220 197 138 / 22%); animation: found 0.3s both; }
  .mark.doubt { border-color: var(--soon); background: rgb(240 168 30 / 25%); }
  .mark.missed { box-sizing: border-box; border: 2px dashed var(--late); background: none; cursor: default; }
  .mark.on { border: 3px solid var(--navy); background: rgb(36 55 92 / 18%); }
  .beam { position: absolute; left: 0; right: 0; top: 0; height: 3px; background: #ffe9a8;
    box-shadow: 0 0 14px 6px rgb(255 215 110 / 75%); animation: sweep 1.6s ease-in-out infinite alternate; }
  .beam::after { content: ''; position: absolute; left: 0; right: 0; bottom: 100%; height: 3.5rem;
    background: linear-gradient(transparent, rgb(255 215 110 / 28%)); }
  .once { animation: sweep 0.9s linear both, fade 0.3s 0.9s forwards; pointer-events: none; }
  @keyframes sweep { from { top: 0; } to { top: calc(100% - 3px); } }
  @keyframes fade { to { opacity: 0; visibility: hidden; } }
  @keyframes found { from { opacity: 0; transform: scale(1.06); } }
  @media (max-width: 56rem) { img { max-height: 55vh; } }
  @media (prefers-reduced-motion: reduce) { .once { display: none; } }
</style>
