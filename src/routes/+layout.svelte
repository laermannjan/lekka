<script lang="ts">
	import '../app.css';
	import { reload } from '#lib/change.ts';
	import { language, t } from '#lib/language.ts';
	import Notice from '#lib/Notice.svelte';
	import { settings } from '#lib/settings.svelte.ts';

	let { data, children } = $props();

	document.documentElement.lang = language;
	$effect(() => {
		const { look, size, marks } = settings.current;
		Object.assign(document.documentElement.dataset, { look, size, marks });
	});

	const day = new Intl.DateTimeFormat(navigator.language, { dateStyle: 'medium', timeStyle: 'short' });

	/** An app on the home screen stays open for days, so it asks for news when somebody looks at it. */
	function refresh() {
		if (document.visibilityState === 'visible') reload();
	}
</script>

<svelte:window ononline={refresh} />
<svelte:document onvisibilitychange={refresh} />

{#if data.copied}
	<p class="copied">
		{t('No connection. Recipes as of {when}.', { when: day.format(new Date(data.copied)) })}
	</p>
{/if}

{@render children()}

<Notice />

<style>
	.copied {
		padding: 8px 20px;
		background: var(--field);
		color: var(--soft);
		font-size: 15px;
		text-align: center;
	}
</style>
