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
	import Switch from './Switch.svelte';

	/** What the words of one kind look like in a recipe */
	interface Props {
		kind: Kind;
		/** A word of each kind, to show what a choice makes of it */
		examples: Record<Kind, string>;
		/** Shows where an amount can stand */
		food: Mention;
		/** Called after a change, with whether it is one that shows in the short version */
		onchange: (brief: boolean) => void;
	}
	let { kind = $bindable(), examples, food, onchange }: Props = $props();

	const PLACES: Settings['place'][] = ['before', 'behind', 'brackets', 'list'];
	const kinds = Object.keys(KINDS) as Kind[];
	const fonts = Object.keys(FONTS) as Style['font'][];
	const colors = Object.keys(COLORS) as Color[];

	/** An amount that looks like its food has nothing of its own to choose. */
	const joined = $derived(kind === 'amount' && settings.current.joined);
	const style = $derived(settings.current[kind]);

	function choose(choice: Partial<Settings>, brief = false) {
		settings.change(choice);
		onchange(brief);
	}
	const restyle = (choice: Partial<Style>) => choose({ [kind]: { ...style, ...choice } }, 'brief' in choice);
</script>

<div class="look">
	<Choice
		title={t('What to change')}
		untitled
		columns={3}
		values={kinds}
		chosen={kind}
		onchoose={(other) => (kind = other)}
	>
		{#snippet label(kind)}{t(KINDS[kind])}{/snippet}
	</Choice>

	<div class="options">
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
			<Switch on={settings.current.joined} onturn={(joined) => choose({ joined })}>
				{t('Look like the ingredient')}
			</Switch>
		{/if}

		{#if !joined}
			<fieldset>
				<legend>{t('Colour')}: {t(COLORS[style.color])}</legend>
				<div class="colors">
					{#each colors as color (color)}
						<label>
							<input
								type="radio"
								name="color"
								aria-label={t(COLORS[color])}
								checked={color === style.color}
								onchange={() => restyle({ color })}
							/>
							{#if color === 'none' || color === 'soft'}
								{t(COLORS[color])}
							{:else}
								<Mark {kind} tint={color}>{examples[kind]}</Mark>
							{/if}
						</label>
					{/each}
				</div>
			</fieldset>
			<Choice title={t('Font')} values={fonts} chosen={style.font} onchoose={(font) => restyle({ font })}>
				{#snippet label(font)}<span class={font}>{t(FONTS[font])}</span>{/snippet}
			</Choice>
			<Switch on={style.box} onturn={(box) => restyle({ box })}>{t('In a box')}</Switch>
			{#if style.color !== 'none'}
				<Switch on={style.brief} onturn={(brief) => restyle({ brief })}>
					{t('Coloured in the short version')}
				</Switch>
			{/if}
		{/if}
	</div>
</div>

<style>
	.look {
		display: grid;
		gap: 8px;
	}
	.options {
		--under: var(--bg);
		--over: light-dark(var(--field), color-mix(in srgb, var(--ink) 16%, var(--field)));
		display: grid;
		gap: 18px;
		padding: 16px;
		border-radius: 22px;
		background: var(--field);
	}
	.bold {
		font-weight: 600;
	}
	.italic {
		font-style: italic;
	}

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
	/* Two without a colour, then the others in the order of the rainbow */
	.colors {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 6px;
	}
	label {
		position: relative;
		display: grid;
		place-content: center;
		min-height: 42px;
		border-radius: 12px;
		background: var(--bg);
		color: var(--dim);
		font-size: 14px;
		line-height: 1.3;
		text-align: center;
		white-space: nowrap;
		cursor: pointer;
	}
	label:nth-child(-n + 2) {
		grid-column: span 2;
	}
	label:has(:checked) {
		box-shadow: 0 0 0 2px var(--accent);
	}
	label:has(:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 4px;
	}
	input {
		position: absolute;
		opacity: 0;
	}
	@media (max-width: 359px) {
		label {
			font-size: 12.5px;
		}
		label :global(.box) {
			padding-inline: 2px;
		}
	}
</style>
