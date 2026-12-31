<!-- Part of the vet paper, so the user can compare it with what was read:
     the date large, and the whole line under it to show where it sits. -->
<script lang="ts">
  import type { Clippings } from '../records/types';

  let { clippings, field, name }: { clippings: Clippings; field: 'given' | 'due'; name: string } = $props();
  const label = $derived(field === 'given' ? 'date given' : 'next due date');

  // Shows a saved picture, and lets go of it when it is no longer on screen.
  const show = (picture: Blob) => (image: HTMLImageElement) => {
    const address = URL.createObjectURL(picture);
    image.src = address;
    return () => URL.revokeObjectURL(address);
  };
</script>

<figure>
  {#if clippings[field]}
    <img class="date" {@attach show(clippings[field])} alt="Close-up of the {label} of {name} on your paper">
  {/if}
  <img class="line" {@attach show(clippings.line)} alt="The whole line for {name} on your paper">
</figure>

<style>
  figure { margin: 0.35rem 0; padding: 0.4rem; border: 2px solid var(--gold); border-radius: 6px; background: #fff; }
  img { display: block; margin: 0 auto; max-width: 100%; }
  .date { height: 4rem; object-fit: contain; }
  .line { margin-top: 0.3rem; opacity: 0.9; }
</style>
