<script lang="ts">
	import { nudge, showPortions, type Amount } from '#lib/amount.ts';
	import { keepAwake } from '#lib/awake.ts';
	import { change } from '#lib/change.ts';
	import { opened, progressOf, type Progress } from '#lib/device.svelte.ts';
	import Foods from '#lib/Foods.svelte';
	import FoodSheet from '#lib/FoodSheet.svelte';
	import { t } from '#lib/language.ts';
	import Menu from '#lib/Menu.svelte';
	import { tell, tellNotChanged } from '#lib/notice.svelte.ts';
	import PortionSheet from '#lib/PortionSheet.svelte';
	import { read, type Food, type MeasuredFood } from '#lib/recipe.ts';
	import { settings } from '#lib/settings.svelte.ts';
	import Step from '#lib/Step.svelte';
	import Words from '#lib/Words.svelte';
	import { changeFood, changeServings, scaleText } from '#lib/write.ts';

	let { data } = $props();

	const entry = $derived(data.entry);
	const progress = $derived(progressOf(entry.name));
	const { factor, foods, steps } = $derived(progress.current);
	const recipe = $derived(read(entry.text, factor));

	/** A single loaf can be halved, several portions go up and down one by one */
	const portionStep = $derived(entry.recipe.servings > 1 ? 1 : 0.5);
	const portions = (servings: number) => showPortions(servings, recipe.portion);
	const yields = (factor: number) => portions(entry.recipe.servings * factor);
	const writtenFor = (servings: number) => t('Now written for {yield}', { yield: portions(servings) });

	let brief = $state(settings.current.open === 'brief');
	/** What is open at the bottom of the screen */
	let sheet = $state.raw<'menu' | 'portions' | MeasuredFood | null>(null);

	function update(change: Partial<Progress>) {
		progress.current = { ...progress.current, ...change };
	}

	function rescale(factor: number) {
		update({ factor });
		sheet = null;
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
	async function write(text: string, message: string, next?: Partial<Progress>) {
		sheet = null;
		await change(entry, text, message, next).catch(tellNotChanged);
	}

	function writeFood({ key, name }: Food, wanted: Amount) {
		write(changeFood(entry.text, key, wanted, factor), t('{food} changed', { food: name }));
	}

	/** The amounts on the screen are for `servings`, whatever factor they are shown at. */
	function writeServings(servings: number) {
		write(changeServings(entry.text, servings / factor), writtenFor(servings));
	}

	function writeScaled() {
		write(scaleText(entry.text, factor), writtenFor(recipe.servings), { factor: 1 });
	}

	$effect(keepAwake);
	// svelte-ignore state_referenced_locally
	opened.current = { ...opened.current, [entry.name]: Date.now() };
</script>

<svelte:head><title>{entry.title}</title></svelte:head>

<nav class="bar">
	<a href="/">‹ {t('Recipes')}</a>
	<button aria-label={t('More about this recipe')} onclick={() => (sheet = 'menu')}>•••</button>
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
					onclick={() => rescale(nudge(recipe.servings, portionStep, -1) / entry.recipe.servings)}
				>
					−
				</button>
				<button class="count" onclick={() => (sheet = 'portions')}>{yields(factor)}</button>
				<button
					aria-label={t('More')}
					onclick={() => rescale(nudge(recipe.servings, portionStep, 1) / entry.recipe.servings)}
				>
					+
				</button>
			</div>
			{#if factor !== 1}
				<div class="scaled">
					<button class="link" onclick={() => rescale(1)}>{t('Reset')}</button>
					<button class="link" onclick={writeScaled}>{t('Save as standard')}</button>
				</div>
			{/if}

			<Foods
				foods={recipe.foods}
				bind:done={() => foods, (foods) => update({ foods })}
				onamount={(food) => (sheet = food)}
			/>

			{#if recipe.tools.length}
				<p class="tools quiet">
					{t('Also needed')}
					{#each recipe.tools as tool}<b>{tool}</b>{/each}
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
					<Step {step} {brief} bind:done={() => steps.includes(step.key), (done) => tick(step.key, done)} />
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

{#if sheet === 'menu'}
	<Menu recipe={entry} title={entry.title} onclose={() => (sheet = null)} />
{:else if sheet === 'portions'}
	<PortionSheet
		title={recipe.portion[1]}
		servings={recipe.servings}
		step={portionStep}
		show={portions}
		onscale={(servings) => rescale(servings / entry.recipe.servings)}
		onchange={writeServings}
		onclose={() => (sheet = null)}
	/>
{:else if sheet}
	<FoodSheet
		food={sheet}
		text={entry.text}
		{yields}
		onscale={rescale}
		onchange={writeFood}
		onclose={() => (sheet = null)}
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
	}
	.tools b {
		padding: 1px 6px;
		border-radius: 6px;
		background: var(--tool-box);
		color: var(--tool);
		font-weight: 500;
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
