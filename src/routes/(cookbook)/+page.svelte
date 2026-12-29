<script module lang="ts">
	/** Whoever comes back from a recipe still finds what they were searching for. */
	let query = $state('');
</script>

<script lang="ts">
	import { goto } from '$app/navigation';
	import { draftOf, opened, progressOf, type Draft } from '#lib/device.svelte.ts';
	import type { Entry } from '#lib/entry.ts';
	import Icon from '#lib/Icon.svelte';
	import { t } from '#lib/language.ts';
	import { tell } from '#lib/notice.svelte.ts';
	import Roll from '#lib/Roll.svelte';
	import { search } from '#lib/search.ts';

	let { data } = $props();

	/** Recently opened first, then by name */
	const sorted = $derived(
		data.entries.toSorted(
			(a, b) =>
				(opened.current[b.name] ?? 0) - (opened.current[a.name] ?? 0) || a.title.localeCompare(b.title)
		)
	);
	const hits = $derived(search(sorted, query));
	/** Whether a recipe was deleted that can still be brought back */
	const deleted = $derived(
		Object.keys(data.versions).some((name) => !data.entries.some((entry) => entry.name === name))
	);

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
		begin({ text: `${text}\n`, base: null });
		goto('/new');
	}

	/** Starts a new recipe, even if there is one that could not be saved or was interrupted. */
	function begin(recipe: Draft | null) {
		const draft = draftOf(null);
		const before = draft.current;
		draft.current = recipe;
		query = '';
		if (!before) return;
		tell(t('The unfinished recipe was replaced'), () => {
			draft.current = before;
			return goto('/new');
		});
	}

	const stay = (event: PointerEvent) => event.preventDefault();

	/** An iPhone would move the whole page to show the field, but that is about to be at the top anyway. */
	function focus(event: TouchEvent & { currentTarget: HTMLInputElement }) {
		if (document.activeElement === event.currentTarget) return;
		event.preventDefault();
		event.currentTarget.focus({ preventScroll: true });
	}
</script>

<svelte:head><title>Lekka</title></svelte:head>

<Roll>
	<main>
		<header>
			<h1>{t('Recipes')}</h1>
			<a class="round" href="/settings" aria-label={t('Settings')}><Icon name="settings" /></a>
		</header>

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
					<a href="/new?title={encodeURIComponent(query.trim())}" onclick={() => begin(null)}>
						<span class="tile"><Icon name="plus" /></span>
						<strong>{t('New recipe “{title}”', { title: query.trim() })}</strong>
					</a>
				</li>
			{/if}
		</ul>
		{#if !data.entries.length}<p class="quiet">{t('No recipes yet.')}</p>{/if}
		{#if data.unreadable.length}
			<p class="quiet">{t('These files cannot be read: {files}', { files: data.unreadable.join(', ') })}</p>
		{/if}
		{#if deleted && !query}
			<p class="quiet">
				<a class="link" href={data.copied ? undefined : '/deleted'}>{t('Deleted recipes')}</a>
			</p>
		{/if}
	</main>
</Roll>

<!-- Pressing a button must not close the keyboard, because then the bar would move away from under the finger -->
<div class="dock float" role="search">
	<label>
		<Icon name="search" />
		<input
			type="search"
			bind:value={query}
			onpaste={paste}
			ontouchend={focus}
			placeholder={t('Search or paste')}
			aria-label={t('Search or paste a recipe')}
			autocomplete="off"
			enterkeyhint="search"
		/>
		{#if query}
			<button onpointerdown={stay} onclick={() => (query = '')} aria-label={t('Clear the search')}>
				<Icon name="close" />
			</button>
		{/if}
	</label>
	<a class="main" href="/new" onpointerdown={stay} aria-label={t('New recipe')}><Icon name="plus" /></a>
</div>

<style>
	main {
		max-width: 680px;
		margin: auto;
		padding: 8px 20px 0;
	}
	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin: 4px 0 6px;
	}
	h1 {
		margin: 0;
	}
	header a {
		margin-right: -4px;
		background: var(--field);
	}
	/* The line starts beside the picture */
	li:not(:last-child) {
		background: linear-gradient(var(--line), var(--line)) 78px 100% / calc(100% - 78px) 1px no-repeat;
	}
	li a {
		display: grid;
		grid-template-columns: 64px minmax(0, 1fr);
		gap: 14px;
		align-items: center;
		padding: 10px 0;
	}
	img,
	.tile {
		width: 64px;
		height: 64px;
		border-radius: 14px;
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
	:global(:root:not([data-accent='neutral'])) .tile {
		background: color-mix(in srgb, var(--accent) 13%, var(--card));
		color: var(--accent);
	}
	strong {
		display: block;
		font-weight: 600;
		line-height: 1.3;
	}
	small {
		display: block;
		color: var(--soft);
		font-size: 15px;
	}
	small::first-letter {
		text-transform: uppercase;
	}
	.quiet {
		margin-top: 20px;
	}

	.dock {
		width: min(100% - 32px, 520px);
	}
	/* Where the screen has a keyboard, the field is at the top while somebody types. Nothing can cover it there. */
	@media (pointer: coarse) {
		.dock:has(input:focus) {
			top: 8px;
			bottom: auto;
		}
	}
	.dock label {
		flex: 1;
		display: flex;
		align-items: center;
		gap: 10px;
		padding-left: 14px;
		color: var(--soft);
	}
	input {
		flex: 1;
		width: 100%;
		height: 44px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--ink);
		appearance: none;
		outline: 0;
	}
	/* There is a button of our own, because not every browser has one */
	input::-webkit-search-cancel-button {
		display: none;
	}
	label button {
		flex: none;
		display: grid;
		place-content: center;
		width: 40px;
		height: 44px;
	}
	input::placeholder {
		color: var(--soft);
	}
</style>
