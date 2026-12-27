<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import Amounts from './Amounts.svelte';
	import { Conflict, fileName, saveRecipe, type Stored } from './api.ts';
	import { change, RECIPES, reload, remove } from './change.ts';
	import { check } from './check.ts';
	import { draftOf, progressOf } from './device.svelte.ts';
	import type { Entry } from './entry.ts';
	import Icon from './Icon.svelte';
	import { t, type Text } from './language.ts';
	import { mark, type Kind } from './mark.ts';
	import { tell, tellNotChanged } from './notice.svelte.ts';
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
	/** Whether an amount is no number at the moment */
	let wrong = $state(false);
	let field = $state<HTMLTextAreaElement>()!;

	const result = $derived(read(text));
	const problems = $derived(check(result));
	/** Whoever has only thought of a title has done nothing wrong yet. */
	const withoutTitle = (text: string) => text.replace(/^title:.*$/m, '');
	const started = $derived(name !== null || withoutTitle(text) !== withoutTitle(template));

	/** Two ways to see the same text. A new recipe has no amounts yet. */
	// svelte-ignore state_referenced_locally
	let mode = $state<'amounts' | 'text'>(name !== null && result.foods.length ? 'amounts' : 'text');
	const scaled = $derived.by(() => {
		const { servings } = progressOf(name ?? '').current;
		return servings !== null && servings !== recipe?.recipe.servings;
	});

	onMount(() => {
		if (name !== null) return;
		field.focus();
		const title = text.indexOf('title: ') + 'title: '.length;
		if (!result.title && text.startsWith('---')) field.setSelectionRange(title, title);
	});

	const count = (number: number, one: Text, many: Text) => `${number} ${t(number === 1 ? one : many)}`;

	function keep() {
		draft.current = { text, base };
	}

	function show(next: typeof mode) {
		mode = next;
		wrong = false;
	}

	function takeAmounts(changed: string | null) {
		wrong = changed === null;
		if (changed === null) return;
		text = changed;
		keep();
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

	async function copy() {
		await navigator.clipboard.writeText(text);
		tell(t('Recipe text copied'));
	}

	async function removeAll() {
		try {
			await remove(recipe!);
		} catch {
			return tellNotChanged();
		}
		draft.current = null;
		await goto('/', { invalidate: [RECIPES], replaceState: true });
	}

	/** From here on, saving replaces what the other person saved. */
	function settle(choice: 'mine' | 'theirs') {
		if (choice === 'theirs' && theirs) text = theirs.text;
		// The fields for the amounts start anew with it
		base = theirs;
		theirs = null;
		wrong = false;
		keep();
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
		{#key base}
			<Amounts title={result.title} {text} {scaled} onchange={takeAmounts} />
		{/key}
	{:else}
		<textarea
			bind:this={field}
			bind:value={text}
			oninput={keep}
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
				<p>
					{count(result.steps.length, 'step', 'steps')},
					{count(result.foods.length, 'ingredient', 'ingredients')},
					{count(result.tools.length, 'tool', 'tools')}
				</p>
				{#each problems.missing as text}<p class="missing">{text}</p>{/each}
				{#each problems.advice as text}<p>{text}</p>{/each}
			{/if}
		</div>
	{/if}

	{#if name !== null}
		<div class="dock float" role="toolbar" aria-label={t('View and tools')}>
			<button aria-pressed={mode === 'amounts'} onclick={() => show('amounts')}>{t('Amounts')}</button>
			<button aria-pressed={mode === 'text'} onclick={() => show('text')}>{t('Text')}</button>
			<hr />
			<button onclick={copy} aria-label={t('Copy recipe text')}><Icon name="copy" /></button>
			{#if recipe}
				<button class="remove" onclick={removeAll} aria-label={t('Delete')}><Icon name="remove" /></button>
			{/if}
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
	.missing,
	.remove {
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
