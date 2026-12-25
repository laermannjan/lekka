<script lang="ts">
	import Editor from '#lib/Editor.svelte';

	let { data } = $props();
</script>

<svelte:head><title>{data.entry.title}</title></svelte:head>

<Editor recipe={data.entry} back="/recipe/{encodeURIComponent(data.entry.name)}" />
