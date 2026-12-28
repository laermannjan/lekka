<script lang="ts">
	import { reload } from '#lib/change.ts';
	import { t } from '#lib/language.ts';

	let { data, children } = $props();

	const day = new Intl.DateTimeFormat(navigator.language, { dateStyle: 'medium', timeStyle: 'short' });

	/** An app on the home screen stays open for days, so it asks for news when somebody looks at it. */
	function refresh() {
		if (document.visibilityState === 'visible') reload();
	}

	// One slow answer is enough for the hint below, and nobody else says when the next one would be fast
	$effect(() => {
		if (!data.copied) return;
		const timer = setInterval(refresh, 10_000);
		return () => clearInterval(timer);
	});
</script>

<svelte:window ononline={refresh} onoffline={refresh} />
<svelte:document onvisibilitychange={refresh} />

{#if data.copied}
	<p class="copied">
		{t('No connection. Recipes as of {when}.', { when: day.format(new Date(data.copied)) })}
	</p>
{/if}

{@render children()}

<style>
	.copied {
		padding: 8px 20px;
		background: var(--field);
		color: var(--soft);
		font-size: 15px;
		text-align: center;
	}
</style>
