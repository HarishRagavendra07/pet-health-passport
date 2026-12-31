<!-- The passport card as a picture to save or send. -->
<script lang="ts">
  import { drawCard } from '../card/draw-card';
  import { headline } from '../records/rules';
  import type { Pet } from '../records/types';
  import { toBlob } from '../scan/image';
  import Icon from '../ui/Icon.svelte';
  import { linkTo } from '../ui/router';

  let { pet, today }: { pet: Pet; today: string } = $props();

  let card = $state.raw<{ address: string; file: File } | undefined>();
  let failed = $state(false);
  let message = $state('');
  const fileName = $derived(`${pet.name.replace(/[^\p{L}\p{N}]+/gu, '-') || 'pet'}-passport.png`);

  $effect(() => {
    let address = '';
    let stale = false;
    failed = false;
    drawCard(pet, today)
      .then((canvas) => toBlob(canvas, 'image/png'))
      .then((blob) => {
        if (stale) return;
        address = URL.createObjectURL(blob);
        card = { address, file: new File([blob], fileName, { type: 'image/png' }) };
      })
      .catch((error) => {
        console.error(error);
        failed = true;
      });
    return () => {
      stale = true;
      URL.revokeObjectURL(address);
    };
  });

  const canShare = $derived(!!card && !!navigator.canShare?.({ files: [card.file] }));

  async function share() {
    message = '';
    try {
      await navigator.share({ files: [card!.file] });
    } catch (error) {
      // Closing the share sheet is not a fault.
      if ((error as Error).name !== 'AbortError') message = 'Sharing did not work. Save the picture and send that.';
    }
  }
</script>

<div class="title">
  <a class="button quiet icon-button" href={linkTo(pet.id)} aria-label="Back to {pet.name}'s passport">
    <Icon name="arrow-left" />
  </a>
  <h1>Share card</h1>
</div>

<div class="layout">
  <div class="picture">
    {#if failed}
      <p class="notice bad" role="alert">The card could not be drawn. Reload the page and try again.</p>
    {:else if card}
      <img src={card.address} width="1080" height="1600"
        alt="Passport card for {pet.name}: {headline(pet.entries, today).text}. It has a photo, key facts and a QR code.">
    {:else}
      <p class="page" role="status">Drawing the card…</p>
    {/if}
  </div>
  {#if card}
    <section class="page stack">
      <p>A picture with {pet.name}'s photo, key facts and a QR code. It has no owner details.
        Anyone you send it to can read it.</p>
      {#if canShare}
        <button type="button" class="button primary big" onclick={share}><Icon name="share-2" /> Share</button>
      {/if}
      <a class={['button big', { primary: !canShare }]} href={card.address} download={fileName}>
        <Icon name="download" /> Save picture
      </a>
      {#if message}<p class="errors" role="alert">{message}</p>{/if}
    </section>
  {/if}
</div>

<style>
  .title { display: flex; align-items: center; gap: 0.6rem; }
  .layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; align-items: start; }
  @media (min-width: 56rem) { .layout { grid-template-columns: minmax(0, 28rem) minmax(0, 22rem); justify-content: center; } }
  img { display: block; width: 100%; height: auto; border-radius: var(--radius); box-shadow: var(--shadow); }
</style>
