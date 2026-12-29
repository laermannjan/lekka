<script lang="ts">
	import Choice from './Choice.svelte';
	import { t } from './language.ts';
	import Mark from './Mark.svelte';
	import {
		canSwap,
		COLORS,
		FORMS,
		KINDS,
		RELATIONS,
		type Form,
		type Kind,
		type Relation,
		type Style
	} from './marks.ts';
	import Mentioned from './Mentioned.svelte';
	import type { Mention } from './recipe.ts';
	import { settings, SIZES, type Settings } from './settings.svelte.ts';
	import Tile from './Tile.svelte';

	interface Props {
		/** What is being changed: one kind, or all of them together */
		who: Kind | 'all';
		/** A word of each kind, to show what a choice makes of it */
		examples: Record<Kind, string>;
		/** A food with an amount, and one with something else said about it */
		measured: Mention;
		noted: Mention;
		onchange: () => void;
	}
	/** What the words of one kind look like in a recipe, or those of all */
	let { who = $bindable(), examples, measured, noted, onchange }: Props = $props();

	const kinds = Object.keys(KINDS) as Kind[];
	const forms = Object.keys(FORMS) as Form[];
	const relations = Object.keys(RELATIONS) as Relation[];
	const sizes = Object.keys(SIZES) as Settings['size'][];
	const LETTERS = { small: 14, normal: 18, large: 24 };

	const marks = $derived(settings.current);
	const styles = $derived(who === 'all' ? kinds.map((kind) => marks[kind]) : [marks[who]]);
	const word = $derived(who === 'all' ? t('Word') : examples[who]);

	/** Whether what is being changed looks like that, or some of it */
	function has<Part extends keyof Style>(part: Part, value: Style[Part]): boolean | 'some' {
		const count = styles.filter((style) => style[part] === value).length;
		return count === styles.length || (count > 0 && 'some');
	}
	/** What all of it has in common, and nothing special for the rest */
	const common = $derived<Style>({
		form: 'plain',
		color: has('color', styles[0].color) === true ? styles[0].color : 'text',
		bold: has('bold', true) === true,
		italic: has('italic', true) === true
	});
	const colorName = $derived(
		has('color', styles[0].color) === true &&
			COLORS.map(({ colors }) => colors[styles[0].color]).find((name) => name)
	);
	/** Without a box, there is nothing to swap, and it is plain instead. */
	const possible = (relation: Relation) => relation !== 'swapped' || canSwap(marks.food);
	/** The colours of Tokyo Night come with its theme. */
	const groups = $derived(
		COLORS.filter(
			({ title, colors }) => title !== 'Tokyo Night' || kinds.some((kind) => marks[kind].color in colors)
		)
	);

	function change(choice: Partial<Settings>) {
		settings.change(choice);
		onchange();
	}
	const restyle = (choice: Partial<Style>) =>
		change(
			Object.fromEntries((who === 'all' ? kinds : [who]).map((kind) => [kind, { ...marks[kind], ...choice }]))
		);
</script>

{#snippet relation(part: 'amount' | 'note', title: string, example: Mention)}
	<fieldset aria-label={title}>
		<legend class="quiet">{title}</legend>
		<div class="tiles">
			{#each relations as value}
				<Tile
					name={part}
					label={t(RELATIONS[value])}
					chosen={value === (possible(marks[part]) ? marks[part] : 'plain')}
					disabled={!possible(value)}
					onchoose={() => change({ [part]: value })}
				>
					<span>
						{#if possible(value)}<Mentioned
								mention={example}
								marks={{ ...marks, [part]: value }}
							/>{:else}–{/if}
					</span>
				</Tile>
			{/each}
		</div>
	</fieldset>
{/snippet}

<div class="look">
	<Choice
		title={t('What to change')}
		untitled
		columns={kinds.length + 1}
		snug
		values={['all', ...kinds] as const}
		chosen={who}
		onchoose={(other) => (who = other)}
	>
		{#snippet label(value)}{value === 'all' ? t('All') : t(KINDS[value])}{/snippet}
	</Choice>

	<div class="options">
		<fieldset>
			<legend class="quiet">{t('Form')}</legend>
			<div class="tiles">
				{#each forms as form}
					<Tile
						name="form"
						label={t(FORMS[form])}
						chosen={has('form', form)}
						onchoose={() => restyle({ form })}
					>
						<Mark style={{ ...common, form }}>{word}</Mark>
					</Tile>
				{/each}
			</div>
		</fieldset>

		<fieldset>
			<legend class="quiet">{t('Font')}</legend>
			<div class="fonts">
				<div class="tiles">
					<Tile label={t('Bold')} chosen={has('bold', true)} onchoose={(bold) => restyle({ bold })}>
						<Mark style={{ ...common, bold: true }}>{t('Bold')}</Mark>
					</Tile>
					<Tile label={t('Italic')} chosen={has('italic', true)} onchoose={(italic) => restyle({ italic })}>
						<Mark style={{ ...common, italic: true }}>{t('Italic')}</Mark>
					</Tile>
				</div>
				{#if who === 'all'}
					<div class="tiles" role="group" aria-label={t('Font size')}>
						{#each sizes as size}
							<Tile
								name="size"
								label={t(SIZES[size])}
								chosen={size === marks.size}
								onchoose={() => change({ size })}
							>
								<span style:font-size="{LETTERS[size]}px">A</span>
							</Tile>
						{/each}
					</div>
				{/if}
			</div>
		</fieldset>

		{#if who === 'food'}
			{@render relation('amount', t('Amount'), measured)}
			{@render relation('note', t('Addition'), noted)}
		{/if}

		<fieldset>
			<legend class="quiet">{t('Colour')}{colorName ? `: ${t(colorName)}` : ''}</legend>
			<!-- Real words on the page of a recipe: in a box, the other way round, and as mere text -->
			<div class="colors">
				{#each groups as { title, colors }}
					<h3 class="quiet">{t(title)}</h3>
					{#each Object.entries(colors) as [color, name]}
						<Tile
							name="color"
							label={t(name)}
							chosen={has('color', color)}
							onchoose={() => restyle({ color })}
						>
							<span class="trio">
								<Mark style={{ ...common, color, form: 'box' }}>{examples.time}</Mark>
								<Mark style={{ ...common, color, form: 'swapped' }}>{t('Salt')}</Mark>
								<Mark style={{ ...common, color }}>{t('Pot')}</Mark>
							</span>
						</Tile>
					{/each}
				{/each}
			</div>
		</fieldset>
	</div>
</div>

<style>
	.look {
		display: grid;
		gap: 8px;
	}
	.options {
		display: grid;
		gap: 18px;
		padding: 16px;
		border-radius: 22px;
		background: var(--field);
	}
	.tiles {
		display: grid;
		grid-auto-columns: minmax(0, 1fr);
		grid-auto-flow: column;
		gap: 6px;
	}
	.fonts {
		display: flex;
		gap: 18px;
	}
	.fonts > .tiles {
		flex: 1;
	}
	.colors {
		--height: 38px;
		display: grid;
		grid-template-columns: 1fr 1fr;
		padding: 2px 6px 8px;
		border-radius: 16px;
		background: var(--bg);
	}
	h3 {
		grid-column: 1 / -1;
		margin: 10px 8px 2px;
		font-size: 14px;
		font-weight: 400;
	}
	.trio {
		display: flex;
		gap: 5px;
	}
	@media (max-width: 339px) {
		.trio {
			gap: 3px;
		}
	}
</style>
