<!-- "Are you sure?" before something is deleted. -->
<script lang="ts">
  import Dialog from './Dialog.svelte';

  let { title, message, action, onconfirm, onclose }:
    { title: string; message: string; action: string; onconfirm: () => void; onclose: () => void } = $props();
</script>

<Dialog {title} {onclose}>
  <div class="stack">
    <p>{message}</p>
    <div class="row">
      <button type="button" class="button danger primary" onclick={onconfirm}>{action}</button>
      <button type="button" class="button" onclick={onclose}>Keep it</button>
    </div>
  </div>
</Dialog>
