<script lang="ts">
	import { goto } from '$app/navigation';
	import { draftOf, opened, progressOf } from '#lib/device.svelte.ts';
	import type { Entry } from '#lib/entry.ts';
	import { t } from '#lib/language.ts';
	import { tell } from '#lib/notice.svelte.ts';
	import { search } from '#lib/search.ts';

	let { data } = $props();

	let query = $state('');

	/** Recently opened first, then by name */
	const sorted = $derived(
		data.entries.toSorted(
			(a, b) =>
				(opened.current[b.name] ?? 0) - (opened.current[a.name] ?? 0) || a.title.localeCompare(b.title)
		)
	);
	const hits = $derived(search(sorted, query));

	function hint({ name, recipe }: Entry, food?: string): string {
		if (food) return t('with {food}', { food });
		const ticked = progressOf(name).current.steps;
		const done = recipe.steps.filter(({ key }) => ticked.includes(key)).length;
		if (done) return t('{done} of {all} steps done', { done, all: recipe.steps.length });
		return recipe.tags.join(', ');
	}

	/** A whole recipe in the clipboard goes straight to the editor. */
	function paste(event: ClipboardEvent) {
		const text = event.clipboardData?.getData('text/plain').trim() ?? '';
		if (!text.includes('\n')) return;
		event.preventDefault();
		const draft = draftOf(null);
		const before = draft.current;
		draft.current = { text: `${text}\n`, base: null };
		goto('/new');
		if (!before) return;
		tell(t('The unfinished recipe was replaced'), async () => {
			draft.current = before;
			// By way of the list, because an editor that is already open keeps its text
			await goto('/', { replaceState: true });
			await goto('/new');
		});
	}
</script>

<svelte:head><title>Lekka</title></svelte:head>

<main class="wrap">
	<header>
		<h1>{t('Recipes')}</h1>
		<a href="/settings" aria-label={t('Settings')}>
			<svg
				viewBox="0 0 24 24"
				width="24"
				height="24"
				fill="none"
				stroke="currentColor"
				stroke-width="1.8"
				stroke-linecap="round"
			>
				<path d="M3 7h9M18 7h3M3 17h3M12 17h9" />
				<circle cx="15" cy="7" r="2.6" />
				<circle cx="9" cy="17" r="2.6" />
			</svg>
		</a>
	</header>

	<div class="find">
		<input
			type="search"
			bind:value={query}
			onpaste={paste}
			placeholder={t('Search or paste a recipe')}
			aria-label={t('Search or paste a recipe')}
			autocomplete="off"
			enterkeyhint="search"
		/>
		<a href="/new" aria-label={t('New recipe')}>+</a>
	</div>

	<ul>
		{#each hits as { item, food } (item.name)}
			<li>
				<a href="/recipe/{encodeURIComponent(item.name)}">
					{#if item.picture}
						<img src={item.picture} alt="" loading="lazy" />
					{:else}
						<span class="tile">{item.title[0]}</span>
					{/if}
					<span>
						<strong>{item.title}</strong>
						<small>{hint(item, food)}</small>
					</span>
				</a>
			</li>
		{/each}
		{#if query.trim()}
			<li>
				<a href="/new?title={encodeURIComponent(query.trim())}">
					<span class="tile">+</span>
					<strong>{t('New recipe “{title}”', { title: query.trim() })}</strong>
				</a>
			</li>
		{/if}
	</ul>
	{#if !data.entries.length}<p class="quiet">{t('No recipes yet.')}</p>{/if}
	{#if data.unreadable.length}
		<p class="quiet">{t('These files cannot be read: {files}', { files: data.unreadable.join(', ') })}</p>
	{/if}
</main>

<style>
	main {
		padding-bottom: 80px;
	}
	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding-top: 12px;
	}
	h1 {
		margin: 8px 0;
	}
	header a {
		display: grid;
		place-content: center;
		width: 44px;
		height: 44px;
		margin-right: -10px;
	}
	.find {
		position: sticky;
		top: 0;
		z-index: 1;
		display: flex;
		gap: 10px;
		padding: 8px 0;
		background: var(--bg);
	}
	.find input {
		flex: 1;
		height: 46px;
		padding: 0 14px;
		border: 0;
		border-radius: 11px;
		background: var(--field);
		appearance: none;
	}
	.find input::placeholder {
		color: var(--soft);
	}
	.find a {
		flex: none;
		display: grid;
		place-content: center;
		width: 46px;
		height: 46px;
		border-radius: 11px;
		background: var(--ink);
		color: var(--bg);
		font-size: 27px;
		line-height: 1;
	}
	li a {
		display: grid;
		grid-template-columns: 64px minmax(0, 1fr);
		gap: 14px;
		align-items: center;
		padding: 10px 0;
		border-bottom: 1px solid var(--line);
	}
	img,
	.tile {
		width: 64px;
		height: 64px;
		border-radius: 10px;
		background: var(--field);
		object-fit: cover;
	}
	.tile {
		display: grid;
		place-content: center;
		color: var(--soft);
		font-size: 24px;
		font-weight: 600;
	}
	strong {
		display: block;
		font-size: 18px;
		font-weight: 600;
		line-height: 1.3;
	}
	small {
		color: var(--soft);
		font-size: 15px;
	}
	.quiet {
		margin-top: 20px;
		overflow-wrap: break-word;
	}
</style>
