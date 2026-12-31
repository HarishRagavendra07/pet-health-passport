<!-- Every shot and treatment, newest first, each with its ink stamp. -->
<script lang="ts">
  import { showDate } from '../records/dates';
  import { deleteEntry } from '../records/db';
  import { newestFirst, statuses } from '../records/rules';
  import type { Entry, Pet } from '../records/types';
  import Confirm from '../ui/Confirm.svelte';
  import Icon from '../ui/Icon.svelte';
  import Stamp from '../ui/Stamp.svelte';
  import CloseUp from './CloseUp.svelte';

  let { pet, today, fresh, onedit }:
    { pet: Pet; today: string; fresh?: Set<string>; onedit: (entry: Entry) => void } = $props();

  const entries = $derived(newestFirst(pet.entries));
  const status = $derived(statuses(pet.entries, today));
  type Field = 'given' | 'due';
  let shown = $state<{ id: string; field: Field }>();
  let deleting = $state<Entry | undefined>();

  async function remove() {
    await deleteEntry(pet.id, deleting!.id);
    deleting = undefined;
  }
</script>

{#snippet date(entry: Entry, field: Field, text: string)}
  {#if entry.clippings?.[field]}
    {const open = $derived(shown?.id === entry.id && shown.field === field)}
    <button type="button" aria-expanded={open} aria-label="{text}: show on the paper"
      onclick={() => (shown = open ? undefined : { id: entry.id, field })}>
      {text} <Icon name="zoom-in" size={15} />
    </button>
  {:else}
    {text}
  {/if}
{/snippet}

{#if !entries.length}
  <div class="nothing">
    <Icon name="scan-line" size={40} />
    <p>No records yet. Scan a vet paper, or add the first one by hand.</p>
  </div>
{:else}
  <ol>
    {#each entries as entry (entry.id)}
      {const state = $derived(status.get(entry.id)!)}
      <li class={[{ fresh: fresh?.has(entry.id), replaced: state === 'replaced' }]}>
        <div class="stamp"><Stamp status={state} kind={entry.kind} /></div>
        <div class="facts">
          <h3>{entry.name}</h3>
          <dl>
            <div>
              <dt class="label">{entry.kind === 'shot' ? 'Shot' : 'Treatment'} given</dt>
              <dd>{@render date(entry, 'given', showDate(entry.date))}</dd>
            </div>
            <div>
              <dt class="label">Next due</dt>
              <dd class={{ late: state === 'late' }}>{@render date(entry, 'due', showDate(entry.nextDue) || 'Not given')}</dd>
            </div>
          </dl>
          {#if entry.clippings && shown?.id === entry.id}
            <CloseUp clippings={entry.clippings} field={shown.field} name={entry.name} />
          {/if}
        </div>
        <div class="tools">
          <button type="button" class="button quiet icon-button" onclick={() => onedit(entry)}
            aria-label="Edit {entry.name} given {showDate(entry.date)}"><Icon name="pencil" size={18} /></button>
          <button type="button" class="button quiet icon-button" onclick={() => (deleting = entry)}
            aria-label="Delete {entry.name} given {showDate(entry.date)}"><Icon name="trash-2" size={18} /></button>
        </div>
      </li>
    {/each}
  </ol>
{/if}

{#if deleting}
  <Confirm title="Delete this record?" action="Delete record"
    message="{deleting.name}, given {showDate(deleting.date)}. This cannot be undone."
    onconfirm={remove} onclose={() => (deleting = undefined)} />
{/if}

<style>
  ol { list-style: none; margin: 0.5rem 0 0; padding: 0; }
  li { display: grid; grid-template-columns: 5.5rem minmax(0, 1fr) auto; gap: 1rem; align-items: start;
    padding: 1rem 0; border-bottom: 1px solid var(--line); }
  li:last-child { border-bottom: 0; padding-bottom: 0; }
  .facts { overflow-wrap: anywhere; }
  dl { display: flex; flex-wrap: wrap; gap: 0.25rem 1.75rem; margin: 0.3rem 0 0; }
  dd { margin: 0; font-weight: 600; }
  .late { color: var(--late); }
  .replaced h3, .replaced dd { color: var(--muted); }
  dd button { display: inline-flex; align-items: center; gap: 0.35rem; min-height: 2rem; padding: 0; border: 0;
    border-bottom: 1.5px dotted var(--gold); background: none; font: inherit; color: inherit; cursor: pointer; }
  .tools { display: flex; }
  .nothing { display: grid; justify-items: center; gap: 0.75rem; text-align: center; color: var(--muted); padding: 2.5rem 1rem; }

  /* A newly scanned record is stamped onto the page. */
  .fresh .stamp { animation: land 0.55s cubic-bezier(0.2, 0.9, 0.3, 1.3) both; }
  .fresh { animation: glow 2.4s ease-out; }
  @keyframes land { from { transform: scale(2.4) rotate(14deg); opacity: 0; } }
  @keyframes glow { 0%, 40% { background: #f5e7b8; } }

  @media (max-width: 30rem) {
    li { grid-template-columns: 4.25rem minmax(0, 1fr); gap: 0.25rem 0.75rem; }
    .tools { grid-column: 2; margin-left: -0.6rem; }
  }
</style>
