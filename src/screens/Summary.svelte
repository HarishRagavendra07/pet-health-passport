<!-- The one-page summary, shown as it will print. -->
<script lang="ts">
  import PrintSheet from '../card/PrintSheet.svelte';
  import type { Pet } from '../records/types';
  import Icon from '../ui/Icon.svelte';
  import { linkTo } from '../ui/router';

  let { pet, today }: { pet: Pet; today: string } = $props();

  // On a narrow screen the sheet is shown smaller. It still prints full size.
  let room = $state(0);
  let sheetWidth = $state(0);
  let sheetHeight = $state(0);
  const scale = $derived(sheetWidth ? Math.min(1, room / sheetWidth) : 1);
</script>

<div class="title no-print">
  <a class="button quiet icon-button" href={linkTo(pet.id)} aria-label="Back to {pet.name}'s passport">
    <Icon name="arrow-left" />
  </a>
  <h1>Print summary</h1>
  <button type="button" class="button primary" onclick={() => window.print()}><Icon name="printer" /> Print or save as PDF</button>
</div>

{#if scale < 1}
  <p class="muted no-print">Shown small to fit your screen. It prints at full size.</p>
{/if}

<!-- A little room below, so that the sheet's frame and shadow are not cut off. -->
<div class="fit" bind:clientWidth={room} style:height="{Math.ceil(sheetHeight * scale) + 24}px">
  <div class="sheet" style:transform="scale({scale})" style:left="{Math.max(0, (room - sheetWidth * scale) / 2)}px"
    bind:offsetWidth={sheetWidth} bind:offsetHeight={sheetHeight}>
    <PrintSheet {pet} {today} />
  </div>
</div>

<style>
  .title { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
  .title .button.primary { margin-left: auto; }
  .fit { position: relative; overflow: hidden; }
  .sheet { position: absolute; top: 0; width: max-content; transform-origin: 0 0; background: #fff; box-shadow: var(--shadow); }
  @media print {
    .fit { height: auto !important; overflow: visible; }
    .sheet { position: static; transform: none !important; box-shadow: none; }
  }
</style>
