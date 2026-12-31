<!-- The frame of the app: the cover at the top and the open screen below. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { todayString } from './records/dates';
  import { allPets, setUp } from './records/db';
  import { loadSamplePets } from './records/samples';
  import type { Pet } from './records/types';
  import Boarding from './screens/Boarding.svelte';
  import Passport from './screens/Passport.svelte';
  import PetDialog from './screens/PetDialog.svelte';
  import Scan from './screens/Scan.svelte';
  import ShareCard from './screens/ShareCard.svelte';
  import Summary from './screens/Summary.svelte';
  import Icon from './ui/Icon.svelte';
  import Portrait from './ui/Portrait.svelte';
  import { go, linkTo, route } from './ui/router';

  let pets = $state.raw<Pet[] | undefined>();
  let today = $state(todayString());
  let problem = $state('');
  let failed = $state(false);
  let addingPet = $state(false);

  const asked = $derived(pets?.find((p) => p.id === $route.petId));
  const pet = $derived(asked ?? pets?.[0]);
  // If the pet in the address is gone, never carry its scan over to another pet.
  const screen = $derived(asked ? $route.screen : 'passport');

  onMount(() => {
    let subscription: { unsubscribe(): void } | undefined;
    const fail = (error: unknown) => {
      console.error(error);
      failed = true;
    };
    setUp(loadSamplePets)
      .then((state) => {
        if (state === 'v1-damaged') {
          problem = 'Your version 1 records could not be read. They have not been changed or erased.';
        }
        subscription = allPets.subscribe({ next: (list) => (pets = list), error: fail });
      })
      .catch(fail);
    // The day can change while the app is left open.
    const refresh = () => (today = todayString());
    const timer = setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      subscription?.unsubscribe();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  });
</script>

<header class="cover no-print">
  <div class="inner">
    <a class="brand" href={pet ? linkTo(pet.id) : '#/'}>
      <span class="emblem"><Icon name="paw-print" size={22} /></span>
      <span>Pet health passport</span>
    </a>
    {#if pets}
      <nav aria-label="Pets">
        {#each pets as other (other.id)}
          <a href={linkTo(other.id)} aria-current={other.id === pet?.id ? 'page' : undefined}>
            <span class="face"><Portrait pet={other} /></span>
            <span class="name">{other.name}</span>
          </a>
        {/each}
        <button type="button" onclick={() => (addingPet = true)}>
          <span class="face plus"><Icon name="plus" /></span>
          <span class="name">Add pet</span>
        </button>
      </nav>
    {/if}
  </div>
</header>

<main>
  {#if problem}<p class="notice bad no-print" role="alert">{problem}</p>{/if}

  {#if failed}
    <p class="notice bad" role="alert">
      The app could not open its records. Nothing has been erased. Private browsing windows can block
      storage, so try a normal window, or reload the page.
    </p>
  {:else if !pets}
    <p class="page" role="status">Opening your passport…</p>
  {:else if !pet}
    <section class="page empty">
      <span class="emblem"><Icon name="paw-print" size={40} /></span>
      <h1>Start a passport</h1>
      <p class="muted">Add your pet, then scan an old vet paper or type the records by hand.
        Everything stays on this device.</p>
      <button type="button" class="button primary big" onclick={() => (addingPet = true)}>
        <Icon name="plus" /> Add your pet
      </button>
    </section>
  {:else}
    {#if screen === 'scan'}
      <!-- Not restarted when the pet changes, so "Add to" keeps the scan. -->
      <Scan {pet} {pets} {today} />
    {:else}
      <!-- Start each of these afresh when the pet changes. -->
      {#key pet.id}
        {#if screen === 'boarding'}
          <Boarding {pet} {today} />
        {:else if screen === 'summary'}
          <Summary {pet} {today} />
        {:else if screen === 'card'}
          <ShareCard {pet} {today} />
        {:else}
          <Passport {pet} {today} />
        {/if}
      {/key}
    {/if}
  {/if}
</main>

{#if addingPet}
  <PetDialog {today} onclose={() => (addingPet = false)} onsaved={(id) => go(id)} />
{/if}

<style>
  .cover { background: var(--navy); color: var(--gold-light); border-bottom: 3px solid var(--gold); }
  .inner { max-width: 70rem; margin: 0 auto; padding: 0.6rem 1rem; display: flex; flex-wrap: wrap;
    align-items: center; justify-content: space-between; gap: 0.5rem 1.5rem; }
  .brand { display: flex; align-items: center; gap: 0.6rem; color: inherit; text-decoration: none;
    font: 600 1.35rem var(--serif); letter-spacing: 0.02em; }
  .emblem { display: grid; place-items: center; width: 2.4rem; height: 2.4rem; border-radius: 50%;
    border: 1.5px solid var(--gold); box-shadow: inset 0 0 0 3px var(--navy), inset 0 0 0 4px var(--gold); }
  nav { display: flex; gap: 0.4rem; overflow-x: auto; max-width: 100%; padding: 4px; }
  nav a, nav button { display: flex; align-items: center; gap: 0.45rem; flex: none; min-height: 2.75rem;
    padding: 0.25rem 0.8rem 0.25rem 0.3rem; border: 1px solid rgb(220 197 138 / 35%); border-radius: 999px;
    background: none; color: #f6efdc; font: 600 1rem var(--sans); text-decoration: none; cursor: pointer; }
  nav a[aria-current] { background: var(--page); color: var(--navy); border-color: var(--gold); }
  .face { width: 2rem; height: 2rem; border-radius: 50%; overflow: hidden; flex: none; }
  .plus { display: grid; place-items: center; }
  .name { max-width: 9rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  main { max-width: 70rem; margin: 0 auto; padding: 1.25rem 1rem 3rem; display: grid;
    grid-template-columns: minmax(0, 1fr); gap: 1rem; }
  .empty { max-width: 30rem; margin: 2rem auto; text-align: center; display: grid; gap: 1rem; justify-items: center; }
  .empty .emblem { width: 5rem; height: 5rem; color: var(--gold);
    box-shadow: inset 0 0 0 4px var(--page), inset 0 0 0 5px var(--gold); }
  @media print {
    main { display: block; padding: 0; margin: 0; max-width: none; }
  }
</style>
