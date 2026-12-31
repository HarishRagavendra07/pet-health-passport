<!-- A pop-up window. The browser keeps the keyboard inside it, and Escape closes it. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props();

  function show(dialog: HTMLDialogElement) {
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => {
      dialog.close();
      opener?.focus();
    };
  }
</script>

<dialog {@attach show} aria-label={title} oncancel={(e) => { e.preventDefault(); onclose(); }}>
  <header>
    <h2>{title}</h2>
    <button type="button" class="button quiet icon-button" onclick={onclose} aria-label="Close">
      <Icon name="x" />
    </button>
  </header>
  {@render children()}
</dialog>

<style>
  dialog { width: min(30rem, calc(100vw - 1.5rem)); max-height: calc(100dvh - 1.5rem); overflow: auto;
    padding: 1.25rem; border: 1px solid var(--gold); border-radius: 14px; background: var(--page);
    color: var(--ink); box-shadow: 0 30px 80px rgb(0 0 0 / 40%); }
  dialog::backdrop { background: rgb(15 24 42 / 65%); }
  header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1rem; }
</style>
