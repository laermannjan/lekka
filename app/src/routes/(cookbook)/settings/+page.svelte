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
		KINDS,
		OTHERS,
		PALETTES,
		settings,
		type Kind,
		type Settings
	} from '#lib/settings.svelte.ts';
	import Step from '#lib/Step.svelte';
	import Swatches from '#lib/Swatches.svelte';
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

	const kinds = Object.keys(KINDS) as Kind[];
	const palettes = Object.keys(PALETTES) as Settings['palette'][];
	const COLORFUL = ['red', 'yellow', 'green', 'teal', 'blue', 'violet'];

	/** What the sample shows: the short version, or a finished step. It switches to where a change can be seen. */
	let brief = $state(false);
	let done = $state(false);

	async function leave() {
		try {
			await fetch('/sign-out', { method: 'POST' });
		} catch {
			return tell(t('Not signed out. Is there a connection?'));
		}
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
			<div inert><Step step={sample} {brief} {done} /></div>
			<button class="small" onclick={() => (brief = !brief)}>{brief ? t('Full text') : t('In short')}</button>
		</div>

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
						<span class="dots" data-palette={palette}>
							{#each COLORFUL as color}
								<i style:color="var(--{color})" style:background="var(--{color}-box)"></i>
							{/each}
						</span>
						<span class="chosen"><Icon name="tick" /></span>
					</label>
				{/each}
			</div>
		</fieldset>
		<Swatches
			title={t('Accent colour')}
			colors={ACCENTS}
			chosen={settings.current.accent}
			onchoose={(accent) => settings.change({ accent })}
		/>

		<section>
			<h2 class="quiet">{t('One by one')}</h2>
			<div class="pile">
				{#each kinds as kind}
					<Look
						{kind}
						example={examples[kind]}
						food={{ ...water, state: '' }}
						onchange={(inBrief) => {
							brief = inBrief;
							done = false;
						}}
					/>
				{/each}
			</div>
		</section>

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
	.sample button {
		display: block;
		margin-left: auto;
		background: var(--group);
	}
	fieldset {
		margin: 0;
		padding: 0;
		border: 0;
	}
	legend,
	h2 {
		margin-bottom: 8px;
		padding: 0;
		font-size: 15px;
		font-weight: 400;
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
	.dots {
		display: flex;
		gap: 5px;
	}
	i {
		display: grid;
		place-content: center;
		width: 22px;
		height: 22px;
		border-radius: 50%;
	}
	i::after {
		content: '';
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: currentcolor;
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
