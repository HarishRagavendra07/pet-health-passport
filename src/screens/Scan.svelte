<!-- Paper to Passport: pick a photo, watch it being read, check, then add. -->
<script lang="ts">
  import { onDestroy, tick } from 'svelte';
  import { addEntries, newId } from '../records/db';
  import { reviewState, toReview, type ReviewItem } from '../records/review';
  import { headline } from '../records/rules';
  import type { Entry, Pet } from '../records/types';
  import { cutClippings, openPhoto, rotate, ScanProblem } from '../scan/image';
  import type { SkippedLine } from '../scan/parse';
  import { scanPhoto } from '../scan/reader';
  import { announce } from '../ui/arrival';
  import Icon from '../ui/Icon.svelte';
  import { liftOff, stillness } from '../ui/lift-off';
  import { go, linkTo } from '../ui/router';
  import PaperView from './PaperView.svelte';
  import ReviewRow from './ReviewRow.svelte';

  let { pet, pets, today }: { pet: Pet; pets: Pet[]; today: string } = $props();

  const SAMPLES = [
    { file: 'clinic-record', title: 'Clinic record', note: 'Tilted and creased' },
    { file: 'cat-certificate', title: 'Cat certificate', note: 'Flat, clear print' },
    { file: 'boarding-slip', title: 'Boarding slip', note: 'Crooked photo' },
  ];

  let step = $state<'choose' | 'turn' | 'reading' | 'review'>('choose');
  let problem = $state('');
  let file = $state.raw<Blob>();
  let turns = $state(0);
  let picture = $state(''); // what is shown on the left
  let size = $state({ width: 1, height: 1 });
  let progress = $state(0);
  let paper = $state.raw<HTMLCanvasElement>();
  let items = $state<ReviewItem[]>([]);
  let skipped = $state.raw<SkippedLine[]>([]);
  let focused = $state('');
  let saving = $state(false);
  let tried = $state(false);
  let running: AbortController | undefined;
  let paperView = $state<PaperView>();
  let list = $state<HTMLElement>();

  const checks = $derived(reviewState(items, pet.entries, today));
  const toAdd = $derived(checks.filter((c) => c.included));
  const blocked = $derived(checks.filter((c) => c.blocked));

  function show(canvas: HTMLCanvasElement) {
    size = { width: canvas.width, height: canvas.height };
    picture = canvas.toDataURL('image/jpeg', 0.85);
  }

  async function preview() {
    try {
      const photo = await openPhoto(file!);
      show(turns % 4 ? rotate(photo, (turns % 4) * 90) : photo);
      step = 'turn';
    } catch (error) {
      if (!(error instanceof ScanProblem)) throw error;
      problem = error.message;
      step = 'choose';
    }
  }

  function chosen(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const picked = input.files?.[0];
    input.value = ''; // so the same file can be picked again
    if (!picked) return;
    file = picked;
    turns = 0;
    problem = '';
    void preview();
  }

  function turn(by: number) {
    turns = (turns + by + 4) % 4;
    problem = '';
    void preview();
  }

  async function trySample(name: string) {
    problem = '';
    try {
      const response = await fetch(`samples/${name}.jpg`);
      if (!response.ok) throw new Error(`Sample ${name} is missing`);
      file = await response.blob();
    } catch {
      problem = 'The sample could not be opened. Reload the page and try again.';
      return;
    }
    turns = 0;
    await read();
  }

  async function read() {
    const control = new AbortController();
    running = control;
    problem = '';
    progress = 0;
    picture = '';
    step = 'reading';
    try {
      const result = await scanPhoto(file!, turns, {
        signal: control.signal,
        onPaper: (canvas) => {
          if (!control.signal.aborted) show(canvas);
        },
        onProgress: (fraction) => (progress = fraction),
      });
      if (control.signal.aborted) return;
      paper = result.paper;
      items = result.items.map((found) => toReview(found, newId()));
      skipped = result.skipped;
      tried = false;
      step = 'review';
      await tick();
      if (!stillness()) await liftOff(picture, size, paperView!.image(), items, list!);
    } catch (error) {
      if (control.signal.aborted) return;
      if (!(error instanceof ScanProblem)) console.error(error);
      problem = error instanceof ScanProblem ? error.message : 'Something went wrong. Nothing was saved.';
      // Keep a readable picture on screen, so it can be turned and tried again.
      if (picture) await preview();
      else step = 'choose';
    }
  }

  function cancel() {
    running?.abort();
    go(pet.id);
  }
  onDestroy(() => running?.abort());

  function focusItem(id: string) {
    focused = id;
    const row = document.getElementById(`item-${id}`);
    row?.scrollIntoView({ block: 'nearest', behavior: stillness() ? 'auto' : 'smooth' });
    row?.focus({ preventScroll: true });
  }

  async function useLine(line: SkippedLine) {
    const item = toReview(line.item, newId());
    skipped = skipped.filter((other) => other !== line);
    items.push(item);
    await tick();
    focusItem(item.id);
  }

  async function add() {
    tried = true;
    if (blocked.length) {
      focusItem(blocked[0].item.id);
      return;
    }
    saving = true;
    try {
      const entries: Entry[] = await Promise.all(toAdd.map(async ({ item, value }) => ({
        id: item.id,
        ...value,
        clippings: await cutClippings(paper!, item),
      })));
      const wasLate = headline(pet.entries, today).status === 'late';
      await addEntries(pet.id, entries);
      const now = headline([...pet.entries, ...entries], today);
      const count = `${entries.length} ${entries.length === 1 ? 'record' : 'records'}`;
      announce({
        ids: new Set(entries.map((e) => e.id)),
        message: `${count} added to ${pet.name}'s passport.${wasLate && now.status !== 'late' ? ' Nothing is late any more.' : ''}`,
      });
      go(pet.id);
    } catch (error) {
      problem = `Not saved. ${(error as Error).message}`;
      saving = false;
    }
  }

  // Changing the pet here keeps the scan, because only the address changes.
  function changePet(event: Event) {
    go((event.currentTarget as HTMLSelectElement).value, 'scan');
  }
</script>

<div class="title">
  <a class="button quiet icon-button" href={linkTo(pet.id)} aria-label="Back to {pet.name}'s passport">
    <Icon name="arrow-left" />
  </a>
  <h1>Scan a vet paper</h1>
  <span class="muted">for {pet.name}</span>
</div>

{#if problem}<p class="notice bad" role="alert">{problem}</p>{/if}

{#if step === 'choose'}
  <section class="choose">
    <div class="page drop stack">
      <Icon name="scan-line" size={52} />
      <h2>Take or choose a photo</h2>
      <p class="muted">A printed vet record, flat and in good light. The photo is read on this device and is never uploaded.</p>
      <div class="row centre">
        <label class="button primary file">
          <Icon name="camera" /> Take a photo
          <input type="file" accept="image/*" capture="environment" class="sr-only" onchange={chosen}>
        </label>
        <label class="button file">
          <Icon name="image-up" /> Choose a photo
          <input type="file" accept="image/*" class="sr-only" onchange={chosen}>
        </label>
      </div>
      <p class="muted small">Handwriting is not read. You can always type records by hand.</p>
    </div>
    <div class="page stack">
      <h2>Or try a made-up sample</h2>
      <ul>
        {#each SAMPLES as sample}
          <li>
            <button type="button" onclick={() => trySample(sample.file)}>
              <img src="samples/{sample.file}.jpg" alt="">
              <strong>{sample.title}</strong>
              <span class="muted">{sample.note}</span>
            </button>
          </li>
        {/each}
      </ul>
    </div>
  </section>
{:else if step === 'turn'}
  <section class="turn page stack">
    <PaperView {picture} {size} />
    <p class="muted">Turn the paper until the writing is upright.</p>
    <div class="row centre">
      <button type="button" class="button" onclick={() => turn(-1)}><Icon name="rotate-ccw" /> Turn left</button>
      <button type="button" class="button" onclick={() => turn(1)}><Icon name="rotate-cw" /> Turn right</button>
    </div>
    <button type="button" class="button primary big" onclick={read}><Icon name="scan-line" /> Read this paper</button>
    <button type="button" class="button quiet" onclick={cancel}>Cancel</button>
  </section>
{:else}
  <div class="work">
    <div class="left">
      {#if picture}
        <PaperView bind:this={paperView} {picture} {size} scanning={step === 'reading'}
          {items} {skipped} {focused} onpick={focusItem} />
      {/if}
    </div>

    {#if step === 'reading'}
      <section class="page stack" aria-live="polite">
        <h2>Reading the paper…</h2>
        <progress max="1" value={progress} aria-label="Reading progress"></progress>
        <p class="muted">This happens on your device and works with no internet.</p>
        <button type="button" class="button" onclick={cancel}>Cancel</button>
      </section>
    {:else}
      <section class="stack" aria-label="What was found">
        <div class="page found-head">
          <h2>Found {items.length} {items.length === 1 ? 'item' : 'items'}</h2>
          <p class="muted">Compare each with your paper. Tap a date to see it up close. Nothing is saved yet.</p>
          {#if pets.length > 1}
            <label class="field"><span class="label">Add to</span>
              <select value={pet.id} onchange={changePet}>
                {#each pets as other}<option value={other.id}>{other.name}</option>{/each}
              </select>
            </label>
          {/if}
        </div>

        <ol bind:this={list} class="stack">
          {#each checks as check, i (check.item.id)}
            <ReviewRow {check} bind:item={items[i]} {paper} petName={pet.name} {tried}
              focused={focused === check.item.id} onfocus={() => (focused = check.item.id)} />
          {/each}
        </ol>

        {#if skipped.length}
          <section class="page stack skipped" aria-label="Lines not understood">
            <h3><Icon name="triangle-alert" size={18} /> {skipped.length} {skipped.length === 1 ? 'line was' : 'lines were'} not understood</h3>
            <p class="muted">They are marked with a dashed line on your paper. If one is a shot or treatment, add it here.</p>
            <ul class="lines">
              {#each skipped as line (line)}
                <li>
                  <span>“{line.text}”</span>
                  <button type="button" class="button" onclick={() => useLine(line)}
                    aria-label="Add this line: {line.text}"><Icon name="plus" size={16} /> Add this line</button>
                </li>
              {/each}
            </ul>
          </section>
        {/if}

        <div class="page stack finish">
          {#if blocked.length}
            <p class={[{ errors: tried }]} role={tried ? 'alert' : undefined}>
              {blocked.length} {blocked.length === 1 ? 'item needs' : 'items need'} checking before you can add.
            </p>
          {:else if !toAdd.length}
            <p>There is nothing new to add.</p>
          {/if}
          <button type="button" class="button primary big" onclick={add} disabled={saving || !toAdd.length}>
            <Icon name="check" /> {saving ? 'Adding…' : 'Add to passport'}
          </button>
          <button type="button" class="button" onclick={cancel}>Cancel, save nothing</button>
        </div>
      </section>
    {/if}
  </div>
{/if}

<style>
  .title { display: flex; align-items: center; flex-wrap: wrap; gap: 0 0.6rem; }
  .choose { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; align-items: stretch; }
  .drop { justify-items: center; text-align: center; align-content: center; border: 2px dashed var(--gold); padding: 2rem 1.25rem; }
  .drop > :global(span) { color: var(--gold); }
  .centre { justify-content: center; }
  .file:focus-within { outline: 3px solid var(--gold); outline-offset: 2px; }
  .small { font-size: 0.9rem; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.6rem; }
  li button { display: grid; gap: 0.15rem; width: 100%; height: 100%; align-content: start; padding: 0.4rem; cursor: pointer;
    background: #fffdf7; border: 1.5px solid var(--line); border-radius: 8px; font: inherit; color: inherit; text-align: left; line-height: 1.25; }
  li button:hover { border-color: var(--navy); }
  li img { width: 100%; aspect-ratio: 4 / 5; object-fit: cover; border-radius: 4px; }
  li span { font-size: 0.85rem; }
  .turn { max-width: 34rem; width: 100%; margin: 0 auto; text-align: center; }
  .work { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; align-items: start; }
  ol { list-style: none; margin: 0; padding: 0; gap: 0.6rem; }
  .skipped { border-left: 5px solid var(--late); }
  .skipped h3 { display: flex; align-items: center; gap: 0.4rem; margin: 0; }
  .lines { grid-template-columns: minmax(0, 1fr); }
  .lines li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem;
    border-top: 1px solid var(--line); padding-top: 0.6rem; }
  .lines span { flex: 1 1 14rem; font-size: 1rem; overflow-wrap: anywhere; }
  .lines .button { width: auto; height: auto; display: inline-flex; padding: 0.4rem 0.8rem; }
  .found-head { display: grid; gap: 0.5rem; }
  progress { appearance: none; width: 100%; height: 0.6rem; border: 0; border-radius: 9px; overflow: hidden; background: var(--line); }
  progress::-webkit-progress-bar { background: var(--line); }
  progress::-webkit-progress-value { background: var(--navy); transition: width 0.2s; }
  progress::-moz-progress-bar { background: var(--navy); }
  @media (min-width: 56rem) {
    .choose { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    .work { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    .left { position: sticky; top: 1rem; }
  }
</style>
