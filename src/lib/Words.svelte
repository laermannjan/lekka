<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { highlight } from './highlight.ts';
	import Mark from './Mark.svelte';

	/** Running text, in which times and temperatures stand out */
	let { text, where = 'aside' }: { text: string; where?: ComponentProps<typeof Mark>['where'] } = $props();
</script>

{#each highlight(text) as piece}
	{#if piece.kind === 'text'}{piece.text}{:else}<Mark kind={piece.kind} {where}>
			<span>{piece.text}</span>
		</Mark>{/if}
{/each}

<style>
	span {
		white-space: nowrap;
	}
</style>
