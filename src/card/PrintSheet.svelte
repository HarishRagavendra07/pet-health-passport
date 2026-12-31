<!-- The sheet that prints. It has a fixed paper width, so it can be measured
     on screen and cut down until it fits one A4 or Letter page. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { showDate } from '../records/dates';
  import { newestFirst, statuses, STATUS_WORDS } from '../records/rules';
  import type { Entry, Pet } from '../records/types';
  import Portrait from '../ui/Portrait.svelte';
  import { buildQrText, qrSvg } from './qr';

  let { pet, today }: { pet: Pet; today: string } = $props();

  // The tallest the sheet may be. A Letter page (the shorter of the two) has
  // about 259 mm between its margins. CSS uses 96 pixels per inch.
  const LIMIT = (250 * 96) / 25.4;
  const MOST = 100; // no page holds more rows than this

  const status = $derived(statuses(pet.entries, today));
  const late = $derived(newestFirst(pet.entries).filter((e) => status.get(e.id) === 'late'));
  const history = $derived(newestFirst(pet.entries).filter((e) => status.get(e.id) !== 'late'));
  const qr = $derived(buildQrText(pet, today));
  let svg = $state('');
  $effect(() => {
    void qrSvg(qr.text).then((drawn) => (svg = drawn));
  });

  let sheet: HTMLElement;
  let lateShown = $state(MOST);
  let historyShown = $state(MOST);
  const lateLeft = $derived(late.length - Math.min(late.length, lateShown));
  const historyLeft = $derived(history.length - Math.min(history.length, historyShown));

  // Remove the oldest history rows (then late rows) until it fits.
  $effect(() => {
    const [lateTotal, historyTotal] = [late.length, history.length];
    let stale = false;
    void (async () => {
      let lateRows = Math.min(lateTotal, MOST);
      let historyRows = Math.min(historyTotal, MOST);
      [lateShown, historyShown] = [lateRows, historyRows];
      await document.fonts.ready;
      await tick();
      while (!stale && sheet.offsetHeight > LIMIT && (lateRows || historyRows)) {
        if (historyRows) historyShown = --historyRows;
        else lateShown = --lateRows;
        await tick();
      }
      if (!stale) sheet.dataset.ready = 'true';
    })();
    return () => (stale = true);
  });
</script>

{#snippet rows(entries: Entry[])}
  <table>
    <thead><tr><th>Given</th><th>Shot or treatment</th><th>Next due</th><th>Status</th></tr></thead>
    <tbody>
      {#each entries as entry (entry.id)}
        <tr class="status-{status.get(entry.id)}">
          <td>{showDate(entry.date)}</td>
          <td>{entry.name}{entry.kind === 'treatment' ? ' (treatment)' : ''}</td>
          <td>{showDate(entry.nextDue) || '–'}</td>
          <td class="word">{STATUS_WORDS[status.get(entry.id)!]}</td>
        </tr>
      {/each}
    </tbody>
  </table>
{/snippet}

<article bind:this={sheet} id="sheet">
  <header>
    <div class="photo"><Portrait {pet} /></div>
    <div class="who">
      <p class="label">Pet health passport · summary</p>
      <h2>{pet.name}</h2>
      <p>{pet.type}, born {showDate(pet.birth)}</p>
      <p class="made">Made {showDate(today)} from records kept by the owner.</p>
    </div>
    <figure>
      <div id="qr" data-text={qr.text}>{@html svg}</div>
      <figcaption>{qr.left ? `QR list is cut short: ${qr.left} are not in it.` : 'QR: health facts only'}</figcaption>
    </figure>
  </header>
  {#if late.length}
    <section id="late">
      <h3 class="late-title">Late</h3>
      {@render rows(late.slice(0, lateShown))}
    </section>
  {/if}
  {#if history.length}
    <section id="history">
      <h3>History, newest first</h3>
      {@render rows(history.slice(0, historyShown))}
    </section>
  {/if}
  <p id="left-off">
    {#if !pet.entries.length}No records yet.{/if}
    {#if historyLeft}{historyLeft} older items are left off this page.{/if}
    {#if lateLeft}{lateLeft} more late items are left off this page.{/if}
  </p>
</article>

<style>
  article { width: 186mm; padding: 6mm; border: 0.6mm solid var(--gold); background: #fff; color: #111;
    font: 10pt/1.3 var(--sans); overflow-wrap: anywhere; }
  header { display: flex; gap: 5mm; align-items: flex-start; border-bottom: 0.6mm solid var(--navy); padding-bottom: 3mm; }
  .photo { width: 30mm; height: 37.5mm; flex: none; border: 0.3mm solid var(--gold); overflow: hidden; }
  .who { flex: 1; min-width: 0; }
  h2 { font-size: 24pt; margin: 1mm 0; }
  h3 { font-size: 13pt; margin: 4mm 0 1mm; }
  .late-title { color: var(--late); }
  .made { color: #555; font-size: 8.5pt; margin-top: 3mm; }
  figure { margin: 0; width: 42mm; flex: none; text-align: center; font-size: 7.5pt; }
  #qr { width: 42mm; height: 42mm; }
  #qr :global(svg) { display: block; width: 100%; height: 100%; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th { text-align: left; font-size: 7.5pt; letter-spacing: 0.08em; text-transform: uppercase; color: #555; }
  th, td { padding: 0.9mm 1mm; vertical-align: top; border-bottom: 0.2mm solid #c9c2ae; }
  th:first-child { width: 25mm; }
  th:nth-child(3) { width: 25mm; }
  th:last-child { width: 24mm; }
  .word { font-weight: 700; color: var(--tone); overflow-wrap: normal; }
  #left-off { margin-top: 2mm; font-weight: 600; }
  article, article * { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
</style>
