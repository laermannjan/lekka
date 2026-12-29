<script lang="ts">
	import Choice from '#lib/Choice.svelte';
	import Icon from '#lib/Icon.svelte';
	import { t } from '#lib/language.ts';
	import Look from '#lib/Look.svelte';
	import type { Kind } from '#lib/marks.ts';
	import { tell } from '#lib/notice.svelte.ts';
	import { mentions, read } from '#lib/recipe.ts';
	import Roll from '#lib/Roll.svelte';
	import { ACCENTS, OTHERS, settings, type Settings } from '#lib/settings.svelte.ts';
	import Step from '#lib/Step.svelte';
	import Switch from '#lib/Switch.svelte';
	import Themes from '#lib/Themes.svelte';

	let { data } = $props();

	const [sample] = read(
		t(
			'== Mix the starter ==\n\nStir @sourdough{50%g}(ripe) and @water{285%g}(about 50 °C) in a #bowl{}. Cover and leave for ~{12%h}.'
		)
	).steps;
	const [measured, noted] = mentions(read(t('Stir @salt{50%g} and @salt{}(fine).')).steps, 'food');
	const examples: Record<Kind, string> = {
		food: t('Salt'),
		tool: t('Pot'),
		time: '12\u00a0h',
		heat: '50\u00a0°C'
	};
	const accents = Object.keys(ACCENTS) as Settings['accent'][];
	const plain = $derived(settings.current.background === 'plain');

	let who = $state<Kind | 'all'>('all');
	/** A tap on a word in the sample leads to what can be changed about it. Beside the words, it ticks the step. */
	function point(event: MouseEvent) {
		const word = (event.target as Element).closest<HTMLElement>('[data-kind]');
		if (!word) return;
		event.preventDefault();
		who = word.dataset.kind as Kind;
	}

	/** What the sample shows: the short version, or a finished step. It switches to where a change can be seen. */
	let brief = $state(false);
	let done = $state(false);
	function reveal() {
		brief = false;
		done = false;
	}

	async function leave() {
		const answer = await fetch('/sign-out', { method: 'POST' }).catch(() => undefined);
		if (!answer?.ok) return tell(t('Not signed out. Is there a connection?'));
		// The app itself may stay, the recipes may not
		await globalThis.caches?.delete('copies');
		location.href = '/sign-out';
	}
</script>

<svelte:head><title>{t('Settings')}</title></svelte:head>

<Roll>
	<nav class="bar">
		<button class="round float" onclick={() => history.back()} aria-label={t('Back')}>
			<Icon name="back" />
		</button>
	</nav>

	<main class="wrap">
		<h1>{t('Settings')}</h1>

		<Themes onchoose={reveal} />

		<div class="sample">
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (the choice below does the same) -->
			<div role="group" aria-label={t('Preview')} data-about={who} onclick={point}>
				<Step step={sample} {brief} bind:done />
			</div>
			<p class="quiet">
				{#if settings.changed}<button class="small" onclick={settings.undo}>{t('Undo')}</button>
				{:else}{t('Tap a word')}{/if}
				<button class="small" onclick={() => (brief = !brief)}>
					{brief ? t('Full text') : t('In short')}
				</button>
			</p>
		</div>

		<Look bind:who {examples} {measured} {noted} onchange={reveal} />

		<div class="pile">
			<Switch
				on={settings.current.list}
				onturn={(list) => {
					reveal();
					settings.change({ list });
				}}
			>
				{t('Amounts in a list of their own')}
			</Switch>
			<Switch
				on={settings.current.strike}
				onturn={(strike) => {
					done = true;
					settings.change({ strike });
				}}
			>
				{t('Strike through finished steps')}
			</Switch>
		</div>

		{#each OTHERS as { name, title, values }}
			<Choice
				title={t(title)}
				values={Object.keys(values)}
				chosen={settings.current[name]}
				onchoose={(value) => settings.change({ [name]: value })}
			>
				{#snippet label(value)}{t(values[value])}{/snippet}
			</Choice>
		{/each}

		<fieldset>
			<legend class="quiet">
				{t('Accent colour')}: {t(plain ? ACCENTS[settings.current.accent] : 'Tokyo Night')}
			</legend>
			<div class="accents">
				{#each accents as accent}
					<!-- Tokyo Night has its own, until somebody wants another one -->
					<input
						type="radio"
						name="accent"
						data-accent={accent}
						aria-label={t(ACCENTS[accent])}
						checked={plain && accent === settings.current.accent}
						onchange={() => settings.change({ accent, background: 'plain' })}
					/>
				{/each}
			</div>
		</fieldset>

		<p class="quiet">{t('Applies to all recipes on this device. The recipes themselves do not change.')}</p>

		{#if data.person}
			<footer class="quiet">
				{t('Signed in as {person}', { person: data.person })}
				<button class="small" onclick={leave}>{t('Sign out')}</button>
			</footer>
		{/if}
	</main>
</Roll>

<style>
	.bar {
		background: var(--bg);
	}
	main {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 24px;
	}
	h1 {
		margin: 10px 0 -8px;
	}
	/* Stays in sight, so that one sees what a choice does */
	.sample {
		--behind: var(--field);
		position: sticky;
		top: 60px;
		z-index: 1;
		padding: 4px 16px 14px;
		border-radius: 22px;
		background: var(--field);
		box-shadow: 0 0 0 8px var(--bg);
	}
	/* A choice may need one line more, and nothing below it shall move */
	.sample :global(.text) {
		min-height: 4lh;
	}
	.sample p {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.sample button {
		background: var(--group);
		color: var(--ink);
	}
	.sample :global([data-kind]) {
		cursor: pointer;
	}
	[data-about='food'] :global([data-kind='food']),
	[data-about='tool'] :global([data-kind='tool']),
	[data-about='time'] :global([data-kind='time']),
	[data-about='heat'] :global([data-kind='heat']) {
		border-radius: 7px;
		outline: 1.5px dashed color-mix(in srgb, var(--accent) 60%, transparent);
		outline-offset: 1px;
		box-decoration-break: clone;
		-webkit-box-decoration-break: clone;
	}
	.accents {
		display: flex;
		justify-content: space-between;
		max-width: 420px;
	}
	.accents input {
		width: min(30px, 8vw);
		aspect-ratio: 1;
		margin: 0;
		border-radius: 50%;
		background: var(--tint);
		appearance: none;
		cursor: pointer;
	}
	.accents input:checked {
		outline: 2px solid var(--ink);
		outline-offset: 3px;
	}
	.pile > :global(label) {
		min-height: 52px;
		padding: 8px 0;
	}
	footer {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding-top: 14px;
		border-top: 1px solid var(--line);
	}
</style>
