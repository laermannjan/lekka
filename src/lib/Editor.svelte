<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { afterNavigate, goto } from '$app/navigation';
	import Amounts from './Amounts.svelte';
	import { Conflict, fileName, saveRecipe, type Stored } from './api.ts';
	import { change, reload } from './change.ts';
	import { check } from './check.ts';
	import { draftOf, progressOf, type Draft } from './device.svelte.ts';
	import type { Entry } from './entry.ts';
	import Icon from './Icon.svelte';
	import { t, type Text } from './language.ts';
	import { insert, type Kind } from './insert.ts';
	import { tell, tellFailed } from './notice.svelte.ts';
	import { changeServings } from './write.ts';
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

	// What was typed survives closing the app. There is no other copy of it.
	// svelte-ignore state_referenced_locally
	const draft = draftOf(name);
	// svelte-ignore state_referenced_locally
	const address = name === null ? '/new' : `/recipe/${encodeURIComponent(name)}/edit`;
	// One by one, because these stay the same when Lekka asks for news and there are none
	const known = $derived(recipe?.name);
	const written = $derived(recipe?.text ?? template);
	const version = $derived(recipe?.version);
	/** What to see as long as nobody has typed anything */
	const start = $derived<Draft>({
		text: written,
		base: known && version ? { name: known, text: written, version } : null
	});
	const { text, base } = $derived(draft.current ?? start);

	/** What somebody else saved in the meantime */
	let theirs = $state.raw<Stored | null>(null);
	let saving = $state(false);
	let saved = false;
	/** Whether saving did not work, so that the text has to wait here */
	let failed = false;
	/** Whether somebody still looks at this editor. Saving may take longer than that. */
	let here = true;
	/** The page somebody came from */
	let before: string | undefined;
	afterNavigate(({ from }) => (before = from?.url.pathname));
	/** Whether an amount is no number at the moment */
	let wrong = $state(false);
	let field = $state<HTMLTextAreaElement>()!;

	const result = $derived(read(text));
	const problems = $derived(check(result));
	/** Whoever has only thought of a title has done nothing wrong yet. */
	const withoutTitle = (text: string) => text.replace(/^title:.*$/m, '');
	const started = $derived(name !== null || withoutTitle(text) !== withoutTitle(template));

	/** Two ways to see the same text. A new recipe has no amounts yet, and nobody finds them in a broken text. */
	// svelte-ignore state_referenced_locally
	let wanted = $state<'amounts' | 'text'>(name !== null && result.foods.length ? 'amounts' : 'text');
	const mode = $derived(result.broken ? 'text' : wanted);
	const scaled = $derived.by(() => {
		const { servings, chosen = {} } = progressOf(name ?? '').current;
		return (servings !== null && servings !== recipe?.recipe.servings) || !!Object.keys(chosen).length;
	});

	onMount(() => {
		if (name !== null) return;
		field.focus();
		const title = text.indexOf('title: ') + 'title: '.length;
		if (!result.title && text.startsWith('---')) field.setSelectionRange(title, title);
	});

	const count = (number: number, one: Text, many: Text) => `${number} ${t(number === 1 ? one : many)}`;

	function write(text: string) {
		draft.current = { ...draft.current, text, base };
	}

	/** The keyboard makes the text lower. The line somebody has tapped stays in sight. */
	let tapped = 0;
	function follow() {
		requestAnimationFrame(() => {
			// By then, somebody may have left already
			const below = field && tapped - field.getBoundingClientRect().bottom + 60;
			if (below > 0) field.scrollTop += below;
		});
	}

	function press(kind: Kind) {
		// Not `text`, because a file from Windows has two signs at the end of a line, and the field counts one
		const edit = insert(kind, field.value, field.selectionStart, field.selectionEnd);
		field.focus();
		field.setRangeText(edit.text, edit.from, edit.to);
		field.setSelectionRange(edit.cursor, edit.cursor);
		write(field.value);
	}

	async function save() {
		const file = base?.name ?? fileName(result.title);
		// Every recipe says how much it makes
		const finished = `${(result.uncounted ? changeServings(text, 1) : text).trim()}\n`;
		const sent = draft.current;
		saving = true;
		try {
			if (base) {
				await change({ ...base, pictures: recipe?.pictures ?? {} }, finished, t('Saved'));
			} else {
				await saveRecipe(file, finished, null);
				await reload();
				tell(t('Saved'));
			}
			saved = true;
			if (here) await leave(`/recipe/${encodeURIComponent(file)}`);
			// Somebody may have gone on writing in another editor
			else if (draft.current === sent) draft.current = null;
		} catch (error) {
			const conflict = error instanceof Conflict;
			if (!conflict || !here) {
				failed = true;
				if (draft.current) draft.current = { ...draft.current, unsaved: true };
				tellFailed(error, t('Not saved. Is there a connection? The text stays on this device.'));
			} else if (!base) {
				tell(t('“{name}” already exists. Please choose another title.', { name: file }));
			} else if (error.current) {
				theirs = error.current;
			} else {
				draft.current = { text, base: null };
				tell(t('This recipe was deleted in the meantime. Save again to bring it back.'));
			}
		} finally {
			saving = false;
		}
	}

	/** Goes to a page without leaving the editor behind on the way back. */
	async function leave(page: string) {
		if (page === before) history.back();
		else await goto(page, { replaceState: true });
	}

	function cancel() {
		// This also gives up a text that could not be saved some time ago
		if (draft.current && !failed) draft.current = { ...draft.current, unsaved: false };
		return leave(recipe ? `/recipe/${encodeURIComponent(recipe.name)}` : '/');
	}

	// Whoever leaves, in whatever way, drops what is not saved, and can take that back
	onDestroy(() => {
		here = false;
		const given = draft.current;
		if (!given || (!saved && (saving || given.unsaved))) return;
		draft.current = null;
		if (saved || given.text === (given.base?.text ?? template)) return;
		tell(t('Changes dropped'), () => {
			draft.current = given;
			return goto(address);
		});
	});

	async function copy() {
		await navigator.clipboard.writeText(text);
		tell(t('Recipe text copied'));
	}

	/** From here on, saving replaces what the other person saved. */
	function settle(choice: 'mine' | 'theirs') {
		draft.current = { text: choice === 'theirs' && theirs ? theirs.text : text, base: theirs };
		theirs = null;
	}
</script>

<div class="editor">
	<nav class="bar">
		<button class="round float" onclick={cancel} aria-label={t('Cancel')}><Icon name="close" /></button>
		<button
			class="save main"
			onclick={save}
			disabled={saving || wrong || !(base || result.title) || !result.steps.length}
		>
			{t('Save')}
		</button>
	</nav>

	{#if theirs}
		<section role="alert">
			<p>{t('Somebody else has changed this recipe in the meantime.')}</p>
			<details>
				<summary>{t('See the other version')}</summary>
				<pre>{theirs.text}</pre>
			</details>
			<button class="small" onclick={() => settle('mine')}>{t('Keep my version')}</button>
			<button class="small" onclick={() => settle('theirs')}>{t('Take the other version')}</button>
		</section>
	{/if}

	{#if mode === 'amounts'}
		<!-- The fields start anew when the text comes from somewhere else, and that always has its own base -->
		{#key base}
			<Amounts title={result.title} {text} {scaled} bind:wrong onchange={write} />
		{/key}
	{:else}
		<textarea
			bind:this={field}
			bind:value={() => text, write}
			onpointerdown={(event) => (tapped = event.clientY)}
			onfocus={follow}
			readonly={saving}
			spellcheck="false"
			aria-label={t('Recipe as text')}></textarea>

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

		<div class="report quiet" aria-live="polite">
			{#if started}
				{#if !result.broken}
					<p>
						{count(result.steps.length, 'step', 'steps')},
						{count(result.foods.length, 'ingredient', 'ingredients')},
						{count(result.tools.length, 'tool', 'tools')}
					</p>
				{/if}
				{#each problems.missing as text}<p class="missing">{text}</p>{/each}
				{#each problems.advice as text}<p>{text}</p>{/each}
			{/if}
		</div>
	{/if}

	{#if name !== null}
		<div class="dock float" role="toolbar" aria-label={t('View and tools')}>
			<button
				aria-pressed={mode === 'amounts'}
				disabled={!!result.broken}
				onclick={() => (wanted = 'amounts')}
			>
				{t('Amounts')}
			</button>
			<button aria-pressed={mode === 'text'} onclick={() => (wanted = 'text')}>{t('Text')}</button>
			<hr />
			<button onclick={copy} aria-label={t('Copy recipe text')}><Icon name="copy" /></button>
		</div>
	{/if}
</div>

<style>
	/* Everything has its place on the screen, only the text and the amounts scroll */
	.editor {
		flex: 1;
		display: flex;
		flex-direction: column;
		width: 100%;
		max-width: 720px;
		min-height: 0;
		margin: auto;
	}
	.bar {
		flex: none;
		width: 100%;
		margin: 0;
	}
	.save {
		padding: 0 18px;
		border-radius: 22px;
		font-weight: 600;
	}
	.save:disabled {
		background: var(--field);
		color: var(--soft);
		opacity: 1;
	}
	textarea {
		flex: 1;
		margin: 0 16px;
		padding: 14px 16px;
		border: 0;
		border-radius: 20px;
		background: var(--field);
		font-size: 16px;
		line-height: 1.6;
		resize: none;
		overscroll-behavior: contain;
		outline: 0;
	}
	.buttons {
		display: flex;
		gap: 6px;
		margin: 8px 16px 0;
	}
	.buttons button {
		flex: 1 1 auto;
		min-height: 38px;
		padding: 0 4px;
		border-radius: 19px;
		background: var(--field);
		font-size: 15px;
	}
	.report {
		flex: none;
		max-height: 24vh;
		margin: 0 20px;
		padding: 8px 0 var(--edge);
		overflow: auto;
		line-height: 1.4;
	}
	.report:has(+ .dock) {
		margin-bottom: calc(var(--edge) + 56px);
		padding-bottom: 0;
	}
	.report p + p {
		margin-top: 4px;
	}
	.missing {
		color: var(--warn);
	}

	/*
	 * A keyboard on the screen leaves about half of it. The text then ends there and has its middle where an
	 * iPhone wants to see it, so it does not move the page, and saving stays in reach.
	 */
	@media (pointer: coarse) {
		.editor:has(textarea:focus) {
			flex: none;
			height: 50svh;
			margin-top: 0;
		}
		.editor:has(textarea:focus) .report,
		.editor:has(textarea:focus) .dock,
		.editor:has(:global(input:focus)) .dock {
			display: none;
		}
	}

	section {
		flex: none;
		max-height: 50%;
		margin: 0 16px 12px;
		padding: 14px 16px;
		overflow: auto;
		border-radius: 20px;
		box-shadow: inset 0 0 0 1.5px var(--warn);
	}
	section button {
		margin: 6px 6px 6px 0;
	}
	summary {
		margin: 8px 0;
		cursor: pointer;
	}
	pre {
		max-height: 30vh;
		margin: 0 0 8px;
		overflow: auto;
		font: 15px/1.5 inherit;
		white-space: pre-wrap;
	}
</style>
