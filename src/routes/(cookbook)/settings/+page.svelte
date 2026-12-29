<script lang="ts">
	import { show } from '#lib/amount.ts';
	import Choice from '#lib/Choice.svelte';
	import Icon from '#lib/Icon.svelte';
	import { t } from '#lib/language.ts';
	import Look from '#lib/Look.svelte';
	import { tell } from '#lib/notice.svelte.ts';
	import { mentions, read } from '#lib/recipe.ts';
	import Roll from '#lib/Roll.svelte';
	import {
		ACCENTS,
		HUES,
		OTHERS,
		PALETTES,
		settings,
		type Kind,
		type Settings
	} from '#lib/settings.svelte.ts';
	import Step from '#lib/Step.svelte';
	import Switch from '#lib/Switch.svelte';

	let { data } = $props();

	const [sample] = read(
		t(
			'== Mix the starter ==\n\nStir @sourdough{50%g}(ripe) and @water{285%g}(about 50 °C) in a #bowl{}. Cover and leave for ~{12%h}.'
		)
	).steps;
	const [sourdough, water] = mentions([sample], 'food');
	const [bowl] = mentions([sample], 'tool');
	const examples: Record<Kind, string> = {
		food: water.name,
		amount: show(water.amount!),
		note: `(${sourdough.state})`,
		tool: bowl.name,
		time: '12\u00a0h',
		heat: '50\u00a0°C'
	};

	const hues = Object.keys(HUES);
	const palettes = Object.keys(PALETTES) as Settings['palette'][];
	const accents = Object.keys(ACCENTS) as Settings['accent'][];

	let kind = $state<Kind>('food');
	/** What stands out in the sample. An amount that looks like its food is part of that. */
	const about = $derived(kind === 'amount' && settings.current.joined ? 'food' : kind);
	/** A tap on a word in the sample leads to what can be changed about it. Beside the words, it ticks the step. */
	function point(event: MouseEvent) {
		const word = (event.target as Element).closest<HTMLElement>('[data-kind]');
		if (!word) return;
		event.preventDefault();
		kind = word.dataset.kind as Kind;
	}

	/** What the sample shows: the short version, or a finished step. It switches to where a change can be seen. */
	let brief = $state(false);
	let done = $state(false);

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

		<div class="sample">
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (the choice below does the same) -->
			<div role="group" aria-label={t('Preview')} data-about={about} onclick={point}>
				<Step step={sample} {brief} bind:done />
			</div>
			<p class="quiet">
				{t('Tap a word')}
				<button class="small" onclick={() => (brief = !brief)}>
					{brief ? t('Full text') : t('In short')}
				</button>
			</p>
		</div>

		<Look
			bind:kind
			{examples}
			food={{ ...water, state: '' }}
			onchange={(inBrief) => {
				brief = inBrief;
				done = false;
			}}
		/>

		<fieldset>
			<legend class="quiet">{t('Colour palette')}</legend>
			<div class="pile">
				{#each palettes as palette}
					<label>
						<input
							type="radio"
							name="palette"
							checked={palette === settings.current.palette}
							onchange={() => settings.change({ palette })}
						/>
						<span>{t(PALETTES[palette])}</span>
						<span class="hues" data-palette={palette} aria-hidden="true">
							{#each hues as hue}
								<b style:color="var(--{hue})" style:background="var(--{hue}-box)">a</b>
							{/each}
						</span>
						<span class="chosen"><Icon name="tick" /></span>
					</label>
				{/each}
			</div>
		</fieldset>

		<fieldset>
			<legend class="quiet">{t('Accent colour')}: {t(ACCENTS[settings.current.accent])}</legend>
			<div class="accents">
				{#each accents as accent}
					<input
						type="radio"
						name="accent"
						data-accent={accent}
						aria-label={t(ACCENTS[accent])}
						checked={accent === settings.current.accent}
						onchange={() => settings.change({ accent })}
					/>
				{/each}
			</div>
		</fieldset>

		<div class="pile strike">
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

		<p class="quiet">{t('Applies to all recipes on this device. The recipes themselves do not change.')}</p>
		{#if settings.changed}
			<button class="small" onclick={settings.reset}>{t('Back to standard')}</button>
		{/if}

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
		gap: 24px;
		justify-items: stretch;
	}
	h1 {
		margin: 10px 0 -8px;
	}
	/* Stays in sight, so that one sees what a choice does */
	.sample {
		position: sticky;
		top: 60px;
		z-index: 1;
		padding: 4px 16px 14px;
		border-radius: 22px;
		background: var(--field);
		box-shadow: 0 0 0 8px var(--bg);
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
	.sample :global(.mark) {
		cursor: pointer;
	}
	[data-about='food'] :global([data-kind='food']),
	[data-about='amount'] :global([data-kind='amount']),
	[data-about='note'] :global([data-kind='note']),
	[data-about='tool'] :global([data-kind='tool']),
	[data-about='time'] :global([data-kind='time']),
	[data-about='heat'] :global([data-kind='heat']) {
		border-radius: 7px;
		outline: 1.5px dashed color-mix(in srgb, var(--accent) 60%, transparent);
		outline-offset: 1px;
	}
	fieldset {
		margin: 0;
		padding: 0;
		border: 0;
	}
	legend {
		margin-bottom: 8px;
		padding: 0;
	}
	label {
		position: relative;
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 50px;
		cursor: pointer;
	}
	label:has(:focus-visible) {
		outline: 2px solid var(--accent);
		border-radius: 12px;
	}
	label input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}
	label input + span {
		flex: 1;
	}
	.hues {
		display: flex;
		gap: 3px;
	}
	b {
		display: grid;
		place-content: center;
		width: 23px;
		height: 23px;
		border-radius: 7px;
		font-size: 14px;
		font-weight: 600;
		line-height: 1;
	}
	/* On small phones, the name of the palette needs the room */
	@media (max-width: 379px) {
		b {
			width: 16px;
			height: 22px;
			border-radius: 5px;
			font-size: 12px;
		}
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
	.chosen {
		color: var(--accent);
	}
	label:not(:has(:checked)) .chosen {
		visibility: hidden;
	}
	.strike {
		padding: 9px 16px;
	}
	main > button {
		justify-self: start;
	}
	footer {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding-top: 14px;
		border-top: 1px solid var(--line);
	}
</style>
