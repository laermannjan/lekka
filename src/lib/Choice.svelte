<script lang="ts" generics="Value extends string">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		/** Leaves the title to those who cannot see that it goes without saying */
		untitled?: boolean;
		columns?: number;
		values: Value[];
		chosen: Value;
		onchoose: (value: Value) => void;
		/** What stands on the button of a value */
		label: Snippet<[Value]>;
	}
	let {
		title,
		untitled = false,
		values,
		columns = values.length > 3 ? 2 : values.length,
		chosen,
		onchoose,
		label
	}: Props = $props();

	const id = $props.id();
</script>

<!-- One of a few, side by side -->
<fieldset aria-label={title}>
	{#if !untitled}<legend>{title}</legend>{/if}
	<div style:grid-template-columns="repeat({columns}, 1fr)">
		{#each values as value}
			<label>
				<input type="radio" name={id} {value} checked={value === chosen} onchange={() => onchoose(value)} />
				<span>{@render label(value)}</span>
			</label>
		{/each}
	</div>
</fieldset>

<style>
	fieldset {
		margin: 0;
		padding: 0;
		border: 0;
	}
	legend {
		margin-bottom: 8px;
		padding: 0;
		color: var(--soft);
		font-size: 15px;
	}
	/* `--under` and `--over` are for a choice that stands on a grey area itself */
	div {
		display: grid;
		gap: 3px;
		padding: 3px;
		border-radius: 23px;
		background: var(--under, var(--field));
	}
	label {
		position: relative;
		display: grid;
		place-content: center;
		min-height: 40px;
		padding: 0 2px;
		border-radius: 20px;
		font-size: min(16px, 4vw);
		line-height: 1.2;
		text-align: center;
		cursor: pointer;
	}
	label:has(:checked) {
		background: var(--over, var(--group));
		font-weight: 500;
	}
	label:has(:focus-visible) {
		outline: 2px solid var(--accent);
	}
	input {
		position: absolute;
		opacity: 0;
	}
</style>
