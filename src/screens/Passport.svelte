<!-- A pet's passport: the photo page, what to do, and the timeline. -->
<script lang="ts">
  import { showDate } from '../records/dates';
  import { removeSamples } from '../records/db';
  import { headline } from '../records/rules';
  import type { Entry, Pet } from '../records/types';
  import Icon from '../ui/Icon.svelte';
  import { takeArrival } from '../ui/arrival';
  import Portrait from '../ui/Portrait.svelte';
  import { linkTo } from '../ui/router';
  import EntryDialog from './EntryDialog.svelte';
  import PetDialog from './PetDialog.svelte';
  import Timeline from './Timeline.svelte';

  let { pet, today }: { pet: Pet; today: string } = $props();

  let editingPet = $state(false);
  let editing = $state<Entry | 'new' | undefined>();
  const summary = $derived(headline(pet.entries, today));
  const arrival = takeArrival();

  // The two "machine readable" lines at the foot of a passport page. Decoration only.
  const code = (text: string) =>
    text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '<');
  const zone = $derived([
    `P<PET<${code(pet.name)}<<${code(pet.type)}`,
    `${pet.birth.replaceAll('-', '')}<<${code(pet.name)}<HEALTH<RECORD`,
  ].map((line) => line.padEnd(44, '<').slice(0, 44)));
</script>

{#if arrival}
  <p class="notice good" role="status">{arrival.message}</p>
{/if}

<div class="layout">
  <div class="stack">
    <section class="page photo-page" aria-label="{pet.name}'s photo page">
      <div class="heading">
        <span class="label">Passport</span>
        {#if pet.sample}<span class="tag">Sample</span>{/if}
        <button type="button" class="button quiet" onclick={() => (editingPet = true)}>
          <Icon name="pencil" size={16} /> Edit pet
        </button>
      </div>
      <div class="identity">
        <div class="photo"><Portrait {pet} /></div>
        <dl>
          <dt class="label">Name</dt>
          <dd><h1>{pet.name}</h1></dd>
          <dt class="label">Species</dt>
          <dd>{pet.type}</dd>
          <dt class="label">Born</dt>
          <dd>{showDate(pet.birth)}</dd>
        </dl>
      </div>
      <p class="zone" aria-hidden="true">{zone[0]}<br>{zone[1]}</p>
    </section>

    <p class="headline status-{summary.status}" data-testid="headline">
      <Icon name={summary.status === 'ok' ? 'check' : summary.status === 'none' ? 'paw-print' : 'triangle-alert'} />
      {summary.text}
    </p>

    <a class="button primary big" href={linkTo(pet.id, 'scan')}><Icon name="scan-line" size={26} /> Scan a vet paper</a>
    <div class="actions">
      <a class="button" href={linkTo(pet.id, 'boarding')}><Icon name="calendar-check" /> Ready for boarding?</a>
      <a class="button" href={linkTo(pet.id, 'card')}><Icon name="share-2" /> Share card</a>
      <a class="button" href={linkTo(pet.id, 'summary')}><Icon name="printer" /> Print summary</a>
      <button type="button" class="button" onclick={() => (editing = 'new')}><Icon name="plus" /> Add by hand</button>
    </div>

    {#if pet.sample}
      <div class="sample">
        <p>{pet.name} is a made-up pet, here to show how the app works.</p>
        <button type="button" class="button quiet" onclick={() => removeSamples()}>
          <Icon name="trash-2" size={18} /> Remove sample pets
        </button>
      </div>
    {/if}
    <p class="muted small">Records stay in this browser. Clearing its data erases them, so keep your vet papers.</p>
  </div>

  <section class="page" aria-labelledby="timeline-title">
    <h2 id="timeline-title">Health timeline</h2>
    <Timeline {pet} {today} fresh={arrival?.ids} onedit={(entry) => (editing = entry)} />
  </section>
</div>

{#if editingPet}
  <PetDialog {pet} {today} onclose={() => (editingPet = false)} />
{/if}
{#if editing}
  <EntryDialog petId={pet.id} entry={editing === 'new' ? undefined : editing} {today}
    onclose={() => (editing = undefined)} />
{/if}

<style>
  .layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; align-items: start; }
  @media (min-width: 56rem) { .layout { grid-template-columns: minmax(0, 26rem) minmax(0, 1fr); } }

  .photo-page { padding: 1rem 1.1rem; outline: 1px solid var(--gold); outline-offset: -7px;
    background:
      repeating-radial-gradient(circle at 115% -10%, transparent 0 9px, rgb(176 141 69 / 11%) 9px 10px),
      repeating-radial-gradient(circle at -20% 110%, transparent 0 11px, rgb(36 55 92 / 7%) 11px 12px),
      var(--page); }
  .heading { display: flex; align-items: center; gap: 0.6rem; }
  .heading button { margin-left: auto; font-size: 0.9rem; }
  .identity { display: grid; grid-template-columns: minmax(0, 8.5rem) minmax(0, 1fr); gap: 1rem; margin: 0.5rem 0 0.9rem; }
  .photo { aspect-ratio: 4 / 5; border: 1px solid var(--gold); border-radius: 6px; overflow: hidden; }
  dl { margin: 0; align-self: center; overflow-wrap: anywhere; }
  dd { margin: 0 0 0.55rem; font-weight: 600; font-size: 1.1rem; }
  h1 { font-size: 2.1rem; }
  .zone { font: 0.72rem/1.5 ui-monospace, 'DejaVu Sans Mono', monospace; letter-spacing: 0.08em;
    color: var(--muted); white-space: nowrap; overflow: hidden; border-top: 1px solid var(--line); padding-top: 0.4rem; }

  .headline { display: flex; align-items: center; gap: 0.6rem; background: var(--wash); color: var(--tone);
    border: 1px solid currentColor; border-radius: 8px; padding: 0.65rem 0.9rem; font-weight: 700; font-size: 1.15rem; }
  .actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; }
  .actions .button { justify-content: flex-start; padding-inline: 0.7rem; }
  .sample { border: 1px dashed var(--gold); border-radius: 8px; padding: 0.7rem 0.9rem 0.3rem; font-size: 0.95rem; }
  .sample button { margin-left: -0.6rem; }
  .small { font-size: 0.9rem; }
  @media (max-width: 24rem) {
    .identity { grid-template-columns: minmax(0, 7rem) minmax(0, 1fr); }
    .actions .button { font-size: 0.875rem; gap: 0.35rem; padding-inline: 0.5rem; }
  }
</style>
