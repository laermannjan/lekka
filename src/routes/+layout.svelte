<script lang="ts">
	import { onMount } from 'svelte';
	import '../app.css';
	import { reload } from '#lib/change.ts';
	import { language } from '#lib/language.ts';
	import Notice from '#lib/Notice.svelte';
	import { settings } from '#lib/settings.svelte.ts';

	let { children } = $props();

	document.documentElement.lang = language;
	$effect(() => {
		const { look, size, marks } = settings.current;
		Object.assign(document.documentElement.dataset, { look, size, marks });
	});

	onMount(() => void reload());
</script>

{@render children()}

<Notice />
