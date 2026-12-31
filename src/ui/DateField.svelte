<!-- Day, month and year. The month is a word, so 03/04 can never be mixed up. -->
<script lang="ts">
  import { MONTHS } from '../records/dates';
  import type { DateParts } from '../records/date-parts';

  let { label, value = $bindable(), onedit }:
    { label: string; value: DateParts; onedit?: () => void } = $props();
</script>

<fieldset class="field" oninput={() => onedit?.()}>
  <legend class="label">{label}</legend>
  <div>
    <input bind:value={value.day} inputmode="numeric" maxlength="2" placeholder="Day" aria-label="{label}: day" autocomplete="off">
    <select bind:value={value.month} aria-label="{label}: month">
      <option value="">Month</option>
      {#each MONTHS as month, i}<option value={String(i + 1)}>{month}</option>{/each}
    </select>
    <input bind:value={value.year} inputmode="numeric" maxlength="4" placeholder="Year" aria-label="{label}: year" autocomplete="off">
  </div>
</fieldset>

<style>
  div { display: grid; grid-template-columns: 4.2rem minmax(0, 1fr) 5.2rem; gap: 0.35rem; }
</style>
