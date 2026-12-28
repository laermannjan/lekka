<script lang="ts">
	import type { Version } from './api.ts';
	import { showDays } from './date.ts';
	import Icon from './Icon.svelte';
	import { t } from './language.ts';
	import Roll from './Roll.svelte';

	/** Earlier versions to choose from: those of one recipe, or the last ones of deleted recipes */
	interface Props {
		title: string;
		/** Where one came from */
		back: string;
		/** How long they are kept */
		days: number;
		rows: { version: Version; title: string; text: string }[];
	}
	let { title, back, days, rows }: Props = $props();

	const capital = (text: string) => text.slice(0, 1).toUpperCase() + text.slice(1);
</script>

<svelte:head><title>{title}</title></svelte:head>

<Roll>
	<nav class="bar">
		<a class="round float" href={back} data-sveltekit-replacestate aria-label={t('Back')}>
			<Icon name="back" />
		</a>
	</nav>

	<main class="wrap">
		<h1>{title}</h1>
		{#if rows.length}
			<ul class="pile">
				{#each rows as { version: { name, id }, title, text } (id)}
					<li>
						<a href="/recipe/{encodeURIComponent(name)}/versions/{id}">
							<strong>{capital(title)}</strong>
							<small>{capital(text)}</small>
						</a>
					</li>
				{/each}
			</ul>
			<p class="quiet">{t('Lekka keeps everything for {days}.', { days: showDays(days) })}</p>
		{:else}
			<p class="quiet">{t('There is nothing here.')}</p>
		{/if}
	</main>
</Roll>

<style>
	a:not(.round) {
		display: block;
		padding: 12px 0;
		line-height: 1.35;
	}
	strong {
		display: block;
		font-weight: 600;
	}
	small {
		display: -webkit-box;
		overflow: hidden;
		color: var(--soft);
		font-size: 15px;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
	}
	ul + p {
		margin: 14px 16px;
	}
</style>
