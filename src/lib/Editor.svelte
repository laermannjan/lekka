<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { Conflict, fileName, saveRecipe, type Stored } from './api.ts';
	import { change, reload } from './change.ts';
	import { check } from './check.ts';
	import { draftOf } from './device.svelte.ts';
	import type { Entry } from './entry.ts';
	import { t, type Text } from './language.ts';
	import { mark, type Kind } from './mark.ts';
	import { tell } from './notice.svelte.ts';
	import { read } from './recipe.ts';

	interface Props {
		/** The recipe to change, null for a new one */
		name: string | null;
		/** As it is on the server, null if it is not there (any more) */
		recipe: Entry | null;
		/** What a new recipe starts with */
		template?: string;
	}
	let { name, recipe, template = '' }: Props = $props();

	const BUTTONS: [Kind, Text][] = [
		['step', 'Step'],
		['food', 'Ingredient'],
		['tool', 'Tool'],
		['time', 'Time'],
		['note', 'Note']
	];

	// What was typed survives closing the app, until it is saved or given up
	// svelte-ignore state_referenced_locally
	const draft = draftOf(name);
	// svelte-ignore state_referenced_locally
	let { text, base } = $state(draft.current ?? { text: recipe?.text ?? template, base: recipe });

	/** What somebody else saved in the meantime */
	let theirs = $state.raw<Stored | null>(null);
	let saving = $state(false);
	let field: HTMLTextAreaElement;

	const result = $derived(read(text));
	const problems = $derived(check(result));
	/** Whoever has only thought of a title has done nothing wrong yet. */
	const withoutTitle = (text: string) => text.replace(/^title:.*$/m, '');
	const started = $derived(name !== null || withoutTitle(text) !== withoutTitle(template));

	onMount(() => {
		if (recipe) return;
		field.focus();
		const title = text.indexOf('title: ') + 'title: '.length;
		if (!result.title && text.startsWith('---')) field.setSelectionRange(title, title);
	});

	const count = (number: number, one: Text, many: Text) => `${number} ${t(number === 1 ? one : many)}`;

	function keep() {
		draft.current = { text, base };
	}

	function press(kind: Kind) {
		const edit = mark(kind, text, field.selectionStart, field.selectionEnd);
		field.focus();
		field.setRangeText(edit.text, edit.from, edit.to);
		field.setSelectionRange(edit.cursor, edit.cursor);
		text = field.value;
		keep();
	}

	async function save() {
		const file = base?.name ?? fileName(result.title);
		const finished = `${text.trim()}\n`;
		saving = true;
		try {
			if (base) {
				await change({ ...base, pictures: recipe?.pictures ?? {} }, finished, t('Saved'));
			} else {
				await saveRecipe(file, finished, null);
				await reload();
				tell(t('Saved'));
			}
			draft.current = null;
			await goto(`/recipe/${encodeURIComponent(file)}`, { replaceState: true });
		} catch (error) {
			if (!(error instanceof Conflict)) {
				tell(t('Not saved. Is there a connection? The text stays on this device.'));
			} else if (!base) {
				tell(t('“{name}” already exists. Please choose another title.', { name: file }));
			} else if (error.current) {
				theirs = error.current;
			} else {
				base = null;
				tell(t('This recipe was deleted in the meantime. Save again to bring it back.'));
			}
			keep();
		} finally {
			saving = false;
		}
	}

	function cancel() {
		const given = { text, base };
		const page = name === null ? '/new' : `/recipe/${encodeURIComponent(name)}/edit`;
		draft.current = null;
		goto(recipe ? `/recipe/${encodeURIComponent(recipe.name)}` : '/', { replaceState: true });
		if (text === (base?.text ?? template)) return;
		tell(t('Changes dropped'), () => {
			draft.current = given;
			goto(page);
		});
	}

	/** From here on, saving replaces what the other person saved. */
	function settle(choice: 'mine' | 'theirs') {
		if (choice === 'theirs' && theirs) text = theirs.text;
		base = theirs;
		theirs = null;
		keep();
	}
</script>

<nav class="bar">
	<button onclick={cancel}>{t('Cancel')}</button>
	<button onclick={save} disabled={saving || !(base || result.title) || !result.steps.length}>
		<strong>{t('Save')}</strong>
	</button>
</nav>

<main class="wrap">
	{#if theirs}
		<section role="alert">
			<p>{t('Somebody else has changed this recipe in the meantime.')}</p>
			<details>
				<summary>{t('See the other version')}</summary>
				<pre>{theirs.text}</pre>
			</details>
			<button class="act" onclick={() => settle('mine')}>{t('Keep my version')}</button>
			<button class="act" onclick={() => settle('theirs')}>{t('Take the other version')}</button>
		</section>
	{/if}

	<!-- Pressing a button must not take the selection away from the text -->
	<div
		class="buttons"
		role="toolbar"
		tabindex="-1"
		aria-label={t('Insert')}
		onpointerdown={(event) => event.preventDefault()}
	>
		{#each BUTTONS as [kind, label]}
			<button onclick={() => press(kind)}>{t(label)}</button>
		{/each}
	</div>

	<textarea
		bind:this={field}
		bind:value={text}
		oninput={keep}
		readonly={saving}
		spellcheck="false"
		aria-label={t('Recipe as text')}></textarea>

	<div aria-live="polite">
		{#if started}
			<p class="quiet">
				{count(result.steps.length, 'step', 'steps')},
				{count(result.foods.length, 'ingredient', 'ingredients')},
				{count(result.tools.length, 'tool', 'tools')}
			</p>
			{#each problems.missing as text}<p class="quiet missing">{text}</p>{/each}
			{#each problems.advice as text}<p class="quiet">{text}</p>{/each}
		{/if}
	</div>
</main>

<style>
	main {
		padding-bottom: 60px;
	}
	/* Saving stays in reach, however long the recipe is */
	nav {
		position: sticky;
		top: 0;
		z-index: 1;
		background: var(--bg);
	}
	.buttons {
		position: sticky;
		top: 52px;
		z-index: 1;
		display: flex;
		gap: 6px;
		padding: 8px 0;
		background: var(--bg);
	}
	.buttons button {
		flex: 1 1 auto;
		min-height: 40px;
		border-radius: 10px;
		background: var(--field);
		font-size: 15px;
	}
	textarea {
		display: block;
		width: 100%;
		min-height: 60vh;
		margin-bottom: 12px;
		padding: 14px;
		border: 0;
		border-radius: 12px;
		background: var(--field);
		font-size: 16px;
		line-height: 1.6;
		resize: none;
		field-sizing: content;
		outline-offset: -2px;
	}
	.quiet + .quiet {
		margin-top: 4px;
	}
	.missing {
		color: var(--red);
	}
	section {
		margin: 8px 0 12px;
		padding: 16px;
		border-radius: 12px;
		box-shadow: inset 0 0 0 1.5px var(--red);
	}
	summary {
		margin: 8px 0;
		cursor: pointer;
	}
	pre {
		max-height: 40vh;
		overflow: auto;
		font: 15px/1.5 inherit;
		white-space: pre-wrap;
	}
</style>
