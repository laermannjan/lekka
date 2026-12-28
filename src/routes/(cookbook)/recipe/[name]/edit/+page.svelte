<script lang="ts">
	import Editor from '#lib/Editor.svelte';

	let { data } = $props();
</script>

<svelte:head><title>{data.entry?.title ?? data.name}</title></svelte:head>

{#key data.name}
	<Editor name={data.name} recipe={data.entry} />
{/key}
