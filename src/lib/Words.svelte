<script lang="ts">
	import { highlight } from './highlight.ts';

	let { text }: { text: string } = $props();
</script>

{#each highlight(text) as piece}
	{#if piece.kind === 'text'}{piece.text}{:else}<b class={piece.kind}>{piece.text}</b>{/if}
{/each}

<style>
	b {
		color: var(--time);
		font-weight: 600;
		white-space: nowrap;
	}
	.heat {
		color: var(--heat);
	}
</style>
