<!-- Add or change one shot or treatment by hand. -->
<script lang="ts">
  import { checkEntry } from '../records/check';
  import { dateToParts, partsToDate } from '../records/date-parts';
  import { addEntries, newId, updateEntry } from '../records/db';
  import type { Entry } from '../records/types';
  import DateField from '../ui/DateField.svelte';
  import Dialog from '../ui/Dialog.svelte';

  let { petId, entry, today, onclose }:
    { petId: string; entry?: Entry; today: string; onclose: () => void } = $props();

  // svelte-ignore state_referenced_locally
  const start = entry;
  let kind = $state(start?.kind ?? 'shot');
  let name = $state(start?.name ?? '');
  let given = $state(dateToParts(start?.date ?? ''));
  let due = $state(dateToParts(start?.nextDue ?? ''));
  let errors = $state<string[]>([]);

  async function save(event: SubmitEvent) {
    event.preventDefault();
    const checked = checkEntry({ kind, name, date: partsToDate(given), nextDue: partsToDate(due) }, today);
    errors = checked.errors;
    if (errors.length) return;
    try {
      if (entry) await updateEntry(petId, { ...entry, ...checked.value });
      else await addEntries(petId, [{ id: newId(), ...checked.value }]);
      onclose();
    } catch (error) {
      errors = [`Not saved. ${(error as Error).message}`];
    }
  }
</script>

<Dialog title={entry ? 'Edit record' : 'Add a record'} {onclose}>
  <form class="stack" onsubmit={save} novalidate>
    <label class="field"><span class="label">Kind</span>
      <select bind:value={kind}>
        <option value="shot">Shot</option>
        <option value="treatment">Treatment</option>
      </select>
    </label>
    <label class="field"><span class="label">Name</span>
      <input bind:value={name} maxlength="60" autocomplete="off">
    </label>
    <DateField label="Date given" bind:value={given} />
    <DateField label="Next due, if your vet gave one" bind:value={due} />
    {#if errors.length}<p class="errors" role="alert">{errors.join('\n')}</p>{/if}
    <div class="row">
      <button class="button primary">{entry ? 'Save changes' : 'Save record'}</button>
      <button type="button" class="button" onclick={onclose}>Cancel</button>
    </div>
  </form>
</Dialog>
