<script lang="ts">
	import Choice from './Choice.svelte';
	import { t } from './language.ts';
	import Mark from './Mark.svelte';
	import Mentioned from './Mentioned.svelte';
	import type { Mention } from './recipe.ts';
	import { COLORS, FONTS, KINDS, settings, type Kind, type Settings, type Style } from './settings.svelte.ts';
	import Swatches from './Swatches.svelte';
	import Switch from './Switch.svelte';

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
			<Switch on={settings.current.joined} onturn={(joined) => choose({ joined })}>
				{t('Look like the ingredient')}
			</Switch>
		{/if}

		{#if !joined}
			<Choice title={t('Font')} values={fonts} chosen={style.font} onchoose={(font) => restyle({ font })}>
				{#snippet label(font)}<span class={font}>{t(FONTS[font])}</span>{/snippet}
			</Choice>
			<Swatches
				title={t('Colour')}
				colors={COLORS}
				chosen={style.color}
				onchoose={(color) => restyle({ color })}
			/>
			<Switch on={style.box} onturn={(box) => restyle({ box })}>{t('In a box')}</Switch>
			{#if style.color !== 'none'}
				<Switch on={style.brief} onturn={(brief) => restyle({ brief })}>
					{t('Coloured in the short version, too')}
				</Switch>
			{/if}
		{/if}
	</div>
</details>

<style>
	summary {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 14px;
		min-height: 50px;
		list-style: none;
		cursor: pointer;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	.example {
		color: var(--dim);
	}
	.example::after {
		content: '';
		display: inline-block;
		width: 7px;
		height: 7px;
		margin: 0 2px 3px 14px;
		border: solid var(--soft);
		border-width: 0 1.5px 1.5px 0;
		rotate: 45deg;
	}
	[open] .example::after {
		margin-bottom: -1px;
		rotate: 225deg;
	}
	div {
		--under: var(--bg);
		--over: light-dark(var(--field), color-mix(in srgb, var(--ink) 16%, var(--field)));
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
</style>
