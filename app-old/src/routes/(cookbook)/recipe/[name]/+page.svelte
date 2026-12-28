<script lang="ts">
	import { tick as settled } from 'svelte';
	import { lessPortions, morePortions, showPortions } from '#lib/amount.ts';
	import { keepAwake } from '#lib/awake.ts';
	import { change } from '#lib/change.ts';
	import { opened, progressOf, type Progress } from '#lib/device.svelte.ts';
	import Foods from '#lib/Foods.svelte';
	import Icon from '#lib/Icon.svelte';
	import { t } from '#lib/language.ts';
	import Mark from '#lib/Mark.svelte';
	import { tell, tellNotChanged } from '#lib/notice.svelte.ts';
	import { factorFor, read, type Food } from '#lib/recipe.ts';
	import Roll from '#lib/Roll.svelte';
	import { settings } from '#lib/settings.svelte.ts';
	import Step from '#lib/Step.svelte';
	import Words from '#lib/Words.svelte';
	import { scaleText } from '#lib/write.ts';

	let { data } = $props();

	const entry = $derived(data.entry);
	const address = $derived(`/recipe/${encodeURIComponent(entry.name)}`);
	const progress = $derived(progressOf(entry.name));
	const { foods, steps } = $derived(progress.current);
	/** What is remembered is "6 servings", so somebody else may double the recipe without doubling it here */
	const factor = $derived((progress.current.servings ?? entry.recipe.servings) / entry.recipe.servings);
	const recipe = $derived(read(entry.text, factor));
	const fewer = $derived(lessPortions(recipe.servings));

	let brief = $state(settings.current.open === 'brief');
	let list: HTMLElement;

	function update(change: Partial<Progress>) {
		progress.current = { ...progress.current, ...change };
	}

	function rescale(servings: number | null) {
		update({ servings: servings === entry.recipe.servings ? null : servings });
	}

	/** Everything follows the amount of one food. */
	function follow(food: Food, amount: number, end: 'low' | 'high') {
		const factor = factorFor(entry.text, food.key, amount, end);
		if (factor) rescale(entry.recipe.servings * factor);
		else tell(t('Part of this amount is fixed, so it cannot be that small.'));
	}

	function tick(key: string, done: boolean) {
		update({ steps: done ? [...steps, key] : steps.filter((other) => other !== key) });
	}

	function untick() {
		const before = { foods, steps };
		update({ foods: [], steps: [] });
		tell(t('Ticks cleared'), () => update(before));
	}

	/** Writes the amounts on the screen into the recipe. */
	async function keep() {
		try {
			await change(entry, scaleText(entry.text, factor), t('Saved as the standard'), { asWritten: true });
		} catch {
			tellNotChanged();
		}
	}

	/** The step somebody is reading stays where it is, although the ones above change their height. */
	async function shorten(short: boolean) {
		const items = [...list.children];
		const reading = items.find((item) => item.getBoundingClientRect().bottom > innerHeight / 3);
		const before = reading?.getBoundingClientRect().top ?? innerHeight;
		brief = short;
		await settled();
		if (before >= innerHeight) return;
		list.closest('.roll')!.scrollTop += reading!.getBoundingClientRect().top - before;
	}

	$effect(keepAwake);
	$effect(() => progress.renew());
	// svelte-ignore state_referenced_locally
	opened.current = { ...opened.current, [entry.name]: Date.now() };
</script>

<svelte:head><title>{entry.title}</title></svelte:head>

<Roll>
	<nav class={['bar', { over: entry.picture }]}>
		<a class="round float" href="/" aria-label={t('Recipes')}><Icon name="back" /></a>
	</nav>

	<div class="page">
		<aside>
			{#if entry.picture}<img src={entry.picture} alt="" />{/if}
			<div class="wrap">
				<h1>{entry.title}</h1>
				{#each recipe.intro as note}<p class="quiet"><Words text={note} /></p>{/each}

				<!-- The buttons have their place beside the heading, so nothing below moves when they come -->
				<header>
					<h2>{t('Ingredients')}</h2>
					{#if factor !== 1}
						<button class="small" onclick={() => rescale(null)}>{t('Reset')}</button>
						<button class="small" onclick={keep}>{t('Set as standard')}</button>
					{/if}
				</header>
				<div class="portions">
					<span id="portions">{recipe.portion[recipe.servings > 1 ? 1 : 0]}</span>
					<div role="group" aria-labelledby="portions">
						<button aria-label={t('Less')} disabled={!fewer} onclick={() => rescale(fewer)}>−</button>
						<output>{showPortions(recipe.servings)}</output>
						<button aria-label={t('More')} onclick={() => rescale(morePortions(recipe.servings))}>+</button>
					</div>
				</div>

				<Foods
					foods={recipe.foods}
					steps={recipe.steps}
					bind:done={() => foods, (foods) => update({ foods })}
					onscale={follow}
				/>

				{#if recipe.tools.length}
					<p class="tools quiet">
						{t('Also needed')}
						{#each recipe.tools as tool}<Mark kind="tool">{tool}</Mark>{/each}
					</p>
				{/if}
			</div>
		</aside>

		<main class="wrap">
			<h2>{t('Preparation')}</h2>
			<ol bind:this={list}>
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
				{#if foods.length + steps.length}
					<button class="small" onclick={untick}>{t('Clear ticks')}</button>
				{/if}
			</footer>
		</main>
	</div>
</Roll>

<div class="dock float" role="toolbar" aria-label={t('View and tools')}>
	<button aria-pressed={!brief} onclick={() => shorten(false)}>{t('Full text')}</button>
	<button aria-pressed={brief} onclick={() => shorten(true)}>{t('In short')}</button>
	<hr />
	<a href="{address}/edit" aria-label={t('Edit')}><Icon name="edit" /></a>
	<a href="{address}/pictures" aria-label={t('Pictures')}><Icon name="picture" /></a>
	<a href="/settings" aria-label={t('Appearance')}><Icon name="letters" /></a>
</div>

<style>
	img {
		display: block;
		width: 100%;
		max-height: 52vh;
		aspect-ratio: 4 / 3;
		object-fit: cover;
		background: var(--field);
	}
	h1 {
		margin: 20px 0 4px;
	}
	header {
		display: flex;
		align-items: center;
		gap: 6px;
		height: 34px;
		margin-top: 30px;
	}
	header h2 {
		flex: 1;
	}
	header button {
		padding: 0 12px;
	}
	.portions {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 14px;
		margin-top: 10px;
	}
	.portions span {
		color: var(--soft);
	}
	.portions div {
		display: flex;
		align-items: center;
		border-radius: 22px;
		background: var(--field);
	}
	.portions button {
		width: 46px;
		font-size: 23px;
	}
	output {
		min-width: 40px;
		padding: 0 4px;
		font-weight: 600;
		text-align: center;
	}
	.tools {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 6px;
		margin-top: 12px;
		font-size: var(--aside);
	}

	/* The text of a step may change its height without the page following it, see shorten() */
	main {
		padding-top: 38px;
		overflow-anchor: none;
	}
	main h2 {
		margin-bottom: 4px;
	}
	section {
		padding-top: 16px;
	}
	h3 {
		font-size: var(--text);
		line-height: 1.42;
	}
	section p {
		margin-top: 2px;
		color: var(--dim);
		font-size: var(--aside);
	}
	footer {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 4px 20px;
		min-height: 44px;
		margin-top: 12px;
	}

	/* While somebody types an amount, the bar would only be in the way */
	:global(body:has(.edit)) .dock {
		visibility: hidden;
	}

	/* What scrolls below the button fades before it gets there. A picture at the top stays clear. */
	@supports (animation-timeline: scroll()) {
		.bar::before {
			content: '';
			position: absolute;
			inset: 0 0 -14px;
			z-index: -1;
			background: linear-gradient(var(--bg) 35%, transparent);
			opacity: 0;
			animation: fade linear both;
			animation-timeline: scroll();
			animation-range: 20px 60px;
		}
		.over::before {
			animation-range: 220px 300px;
		}
	}
	@keyframes fade {
		to {
			opacity: 1;
		}
	}
	@media (max-width: 959px) {
		.over {
			margin-bottom: -60px;
		}
	}
	/* Two buttons beside a heading, on small phones */
	@media (max-width: 374px) {
		header {
			gap: 4px;
		}
		header button {
			padding: 0 8px;
			font-size: 14px;
		}
	}
	@media (max-width: 339px) {
		header button {
			padding: 0 6px;
			font-size: 13px;
		}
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
			border-radius: 20px;
		}
	}
</style>
