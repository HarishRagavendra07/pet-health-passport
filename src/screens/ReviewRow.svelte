<!-- One thing found on the paper: check it, fix it or leave it out. -->
<script lang="ts">
  import { showDate } from '../records/dates';
  import { dateToParts, partsToDate } from '../records/date-parts';
  import type { Doubt, Field, reviewState, ReviewItem } from '../records/review';
  import type { Clippings } from '../records/types';
  import { cutClippings } from '../scan/image';
  import DateField from '../ui/DateField.svelte';
  import Icon from '../ui/Icon.svelte';
  import CloseUp from './CloseUp.svelte';

  let { check, item = $bindable(), paper, petName, tried, focused, onfocus }: {
    check: ReturnType<typeof reviewState>[number];
    item: ReviewItem;
    paper: HTMLCanvasElement | undefined;
    petName: string;
    tried: boolean;
    focused: boolean;
    onfocus: () => void;
  } = $props();

  let changing = $state(false);
  let closeUp = $state.raw<{ field: 'given' | 'due'; clippings: Clippings }>();
  const LABELS: Record<Field, string> = { name: 'Name', given: 'Date given', due: 'Next due' };
  const title = $derived(item.name.trim() || 'No name');
  // A wrong value opens the boxes, and they stay open while it is being fixed.
  $effect(() => {
    if (check.included && check.errors.length) changing = true;
  });

  const written = (parts: ReviewItem['given'], none: string) => {
    const date = partsToDate(parts);
    return date ? showDate(date) || 'Not a real date' : none;
  };

  async function toggleCloseUp(field: 'given' | 'due') {
    onfocus();
    closeUp = closeUp?.field === field ? undefined : { field, clippings: await cutClippings(paper!, item) };
  }

  const confirmed = (field: Field) => (item.doubts = item.doubts.filter((d) => d.field !== field));

  function choose(doubt: Doubt, date: string) {
    item[doubt.field as 'given' | 'due'] = dateToParts(date);
    confirmed(doubt.field);
  }
</script>

<li class={['page', { focused, out: !check.included, doubt: check.included && item.doubts.length > 0 }]} id="item-{item.id}" tabindex="-1"
  onfocusin={onfocus} aria-label={title}>
  <div class="top">
    <h3>{title}</h3>
    <span class="tag">{item.kind}</span>
    {#if check.included && item.doubts.length}
      <span class="chip status-soon"><Icon name="triangle-alert" size={14} /> Check this</span>
    {/if}
  </div>

  {#if item.removed}
    <p class="muted">Left out. It will not be saved.</p>
    <button type="button" class="button quiet" onclick={() => (item.removed = false)}>Put it back</button>
  {:else}
    <div class="dates">
      {#each [['given', 'Given', 'Missing'], ['due', 'Next due', 'None found']] as const as [field, label, none]}
        <button type="button" aria-expanded={closeUp?.field === field} onclick={() => toggleCloseUp(field)}
          aria-label="{label}: {written(item[field], none)}. Show on the paper.">
          <span class="label">{label}</span>
          <span class="date">{written(item[field], none)} <Icon name="zoom-in" size={15} /></span>
        </button>
      {/each}
    </div>
    {#if closeUp}
      <CloseUp clippings={closeUp.clippings} field={closeUp.field} name={title} />
    {/if}

    {#if check.repeat}
      <div class="notice repeat">
        <p>{check.repeat === 'saved' ? `Already in ${petName}'s passport.` : 'This is on the paper twice.'}
          It will not be added again.</p>
        <label><input type="checkbox" bind:checked={item.addAgain}> Add it anyway</label>
      </div>
    {/if}

    {#if check.included}
      {#each item.doubts as doubt (doubt.field)}
        <div class="question" role="group" aria-label="Check {LABELS[doubt.field]}">
          <p><strong>{LABELS[doubt.field]}:</strong> {doubt.reason}
            {#if doubt.choices}Which is it?{/if}</p>
          <div class="row">
            {#if doubt.choices}
              {#each doubt.choices as date}
                <button type="button" class="button" onclick={() => choose(doubt, date)}>{showDate(date)}</button>
              {/each}
            {:else}
              <button type="button" class="button" onclick={() => confirmed(doubt.field)}>
                <Icon name="check" size={16} /> {doubt.accept ?? 'It is right'}
              </button>
            {/if}
          </div>
        </div>
      {/each}
      {#if check.errors.length}
        <p class="errors" role={tried ? 'alert' : undefined}>{check.errors.join('\n')}</p>
      {/if}
    {/if}

    {#if changing}
      <div class="stack editor">
        <label class="field"><span class="label">Name</span>
          <input bind:value={item.name} oninput={() => confirmed('name')} maxlength="60" autocomplete="off">
        </label>
        <label class="field"><span class="label">Kind</span>
          <select bind:value={item.kind}>
            <option value="shot">Shot</option>
            <option value="treatment">Treatment</option>
          </select>
        </label>
        <DateField label="Date given" bind:value={item.given} onedit={() => confirmed('given')} />
        <DateField label="Next due" bind:value={item.due} onedit={() => confirmed('due')} />
      </div>
    {/if}

    <div class="row tools">
      <button type="button" class="button quiet" aria-expanded={changing} onclick={() => (changing = !changing)}>
        <Icon name={changing ? 'check' : 'pencil'} size={16} /> {changing ? 'Done changing' : 'Change'}
      </button>
      <button type="button" class="button quiet" onclick={() => (item.removed = true)}>
        <Icon name="x" size={16} /> Leave out
      </button>
    </div>
  {/if}
</li>

<style>
  li { padding: 0.85rem 1rem 0.5rem; display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.55rem; scroll-margin: 1rem; }
  li.focused { border-color: var(--navy); }
  li.doubt { border-left: 5px solid var(--soon); }
  li.out { opacity: 0.85; background: var(--none-wash); }
  .top { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; overflow-wrap: anywhere; }
  .top .chip { display: inline-flex; align-items: center; gap: 0.3rem; margin-left: auto; }
  .dates { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; }
  .dates button { display: grid; justify-items: start; gap: 0.1rem; padding: 0.4rem 0.6rem; min-height: 2.75rem; cursor: pointer;
    border: 1px solid var(--line); border-radius: 8px; background: #fffdf7; font: inherit; color: inherit; text-align: left; }
  .dates button:hover { border-color: var(--navy); }
  .date { display: flex; align-items: center; gap: 0.35rem; font-weight: 600; }
  .question { background: var(--soon-wash); border-radius: 8px; padding: 0.6rem 0.7rem; display: grid; gap: 0.45rem; }
  .question .button { background: #fffdf7; }
  .repeat label { display: flex; align-items: center; gap: 0.5rem; min-height: 2.5rem; font-weight: 600; cursor: pointer; }
  .repeat input { width: 1.25rem; height: 1.25rem; accent-color: var(--navy); }
  .editor { border-top: 1px solid var(--line); padding-top: 0.75rem; }
  .tools { gap: 0; margin-left: -0.6rem; }
  .tools .button { font-size: 0.95rem; }
</style>
