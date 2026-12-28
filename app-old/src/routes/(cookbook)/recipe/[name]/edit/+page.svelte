<script lang="ts">
	import Editor from '#lib/Editor.svelte';

	let { data } = $props();
</script>

<svelte:head><title>{data.entry?.title ?? data.name}</title></svelte:head>

<Editor name={data.name} recipe={data.entry} />
