<script lang="ts">
	import { show } from '#lib/amount.ts';
	import Choice from '#lib/Choice.svelte';
	import { t } from '#lib/language.ts';
	import Look from '#lib/Look.svelte';
	import { tell } from '#lib/notice.svelte.ts';
	import { mentions, read } from '#lib/recipe.ts';
	import { KINDS, OTHERS, settings, type Kind } from '#lib/settings.svelte.ts';
	import Step from '#lib/Step.svelte';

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
	/** Whether the sample shows the short version. It switches to where the last change can be seen. */
	let brief = $state(false);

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

	<div class="sample">
		<div inert><Step step={sample} {brief} /></div>
		<button class="link" onclick={() => (brief = !brief)}>{brief ? t('Full text') : t('In short')}</button>
	</div>

	{#each kinds as kind}
		<Look
			{kind}
			example={examples[kind]}
			food={{ ...water, state: '' }}
			onchange={(inBrief) => (brief = inBrief)}
		/>
	{/each}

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
		<button class="link" onclick={settings.reset}>{t('Back to standard')}</button>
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
	/* Stays in sight, so that one sees what a choice does */
	.sample {
		position: sticky;
		top: 8px;
		z-index: 1;
		margin: 18px 0 14px;
		padding: 0 16px;
		border-radius: 14px;
		background: var(--bg);
		box-shadow:
			inset 0 0 0 1px var(--line),
			0 0 0 8px var(--bg);
	}
	.sample button {
		display: block;
		margin: -14px 0 0 auto;
	}
	main > :global(fieldset) {
		margin-top: 22px;
	}
	main > :global(fieldset > legend) {
		font-weight: 600;
	}
	.quiet {
		margin-top: 22px;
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
