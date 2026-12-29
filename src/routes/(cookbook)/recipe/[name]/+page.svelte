<script lang="ts">
	import { tick as settled } from 'svelte';
	import { goto } from '$app/navigation';
	import { lessPortions, morePortions, showPortions } from '#lib/amount.ts';
	import { keepAwake } from '#lib/awake.ts';
	import { change, remove, RECIPES } from '#lib/change.ts';
	import { follow, narrow } from '#lib/convert.ts';
	import { opened, progressOf, type Progress } from '#lib/device.svelte.ts';
	import Icon from '#lib/Icon.svelte';
	import { t } from '#lib/language.ts';
	import { tell, tellFailed } from '#lib/notice.svelte.ts';
	import Recipe from '#lib/Recipe.svelte';
	import { read, type Food } from '#lib/recipe.ts';
	import { settings } from '#lib/settings.svelte.ts';
	import { scaleText } from '#lib/write.ts';

	let { data } = $props();

	const entry = $derived(data.entry);
	const address = $derived(`/recipe/${encodeURIComponent(entry.name)}`);
	/** Whatever changes something for everybody needs the server. */
	const offline = $derived(!!data.copied);
	const progress = $derived(progressOf(entry.name));
	const { foods, steps, chosen = {} } = $derived(progress.current);
	/** What is remembered is "6 servings", so somebody else may double the recipe without doubling it here */
	const factor = $derived((progress.current.servings ?? entry.recipe.servings) / entry.recipe.servings);
	const text = $derived(narrow(entry.text, chosen));
	const recipe = $derived(read(text, factor));
	const converted = $derived(factor !== 1 || text !== entry.text);
	const fewer = $derived(lessPortions(recipe.servings));

	const brief = $derived(progress.current.brief ?? settings.current.open === 'brief');
	let list = $state<HTMLElement>()!;
	/** Whether somebody has tapped the bin, and the button that really deletes is there */
	let asking = $state(false);

	function update(change: Partial<Progress>) {
		progress.current = { ...progress.current, ...change };
	}

	function rescale(servings: number | null) {
		update({ servings: servings === entry.recipe.servings ? null : servings });
	}

	/** Everything follows the amount of one food. */
	function convert({ key }: Food, amount: number) {
		const next = follow(entry.text, { factor, chosen }, key, amount);
		if (!next) return tell(t('Part of this amount is fixed, so it cannot be that small.'));
		update({ chosen: next.chosen });
		rescale(entry.recipe.servings * next.factor);
	}

	function reset() {
		update({ servings: null, chosen: {} });
	}

	/** Writes the amounts on the screen into the recipe. */
	async function keep() {
		try {
			await change(entry, scaleText(text, factor), t('Saved as the standard'), { asWritten: true });
		} catch (error) {
			tellFailed(error);
		}
	}

	async function removeAll() {
		asking = false;
		try {
			await remove(entry);
			await goto('/', { invalidate: [RECIPES], replaceState: true });
		} catch (error) {
			tellFailed(error);
		}
	}

	/** A tap beside the button puts it away and does nothing else. */
	function leave(event: MouseEvent) {
		if (!asking || (event.target as Element).closest('.bin, .sure')) return;
		event.stopPropagation();
		event.preventDefault();
		asking = false;
	}

	/** The step somebody is reading stays where it is, although the ones above change their height. */
	async function shorten(short: boolean) {
		const items = [...list.children];
		const reading = items.find((item) => item.getBoundingClientRect().bottom > innerHeight / 3);
		const before = reading?.getBoundingClientRect().top ?? innerHeight;
		update({ brief: short });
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
<svelte:window
	onclickcapture={leave}
	onkeydown={({ key }) => {
		if (key === 'Escape') asking = false;
	}}
/>

<Recipe
	title={entry.title}
	picture={entry.picture}
	pictures={entry.pictures}
	{recipe}
	{brief}
	bind:foods={() => foods, (foods) => update({ foods })}
	bind:steps={() => steps, (steps) => update({ steps })}
	onscale={convert}
	bind:list
>
	{#snippet top()}
		<a class="round float" href="/" aria-label={t('Recipes')}><Icon name="back" /></a>
		<button
			class="round float bin"
			disabled={offline}
			onclick={() => (asking = true)}
			aria-label={t('Delete recipe')}
		>
			<Icon name="remove" />
		</button>
	{/snippet}

	{#snippet buttons()}
		{#if converted}
			<button class="small" onclick={reset}>{t('Reset')}</button>
			<button class="small" disabled={offline} onclick={keep}>{t('Set as standard')}</button>
		{/if}
	{/snippet}

	{#snippet portions()}
		<div class="portions">
			<span id="portions">{recipe.portion[recipe.servings > 1 ? 1 : 0]}</span>
			<div role="group" aria-labelledby="portions">
				<button aria-label={t('Less')} disabled={!fewer} onclick={() => rescale(fewer)}>−</button>
				<output>{showPortions(recipe.servings)}</output>
				<button aria-label={t('More')} onclick={() => rescale(morePortions(recipe.servings))}>+</button>
			</div>
		</div>
	{/snippet}

	{#snippet end()}
		<footer>
			{#if /^https?:/.test(recipe.source)}
				<a class="link" href={recipe.source} rel="noreferrer" target="_blank">
					{recipe.author ? t('After {author}', { author: recipe.author }) : t('Source')}
				</a>
			{:else if recipe.source || recipe.author}
				<span class="quiet">
					{[recipe.author && t('After {author}', { author: recipe.author }), recipe.source]
						.filter(Boolean)
						.join(', ')}
				</span>
			{/if}
			{#if foods.length + steps.length}
				<button class="small" onclick={() => update({ foods: [], steps: [] })}>{t('Clear ticks')}</button>
			{/if}
		</footer>
		{#if data.versions[entry.name]}
			<a class="link" href={offline ? undefined : `${address}/versions`}>{t('Earlier versions')}</a>
		{/if}
	{/snippet}
</Recipe>

{#if asking}
	<div class="dock float sure">
		<button class="main" disabled={offline} onclick={removeAll} {@attach (button) => button.focus()}>
			{t('Really delete')}
		</button>
	</div>
{:else}
	<div class="dock float" role="toolbar" aria-label={t('View and tools')}>
		<button aria-pressed={!brief} onclick={() => shorten(false)}>{t('Full text')}</button>
		<button aria-pressed={brief} onclick={() => shorten(true)}>{t('In short')}</button>
		<hr />
		<a href="{address}/edit" aria-label={t('Edit')}><Icon name="edit" /></a>
		<a href={offline ? undefined : `${address}/pictures`} aria-label={t('Pictures')}>
			<Icon name="picture" />
		</a>
		<a href="/settings" aria-label={t('Appearance')}><Icon name="letters" /></a>
	</div>
{/if}

<style>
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
	.bin:enabled {
		color: var(--warn);
	}
	.sure .main {
		background: var(--warn);
		color: var(--bg);
	}
</style>
