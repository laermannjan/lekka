<script lang="ts">
	import { highlight } from './highlight.ts';
	import Mark from './Mark.svelte';
	import type { Marks } from './marks.ts';
	import { settings } from './settings.svelte.ts';

	interface Props {
		text: string;
		/** To show what it would look like otherwise */
		marks?: Marks;
		/** See Mark */
		flat?: boolean;
	}
	/** Running text, in which times and temperatures stand out */
	let { text, marks, flat }: Props = $props();

	const worn = $derived(marks ?? settings.current);
</script>

{#each highlight(text) as piece}
	{#if piece.kind === 'text'}{piece.text}
	{:else}<Mark kind={piece.kind} style={worn[piece.kind]} {flat}>{piece.text}</Mark>{/if}
{/each}
