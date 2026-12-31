<!-- One of the Lucide icons kept in src/assets/icons. -->
<script lang="ts">
  const icons = import.meta.glob<string>('../assets/icons/*.svg', { query: '?raw', import: 'default', eager: true });
  let { name, size = 20 }: { name: string; size?: number } = $props();
</script>

<span aria-hidden="true" style:--size="{size}px">{@html icons[`../assets/icons/${name}.svg`]}</span>

<style>
  span { display: inline-flex; flex: none; width: var(--size); height: var(--size); }
  span :global(svg) { width: 100%; height: 100%; }
</style>
