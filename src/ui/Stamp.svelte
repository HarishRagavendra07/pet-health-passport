<!-- A round ink stamp showing how a record stands, in words and colour. -->
<script lang="ts">
  import { STATUS_WORDS, type Status } from '../records/rules';
  import type { Kind } from '../records/types';

  let { status, kind }: { status: Status; kind: Kind } = $props();
  const id = $props.id();
  const words = $derived(STATUS_WORDS[status].toUpperCase().split(' '));
  // "UP TO DATE" and "NO DUE DATE" are split over two lines.
  const lines = $derived(words.length < 3 ? words : [words.slice(0, -1).join(' '), words.at(-1)!]);
</script>

<svg viewBox="0 0 100 100" class="status-{status}" role="img" aria-label={STATUS_WORDS[status]}>
  <circle cx="50" cy="50" r="47" fill="var(--wash)" stroke="currentColor" stroke-width="3" />
  <circle cx="50" cy="50" r="34" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="3 2" />
  <path id="{id}-ring" d="M50 10a40 40 0 1 1-.1 0" fill="none" />
  <text class="ring"><textPath href="#{id}-ring" textLength="244">
    ★ {kind === 'shot' ? 'VACCINATED' : 'TREATED'} ★ PET HEALTH
  </textPath></text>
  {#each lines as line, i}
    <text class="word" x="50" y={50 + (i - (lines.length - 1) / 2) * 15} dominant-baseline="central">{line}</text>
  {/each}
</svg>

<style>
  svg { width: 100%; height: auto; color: var(--tone); transform: rotate(-9deg); mix-blend-mode: multiply; }
  .ring { font: 700 8px var(--sans); letter-spacing: 0.06em; fill: currentColor; }
  .word { font: 700 14px var(--sans); text-anchor: middle; fill: currentColor; }
  .status-replaced { opacity: 0.6; }
</style>
