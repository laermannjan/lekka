<script lang="ts">
	import { goto } from '$app/navigation';
	import { showPortions } from '#lib/amount.ts';
	import { versionAddress } from '#lib/api.ts';
	import { restore } from '#lib/change.ts';
	import { compareTo } from '#lib/compare.ts';
	import { showDay, showMoment } from '#lib/date.ts';
	import Icon from '#lib/Icon.svelte';
	import { t } from '#lib/language.ts';
	import { tell, tellFailed } from '#lib/notice.svelte.ts';
	import { picturesOf } from '#lib/pictures.ts';
	import { read } from '#lib/recipe.ts';
	import Recipe from '#lib/Recipe.svelte';

	/** A recipe as it was, only to look at and to bring back */
	let { data } = $props();

	const version = $derived(data.version);
	/** As it is now, unless it was deleted */
	const entry = $derived(data.entries.find(({ name }) => name === version.name));
	const recipe = $derived(read(version.text));
	const pictures = $derived(
		picturesOf(
			version.name,
			version.pictures,
			(file) => `${versionAddress(version.name, version.id)}/${encodeURIComponent(file)}`
		)
	);
	const address = $derived(`/recipe/${encodeURIComponent(version.name)}`);
	let busy = $state(false);

	async function bringBack() {
		busy = true;
		const { name, id } = version;
		const replaced = entry;
		try {
			const { versions, version } = await restore(name, id, replaced?.version ?? null);
			await goto(address, { replaceState: true });
			tell(t('Restored'), replaced && (() => restore(name, versions[name], version!)));
		} catch (error) {
			tellFailed(error);
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head><title>{recipe.title || version.name}</title></svelte:head>

<fieldset disabled>
	<Recipe title={recipe.title || version.name} picture={pictures[0] ?? ''} {pictures} {recipe}>
		{#snippet top()}
			<a
				class="round float"
				href={entry ? `${address}/versions` : '/deleted'}
				data-sveltekit-replacestate
				aria-label={t('Back')}
			>
				<Icon name="back" />
			</a>
		{/snippet}

		{#snippet about()}
			<p class="stamp">
				{#if entry}
					{showMoment(version.time)}. {t('Different from now: {changes}.', {
						changes: compareTo(entry, version)
					})}
				{:else}
					{t('deleted {day}', { day: showDay(version.time) })}
				{/if}
			</p>
		{/snippet}

		{#snippet portions()}
			<p class="portions">
				<strong>{showPortions(recipe.servings)}</strong>
				{recipe.portion[recipe.servings > 1 ? 1 : 0]}
			</p>
		{/snippet}
	</Recipe>
</fieldset>

<div class="dock float">
	<button class="main" disabled={busy || !!data.copied} onclick={bringBack}>{t('Restore')}</button>
</div>

<style>
	fieldset {
		display: contents;
	}
	.stamp {
		margin: 8px 0 6px;
		padding: 12px 16px;
		border-radius: 16px;
		background: var(--field);
		color: var(--dim);
		font-size: 15px;
		line-height: 1.45;
	}
	.stamp::first-letter {
		text-transform: uppercase;
	}
	.portions {
		margin-top: 10px;
		color: var(--soft);
	}
	strong {
		color: var(--ink);
		font-weight: 600;
	}
</style>
