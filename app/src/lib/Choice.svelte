<script lang="ts" generics="Value extends string">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		values: Value[];
		chosen: Value;
		onchoose: (value: Value) => void;
		/** What stands on the button of a value */
		label: Snippet<[Value]>;
	}
	let { title, values, chosen, onchoose, label }: Props = $props();

	const id = $props.id();
</script>

<!-- One of a few, side by side -->
<fieldset>
	<legend>{title}</legend>
	<div class={{ pairs: values.length > 3 }}>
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
		grid-auto-columns: 1fr;
		grid-auto-flow: column;
		gap: 3px;
		padding: 3px;
		border-radius: 23px;
		background: var(--under, var(--field));
	}
	.pairs {
		grid-template-columns: 1fr 1fr;
		grid-auto-flow: row;
	}
	label {
		position: relative;
		display: grid;
		place-content: center;
		min-height: 40px;
		padding: 0 6px;
		border-radius: 20px;
		font-size: 16px;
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
