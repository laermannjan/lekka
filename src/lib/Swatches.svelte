<script lang="ts" generics="Color extends string">
	import { t, type Text } from './language.ts';

	/** One of several colours, shown as dots. Each is the name of a variable in colors.css. */
	interface Props {
		title: string;
		colors: Record<Color, Text>;
		chosen: Color;
		onchoose: (color: Color) => void;
	}
	let { title, colors, chosen, onchoose }: Props = $props();

	const id = $props.id();
	const names = $derived(Object.keys(colors) as Color[]);
</script>

<fieldset>
	<legend>{title}: {t(colors[chosen])}</legend>
	{#each names as color}
		<input
			type="radio"
			name={id}
			aria-label={t(colors[color])}
			style:background="var(--{color})"
			checked={color === chosen}
			onchange={() => onchoose(color)}
		/>
	{/each}
</fieldset>

<style>
	fieldset {
		display: flex;
		flex-wrap: wrap;
		gap: 9px;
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
	input {
		width: 34px;
		height: 34px;
		margin: 0;
		border-radius: 50%;
		color: var(--dim);
		appearance: none;
		cursor: pointer;
	}
	input:checked {
		outline: 2px solid var(--ink);
		outline-offset: 3px;
	}
</style>
