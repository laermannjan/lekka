<script lang="ts">
	import type { Snippet } from 'svelte';
	import { explain } from './check.ts';
	import type { Entry } from './entry.ts';
	import Foods from './Foods.svelte';
	import { t } from './language.ts';
	import Mark from './Mark.svelte';
	import type { Food, Recipe } from './recipe.ts';
	import Roll from './Roll.svelte';
	import { settings } from './settings.svelte.ts';
	import Step from './Step.svelte';
	import Words from './Words.svelte';

	/** A whole recipe on one page. What else one can do with it comes from outside. */
	interface Props extends Pick<Entry, 'title' | 'picture' | 'pictures'> {
		recipe: Recipe;
		brief?: boolean;
		/** The keys of the foods and steps that are ticked off */
		foods?: string[];
		steps?: string[];
		onscale?: (food: Food, amount: number) => void;
		/** The list of the steps */
		list?: HTMLElement;
		/** The round buttons at the top */
		top: Snippet;
		/** Below the title */
		about?: Snippet;
		/** Beside the heading of the ingredients. They have their place, so nothing below moves when they come. */
		buttons?: Snippet;
		portions: Snippet;
		end?: Snippet;
	}
	let {
		title,
		picture,
		pictures,
		recipe,
		brief = false,
		foods = $bindable([]),
		steps = $bindable([]),
		onscale = () => {},
		list = $bindable(),
		top,
		about,
		buttons,
		portions,
		end
	}: Props = $props();

	function tick(key: string, done: boolean) {
		steps = done ? [...steps, key] : steps.filter((other) => other !== key);
	}
</script>

<Roll>
	<nav class={['bar', { over: picture }]}>{@render top()}</nav>

	<div class="page">
		<aside>
			{#if picture}<img src={picture} alt="" />{/if}
			<div class="wrap">
				<h1>{title}</h1>
				{@render about?.()}
				{#each recipe.intro as note}<p class="quiet"><Words text={note} /></p>{/each}

				{#if recipe.broken}
					<p class="broken">{explain(recipe.broken)}</p>
				{:else}
					<header>
						<h2>{t('Ingredients')}</h2>
						{@render buttons?.()}
					</header>
					{@render portions()}
				{/if}

				<Foods foods={recipe.foods} steps={recipe.steps} bind:done={foods} {onscale} />

				{#if recipe.tools.length}
					<p class="tools quiet">
						{t('Also needed')}
						{#each recipe.tools as tool}<Mark kind="tool" style={settings.current.tool}>{tool}</Mark>{/each}
					</p>
				{/if}
			</div>
		</aside>

		<main class="wrap">
			{#if !recipe.broken}<h2>{t('Preparation')}</h2>{/if}
			<ol bind:this={list}>
				{#each recipe.steps as step (step.key)}
					<li>
						<Step
							{step}
							{brief}
							picture={pictures[step.number]}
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
			{@render end?.()}
		</main>
	</div>
</Roll>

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
	header :global(button) {
		padding: 0 12px;
	}
	.broken {
		margin-top: 20px;
		overflow-wrap: anywhere;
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
		header :global(button) {
			padding: 0 8px;
			font-size: 14px;
		}
	}
	@media (max-width: 339px) {
		header :global(button) {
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
