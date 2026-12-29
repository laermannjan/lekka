<script lang="ts">
	import { onMount } from 'svelte';
	import '../app.css';
	import { reload } from '#lib/change.ts';
	import { language } from '#lib/language.ts';
	import Notice from '#lib/Notice.svelte';
	import { settings } from '#lib/settings.svelte.ts';
	import { keepUpToDate } from '#lib/update.ts';

	let { children } = $props();

	/** What the page looks like in light and in dark, as in colors.css */
	const PAGES = { plain: ['#ffffff', '#191919'], 'tokyo-night': ['#e6e7ed', '#1a1b26'] };

	document.documentElement.lang = language;
	$effect(() => {
		const { look, size, accent, background } = settings.current;
		Object.assign(document.documentElement.dataset, { look, size, accent, background });
		// The bar of the phone, above the page. There is one line for a light phone and one for a dark one.
		for (const bar of document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]')) {
			const dark = look === 'auto' ? bar.media.includes('dark') : look === 'dark';
			bar.content = PAGES[background][dark ? 1 : 0];
		}
	});

	onMount(() => void reload());
	keepUpToDate();
</script>

{@render children()}

<Notice />
