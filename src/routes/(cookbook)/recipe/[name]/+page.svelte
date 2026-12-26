<script lang="ts">
	import { nudge, showPortions, type Amount } from '#lib/amount.ts';
	import { keepAwake } from '#lib/awake.ts';
	import { change } from '#lib/change.ts';
	import { opened, progressOf, type Progress } from '#lib/device.svelte.ts';
	import type { Entry } from '#lib/entry.ts';
	import Foods from '#lib/Foods.svelte';
	import FoodSheet from '#lib/FoodSheet.svelte';
	import { t } from '#lib/language.ts';
	import Mark from '#lib/Mark.svelte';
	import Menu from '#lib/Menu.svelte';
	import { tell, tellNotChanged } from '#lib/notice.svelte.ts';
	import PictureSheet from '#lib/PictureSheet.svelte';
	import PortionSheet from '#lib/PortionSheet.svelte';
	import { read, type Food, type MeasuredFood } from '#lib/recipe.ts';
	import { settings } from '#lib/settings.svelte.ts';
	import Step from '#lib/Step.svelte';
	import Words from '#lib/Words.svelte';
	import { changeFood, changeServings, scaleText } from '#lib/write.ts';

	let { data } = $props();

	const entry = $derived(data.entry);
	const progress = $derived(progressOf(entry.name));
	const { foods, steps } = $derived(progress.current);
	/** What is remembered is "6 servings", so somebody else may double the recipe without doubling it here */
	const factor = $derived((progress.current.servings ?? entry.recipe.servings) / entry.recipe.servings);
	const recipe = $derived(read(entry.text, factor));

	/** A single loaf can be halved, several portions go up and down one by one */
	const portionStep = $derived(entry.recipe.servings > 1 ? 1 : 0.5);
	const portions = (servings: number) => showPortions(servings, recipe.portion);
	const writtenFor = (servings: number) => t('Now written for {yield}', { yield: portions(servings) });

	let brief = $state(settings.current.open === 'brief');
	/** What is open at the bottom of the screen, and the recipe as it was when that was opened */
	type Show = 'menu' | 'pictures' | 'portions' | MeasuredFood;
	let sheet = $state.raw<{ show: Show; entry: Entry } | null>(null);
	const open = (show: Show) => (sheet = { show, entry });
	const close = () => (sheet = null);

	function update(change: Partial<Progress>) {
		progress.current = { ...progress.current, ...change };
	}

	function rescale(servings: number | null) {
		update({ servings: servings === entry.recipe.servings ? null : servings });
		close();
	}

	function tick(key: string, done: boolean) {
		update({ steps: done ? [...steps, key] : steps.filter((other) => other !== key) });
	}

	function untick() {
		const before = { foods, steps };
		update({ foods: [], steps: [] });
		tell(t('Ticks cleared'), () => update(before));
	}

	/** Changes the recipe itself, not only how it is shown here. */
	async function writeFood({ key, name }: Food, wanted: Amount) {
		const { entry: seen } = sheet!;
		close();
		try {
			await change(seen, changeFood(seen.text, key, wanted, factor), t('{food} changed', { food: name }));
		} catch {
			tellNotChanged();
		}
	}

	/** Writes the amounts on the screen into the recipe, for as many as `servings`. */
	async function writeShown(seen: Entry, servings: number) {
		close();
		try {
			const text = factor === 1 ? seen.text : scaleText(seen.text, factor);
			await change(seen, changeServings(text, servings), writtenFor(servings), { asWritten: true });
		} catch {
			tellNotChanged();
		}
	}

	$effect(keepAwake);
	$effect(() => progress.renew());
	// svelte-ignore state_referenced_locally
	opened.current = { ...opened.current, [entry.name]: Date.now() };
</script>

<svelte:head><title>{entry.title}</title></svelte:head>

<nav class="bar">
	<a href="/">‹ {t('Recipes')}</a>
	<button aria-label={t('More about this recipe')} onclick={() => open('menu')}>•••</button>
</nav>

<div class="page">
	<aside>
		{#if entry.picture}<img src={entry.picture} alt="" />{/if}
		<div class="wrap">
			<h1>{entry.title}</h1>
			{#each recipe.intro as note}<p class="quiet"><Words text={note} /></p>{/each}

			<div class="portions" role="group" aria-label={t('Amount')}>
				<button
					aria-label={t('Less')}
					disabled={recipe.servings <= portionStep}
					onclick={() => rescale(nudge(recipe.servings, portionStep, -1))}
				>
					−
				</button>
				<button class="count" onclick={() => open('portions')}>{portions(recipe.servings)}</button>
				<button aria-label={t('More')} onclick={() => rescale(nudge(recipe.servings, portionStep, 1))}>
					+
				</button>
			</div>
			{#if factor !== 1}
				<div class="scaled">
					<button class="link" onclick={() => rescale(null)}>{t('Reset')}</button>
					<button class="link" onclick={() => writeShown(entry, recipe.servings)}>
						{t('Save as standard')}
					</button>
				</div>
			{/if}

			<Foods foods={recipe.foods} bind:done={() => foods, (foods) => update({ foods })} onamount={open} />

			{#if recipe.tools.length}
				<p class="tools quiet">
					{t('Also needed')}
					{#each recipe.tools as tool}<Mark kind="tool">{tool}</Mark>{/each}
				</p>
			{/if}
		</div>
	</aside>

	<main class="wrap">
		<header>
			<h2>{t('Preparation')}</h2>
			<button class="link" onclick={() => (brief = !brief)}>{brief ? t('Full text') : t('In short')}</button>
		</header>
		<ol>
			{#each recipe.steps as step (step.key)}
				<li>
					<Step
						{step}
						{brief}
						picture={entry.pictures[step.number]}
						bind:done={() => steps.includes(step.key), (done) => tick(step.key, done)}
					/>
				</li>
			{/each}
		</ol>
		{#each recipe.extras as { title, notes }}
			<section>
				<h3>{title}</h3>
				{#each notes as note}<p><Words text={note} /></p>{/each}
			</section>
		{/each}
		<footer>
			{#if /^https?:/.test(recipe.source)}
				<a class="link" href={recipe.source} rel="noreferrer" target="_blank">
					{recipe.author ? t('After {author}', { author: recipe.author }) : t('Source')}
				</a>
			{/if}
			{#if foods.length + steps.length}<button class="link" onclick={untick}>{t('Clear ticks')}</button>{/if}
		</footer>
	</main>
</div>

{#if sheet?.show === 'menu'}
	<Menu entry={sheet.entry} onpictures={() => open('pictures')} onclose={close} />
{:else if sheet?.show === 'pictures'}
	<PictureSheet {entry} onclose={close} />
{:else if sheet?.show === 'portions'}
	<PortionSheet
		title={recipe.portion[1]}
		servings={recipe.servings}
		step={portionStep}
		show={portions}
		onscale={rescale}
		onchange={(servings) => writeShown(sheet!.entry, servings)}
		onclose={close}
	/>
{:else if sheet}
	<FoodSheet
		food={sheet.show}
		text={sheet.entry.text}
		servings={sheet.entry.recipe.servings}
		show={portions}
		onscale={rescale}
		onchange={writeFood}
		onclose={close}
	/>
{/if}

<style>
	img {
		display: block;
		width: 100%;
		max-height: 52vh;
		aspect-ratio: 4 / 3;
		object-fit: cover;
		background: var(--field);
	}
	.portions {
		display: flex;
		align-items: center;
		gap: 4px;
		margin: 18px 0 0 -10px;
	}
	.portions [aria-label] {
		width: 44px;
		font-size: 26px;
		line-height: 1;
	}
	.portions .count {
		min-width: 92px;
		padding: 0 8px;
		font-size: 19px;
		font-weight: 600;
		white-space: nowrap;
		text-decoration: underline dotted var(--soft) 1.5px;
		text-underline-offset: 5px;
	}
	.scaled {
		display: flex;
		gap: 20px;
	}
	.tools {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 6px;
		margin-top: 14px;
		font-size: var(--aside);
	}

	main {
		padding-block: 44px 56px;
	}
	header,
	footer {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 4px 20px;
	}
	footer {
		min-height: 55px;
		padding-top: 10px;
	}
	/* Above the steps in every size, because their headings belong to it */
	h2 {
		font-size: calc(var(--title) + 4px);
	}
	li,
	section,
	footer {
		border-top: 1px solid var(--line);
	}
	section {
		padding: 20px 0 24px;
	}
	h3 {
		font-size: var(--title);
		font-weight: 600;
	}
	section p {
		margin-top: 10px;
		font-size: var(--label);
	}
	@media (min-width: 960px) {
		.page {
			display: grid;
			grid-template-columns: minmax(0, 440px) minmax(0, 640px);
			justify-content: center;
			gap: 72px;
			max-width: 1240px;
			margin: auto;
			padding: 16px 40px 0;
		}
		.wrap {
			width: 100%;
			padding-inline: 0;
		}
		main {
			margin: 0;
			padding-top: 0;
		}
		img {
			max-height: none;
			border-radius: 14px;
		}
	}
</style>
