<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { beforeNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { places } from './device.svelte.ts';

	/** The part of a screen that scrolls. Whoever comes back finds it where it was. */
	let { children }: { children: Snippet } = $props();

	const path = page.url.pathname;
	let roll: HTMLElement;

	function restore() {
		roll.scrollTop = places.current[path] ?? 0;
		// From the list, a recipe starts at its beginning
		if (path === '/') places.current = {};
	}
	function keep() {
		places.current = { ...places.current, [path]: roll.scrollTop };
	}
	beforeNavigate(keep);
	onMount(restore);
</script>

<svelte:document onvisibilitychange={keep} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (an iPhone reports taps on mere text only inside of something that listens, and a tap beside a field or button puts it away) -->
<div class="roll" bind:this={roll} onclickcapture={() => {}}>
	{@render children()}
</div>

<style>
	.roll {
		flex: 1;
		overflow: hidden auto;
		overscroll-behavior: contain;
		scrollbar-gutter: stable;
		/* What floats above it covers nothing at the end */
		padding-bottom: 110px;
	}
	@media print {
		.roll {
			overflow: visible;
		}
	}
</style>
