<script lang="ts">
	import { t } from '#lib/language.ts';
	import { tell } from '#lib/notice.svelte.ts';
	import { read } from '#lib/recipe.ts';
	import { OPTIONS, settings, STANDARD, type Settings } from '#lib/settings.svelte.ts';
	import Step from '#lib/Step.svelte';

	let { data } = $props();

	const [sample] = read(
		t(
			'== Mix the starter ==\n\nStir @sourdough{50%g} and @water{285%g}(about 50 °C) in a #bowl{}. Cover and leave for ~{12%h}.'
		)
	).steps;

	const names = Object.keys(OPTIONS) as (keyof Settings)[];
	const changed = $derived(names.some((name) => settings.current[name] !== STANDARD[name]));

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

<nav class="bar"><button onclick={() => history.back()}>‹ {t('Back')}</button></nav>

<main class="wrap">
	<h1>{t('Settings')}</h1>

	<div class="sample" inert><Step step={sample} /></div>

	{#each names as name}
		<fieldset>
			<legend>{t(OPTIONS[name].title)}</legend>
			<div>
				{#each Object.entries(OPTIONS[name].values) as [value, label]}
					<label>
						<input
							type="radio"
							{name}
							{value}
							checked={settings.current[name] === value}
							onchange={() => (settings.current = { ...settings.current, [name]: value })}
						/>
						{t(label)}
					</label>
				{/each}
			</div>
		</fieldset>
	{/each}

	<p class="quiet">{t('Applies to all recipes on this device. The recipes themselves do not change.')}</p>
	{#if changed}
		<button class="link" onclick={() => (settings.current = STANDARD)}>{t('Back to standard')}</button>
	{/if}

	{#if data.person}
		<footer class="quiet">
			{t('Signed in as {person}', { person: data.person })}
			<button class="link" onclick={leave}>{t('Sign out')}</button>
		</footer>
	{/if}
</main>

<style>
	main {
		padding-bottom: 70px;
	}
	.sample {
		margin: 18px 0 26px;
		padding: 0 16px;
		border-radius: 14px;
		box-shadow: inset 0 0 0 1px var(--line);
	}
	fieldset {
		margin: 0 0 22px;
		padding: 0;
		border: 0;
	}
	legend {
		margin-bottom: 8px;
		padding: 0;
		font-weight: 600;
	}
	fieldset div {
		display: flex;
		gap: 3px;
		padding: 3px;
		border-radius: 12px;
		background: var(--field);
	}
	label {
		position: relative;
		flex: 1 1 0;
		display: grid;
		place-content: center;
		min-height: 42px;
		border-radius: 9px;
		font-size: 16px;
		cursor: pointer;
	}
	label:has(:checked) {
		background: var(--raised);
		box-shadow: 0 1px 3px rgb(0 0 0 / 0.16);
		font-weight: 600;
	}
	label:has(:focus-visible) {
		outline: 2px solid var(--tool);
	}
	input {
		position: absolute;
		opacity: 0;
	}
	footer {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-top: 24px;
		padding-top: 10px;
		border-top: 1px solid var(--line);
	}
</style>
