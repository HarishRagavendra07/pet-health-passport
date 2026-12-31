<!-- "Ready for boarding?": what will be out of date on a chosen day. -->
<script lang="ts">
  import { dateToParts, partsToDate } from '../records/date-parts';
  import { addDays, showDate } from '../records/dates';
  import { boardingCheck } from '../records/rules';
  import type { Entry, Pet } from '../records/types';
  import DateField from '../ui/DateField.svelte';
  import Icon from '../ui/Icon.svelte';
  import Portrait from '../ui/Portrait.svelte';
  import { linkTo } from '../ui/router';

  let { pet, today }: { pet: Pet; today: string } = $props();

  let parts = $state(dateToParts(''));
  const day = $derived(partsToDate(parts));
  const problem = $derived.by(() => {
    if (!day || !/^\d{4}$/.test(parts.year.trim()) || !parts.day || !parts.month) return '';
    if (day === 'not-a-date') return 'That is not a real date.';
    return day < today ? 'Pick today or a later day.' : '';
  });
  const result = $derived(day && day !== 'not-a-date' && day >= today ? boardingCheck(pet.entries, day) : undefined);

  // The next 15 July that has not passed.
  const summer = $derived.by(() => {
    const year = Number(today.slice(0, 4));
    return today < `${year}-07-15` ? `${year}-07-15` : `${year + 1}-07-15`;
  });
  const shortcuts = $derived([
    ['In two weeks', addDays(today, 14)],
    ['In three months', addDays(today, 91)],
    ['Next summer', summer],
  ]);

  const headings = $derived({
    out: `${result?.out.length} out of date by then`,
    clear: 'Nothing out of date by then',
    'no-dates': 'Cannot tell: no due dates saved',
    'no-records': 'Cannot tell: no records saved',
  });
  const tone = { out: 'late', clear: 'ok', 'no-dates': 'none', 'no-records': 'none' };
</script>

{#snippet group(title: string, entries: Entry[], status: string, word: string)}
  {#if entries.length}
    <section>
      <h3>{title}</h3>
      <ul>
        {#each entries as entry (entry.id)}
          <li class="status-{status}">
            <span class="what"><strong>{entry.name}</strong>
              <span class="muted">{entry.nextDue ? `Due ${showDate(entry.nextDue)}` : `Given ${showDate(entry.date)}`}</span></span>
            <span class="chip">{word}</span>
          </li>
        {/each}
      </ul>
    </section>
  {/if}
{/snippet}

<div class="title">
  <a class="button quiet icon-button" href={linkTo(pet.id)} aria-label="Back to {pet.name}'s passport">
    <Icon name="arrow-left" />
  </a>
  <h1>Ready for boarding?</h1>
</div>

<div class="layout">
  <section class="page stack">
    <p>Pick the day {pet.name} will stay. The app looks only at the due dates you have saved.</p>
    <div class="row">
      {#each shortcuts as [label, date]}
        <button type="button" class="button" aria-pressed={day === date}
          onclick={() => (parts = dateToParts(date))}>{label}</button>
      {/each}
    </div>
    <DateField label="Day of the stay" bind:value={parts} />
    {#if problem}<p class="errors" role="alert">{problem}</p>{/if}
    <p class="muted small">Each boarder has its own rules. This does not promise that {pet.name} will be accepted, so ask them.</p>
  </section>

  <section class="page stack card" aria-live="polite" data-testid="boarding-result">
    <header>
      <div class="face"><Portrait {pet} /></div>
      <div>
        <h2>{pet.name}</h2>
        <p class="muted">{result ? `On ${showDate(day)}` : 'No day chosen yet'}</p>
      </div>
    </header>
    {#if result}
      <p class="verdict status-{tone[result.verdict]}">
        <Icon name={result.verdict === 'out' ? 'triangle-alert' : result.verdict === 'clear' ? 'check' : 'paw-print'} />
        {headings[result.verdict]}
      </p>
      {@render group('Out of date', result.out, 'late', 'Out of date')}
      {@render group('Still in date', result.fine, 'ok', 'In date')}
      {@render group('No due date saved: ask your boarder', result.noDate, 'none', 'No due date')}
    {:else}
      <div class="waiting"><Icon name="calendar-check" size={44} /><p>Choose a day to see what will be out of date.</p></div>
    {/if}
  </section>
</div>

<style>
  .title { display: flex; align-items: center; gap: 0.6rem; }
  .layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; align-items: start; }
  @media (min-width: 56rem) { .layout { grid-template-columns: minmax(0, 25rem) minmax(0, 1fr); } }
  .button[aria-pressed='true'] { background: var(--navy); color: #fff8e6; }
  .small { font-size: 0.9rem; }
  .card { outline: 1px solid var(--gold); outline-offset: -7px; padding: 1.5rem; overflow-wrap: anywhere; }
  header { display: flex; align-items: center; gap: 1rem; }
  .face { width: 4.5rem; height: 5.5rem; flex: none; border-radius: 6px; overflow: hidden; border: 1px solid var(--gold); }
  .verdict { display: flex; align-items: center; gap: 0.6rem; background: var(--wash); color: var(--tone);
    border: 1px solid currentColor; border-radius: 8px; padding: 0.65rem 0.9rem; font-weight: 700; font-size: 1.2rem; }
  ul { list-style: none; margin: 0.25rem 0 0; padding: 0; }
  li { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; padding: 0.5rem 0; border-bottom: 1px solid var(--line); }
  .what { display: grid; min-width: 0; }
  .waiting { display: grid; justify-items: center; gap: 0.75rem; text-align: center; color: var(--muted); padding: 2rem 0; }
</style>
