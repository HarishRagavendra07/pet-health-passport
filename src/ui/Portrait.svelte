<!-- The pet's picture: a chosen photo, a drawn sample, or a paw if none. -->
<script lang="ts">
  import type { Pet } from '../records/types';
  import Icon from './Icon.svelte';

  let { pet }: { pet: Pick<Pet, 'name' | 'photo'> } = $props();

  let address = $state('');
  $effect(() => {
    const photo = pet.photo;
    if (!(photo instanceof Blob)) {
      address = photo ?? '';
      return;
    }
    const temporary = URL.createObjectURL(photo);
    address = temporary;
    return () => URL.revokeObjectURL(temporary);
  });
</script>

{#if address}
  <img src={address} alt="Portrait of {pet.name}">
{:else}
  <div role="img" aria-label="No photo of {pet.name} yet"><Icon name="paw-print" size={48} /></div>
{/if}

<style>
  img, div { display: block; width: 100%; height: 100%; object-fit: cover; }
  div { display: grid; place-items: center; background: var(--none-wash); color: var(--gold); container-type: size; }
  div :global(span) { width: 55cqmin; height: 55cqmin; }
</style>
