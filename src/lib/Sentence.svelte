<script lang="ts">
	import Mark from './Mark.svelte';
	import type { Marks } from './marks.ts';
	import Mentioned from './Mentioned.svelte';
	import type { Step } from './recipe.ts';
	import Words from './Words.svelte';

	interface Props {
		parts: Step['parts'];
		marks: Marks;
		/** See Mentioned */
		bare?: boolean;
	}
	/** The text of a step, in which everything stands out that one looks for */
	let { parts, marks, bare }: Props = $props();
</script>

{#each parts as part}
	{#if part.kind === 'text'}<Words text={part.text} {marks} />
	{:else if part.kind === 'timer'}<Mark kind="time" style={marks.time}>{part.text}</Mark>
	{:else}<Mentioned mention={part} {marks} {bare} />{/if}
{/each}
