<!-- Add a pet, or change or delete one. -->
<script lang="ts">
  import { checkPet, MAX_PET_NAME, MAX_PET_TYPE } from '../records/check';
  import { dateToParts, partsToDate } from '../records/date-parts';
  import { addPet, deletePet, updatePet } from '../records/db';
  import type { Pet } from '../records/types';
  import { newCanvas, openPhoto, ScanProblem, toBlob } from '../scan/image';
  import Confirm from '../ui/Confirm.svelte';
  import DateField from '../ui/DateField.svelte';
  import Dialog from '../ui/Dialog.svelte';
  import Icon from '../ui/Icon.svelte';
  import Portrait from '../ui/Portrait.svelte';

  let { pet, today, onclose, onsaved }:
    { pet?: Pet; today: string; onclose: () => void; onsaved?: (id: string) => void } = $props();

  // svelte-ignore state_referenced_locally
  const start = pet;
  let name = $state(start?.name ?? '');
  let type = $state(start?.type ?? '');
  let birth = $state(dateToParts(start?.birth ?? ''));
  let photo = $state.raw(start?.photo);
  let errors = $state<string[]>([]);
  let deleting = $state(false);

  async function choosePhoto(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const full = await openPhoto(file);
      const scale = Math.min(1, 700 / Math.max(full.width, full.height));
      const { canvas, context } = newCanvas(full.width * scale, full.height * scale);
      context.drawImage(full, 0, 0, canvas.width, canvas.height);
      photo = await toBlob(canvas);
      errors = [];
    } catch (error) {
      if (!(error instanceof ScanProblem)) throw error;
      errors = [error.message];
    }
  }

  async function save(event: SubmitEvent) {
    event.preventDefault();
    const checked = checkPet({ name, type, birth: partsToDate(birth) }, today);
    errors = checked.errors;
    if (errors.length) return;
    try {
      let id = pet?.id;
      if (id) await updatePet(id, { ...checked.value, photo });
      else id = await addPet({ ...checked.value, photo });
      onclose();
      onsaved?.(id);
    } catch (error) {
      errors = [`Not saved. ${(error as Error).message}`];
    }
  }

  async function remove() {
    await deletePet(pet!.id);
    onclose();
  }
</script>

<Dialog title={pet ? 'Edit pet' : 'Add a pet'} {onclose}>
  <form class="stack" onsubmit={save} novalidate>
    <label class="field"><span class="label">Pet name</span>
      <input bind:value={name} maxlength={MAX_PET_NAME} autocomplete="off">
    </label>
    <label class="field"><span class="label">Type (dog, cat …)</span>
      <input bind:value={type} maxlength={MAX_PET_TYPE} autocomplete="off">
    </label>
    <DateField label="Birth date" bind:value={birth} />
    <div class="photo-row">
      <div class="preview"><Portrait pet={{ name: name || 'your pet', photo }} /></div>
      <label class="button file">
        <Icon name="image-up" /> Choose photo
        <input type="file" accept="image/*" class="sr-only" onchange={choosePhoto}>
      </label>
      {#if photo}
        <button type="button" class="button quiet" onclick={() => (photo = undefined)}>Remove photo</button>
      {/if}
    </div>
    {#if errors.length}<p class="errors" role="alert">{errors.join('\n')}</p>{/if}
    <div class="row">
      <button class="button primary">{pet ? 'Save changes' : 'Add pet'}</button>
      <button type="button" class="button" onclick={onclose}>Cancel</button>
      {#if pet}
        <button type="button" class="button danger delete" onclick={() => (deleting = true)}>Delete pet</button>
      {/if}
    </div>
  </form>
</Dialog>

{#if deleting}
  <Confirm title="Delete {pet!.name}?" action="Delete pet and records"
    message="This removes {pet!.name} and all {pet!.entries.length} records. It cannot be undone."
    onconfirm={remove} onclose={() => (deleting = false)} />
{/if}

<style>
  .photo-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; }
  .preview { width: 4rem; height: 5rem; border-radius: 6px; overflow: hidden; border: 1px solid var(--gold); }
  .file:focus-within { outline: 3px solid var(--gold); outline-offset: 2px; }
  .delete { margin-left: auto; }
</style>
