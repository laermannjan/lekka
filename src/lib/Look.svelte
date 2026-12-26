<script lang="ts">
	import Choice from './Choice.svelte';
	import { t } from './language.ts';
	import Mark from './Mark.svelte';
	import Mentioned from './Mentioned.svelte';
	import type { Mention } from './recipe.ts';
	import {
		COLORS,
		FONTS,
		KINDS,
		settings,
		type Color,
		type Kind,
		type Settings,
		type Style
	} from './settings.svelte.ts';

	interface Props {
		kind: Kind;
		example: string;
		/** Shows where an amount can stand */
		food: Mention;
		/** Called after a change, with whether it is one that shows in the short version */
		onchange: (brief: boolean) => void;
	}
	let { kind, example, food, onchange }: Props = $props();

	const PLACES: Settings['place'][] = ['before', 'behind', 'brackets', 'list'];
	const colors = Object.entries(COLORS) as [Color, (typeof COLORS)[Color]][];
	const fonts = Object.keys(FONTS) as Style['font'][];

	/** An amount that looks like its food has nothing of its own to choose. */
	const joined = $derived(kind === 'amount' && settings.current.joined);
	const style = $derived(settings.current[kind]);

	function choose(choice: Partial<Settings>, brief = false) {
		settings.change(choice);
		onchange(brief);
	}
	const restyle = (choice: Partial<Style>) => choose({ [kind]: { ...style, ...choice } }, 'brief' in choice);
</script>

<!-- How one kind of thing looks in a recipe -->
<details>
	<summary>
		{t(KINDS[kind])}
		<span class="example"><Mark kind={joined ? 'food' : kind}>{example}</Mark></span>
	</summary>

	<div>
		{#if kind === 'amount'}
			<Choice
				title={t('Position')}
				values={PLACES}
				chosen={settings.current.place}
				onchoose={(place) => choose({ place })}
			>
				{#snippet label(place)}
					{#if place === 'list'}{t('As a list')}{:else}<Mentioned mention={food} {place} />{/if}
				{/snippet}
			</Choice>
			<label>
				<input type="checkbox" bind:checked={() => settings.current.joined, (joined) => choose({ joined })} />
				{t('Look like the ingredient')}
			</label>
		{/if}

		{#if !joined}
			<Choice title={t('Font')} values={fonts} chosen={style.font} onchoose={(font) => restyle({ font })}>
				{#snippet label(font)}<span class={font}>{t(FONTS[font])}</span>{/snippet}
			</Choice>
			<fieldset>
				<legend>{t('Colour')}: {t(COLORS[style.color])}</legend>
				{#each colors as [color, name]}
					<input
						type="radio"
						name="{kind}-color"
						aria-label={t(name)}
						style:background="var(--{color})"
						checked={color === style.color}
						onchange={() => restyle({ color })}
					/>
				{/each}
			</fieldset>
			<label>
				<input type="checkbox" bind:checked={() => style.box, (box) => restyle({ box })} />
				{t('In a box')}
			</label>
			{#if style.color !== 'none'}
				<label>
					<input type="checkbox" bind:checked={() => style.brief, (brief) => restyle({ brief })} />
					{t('Coloured in the short version, too')}
				</label>
			{/if}
		{/if}
	</div>
</details>

<style>
	details {
		border-bottom: 1px solid var(--line);
	}
	summary {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 14px;
		min-height: 50px;
		font-weight: 600;
		list-style: none;
		cursor: pointer;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	.example {
		color: var(--dim);
		font-weight: 400;
	}
	.example::after {
		content: '›';
		display: inline-block;
		margin-left: 12px;
		color: var(--soft);
		rotate: 90deg;
	}
	[open] .example::after {
		rotate: -90deg;
	}

	div {
		display: grid;
		gap: 16px;
		padding: 6px 0 20px;
	}
	.bold {
		font-weight: 600;
	}
	.italic {
		font-style: italic;
	}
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
	}
	[type='radio'] {
		width: 34px;
		height: 34px;
		margin: 0;
		border: 4px solid var(--bg);
		border-radius: 50%;
		color: var(--dim);
		appearance: none;
		cursor: pointer;
	}
	[type='radio']:checked {
		outline: 2px solid var(--ink);
		outline-offset: 0;
		border-radius: 50%;
	}
	label {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 30px;
		cursor: pointer;
	}
</style>
