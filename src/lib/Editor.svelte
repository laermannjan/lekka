<script lang="ts">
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

	<!-- svelte-ignore a11y_autofocus (writing is all there is to do here) -->
	<textarea
		bind:this={field}
		bind:value={text}
		oninput={keep}
		readonly={saving}
		autofocus={!recipe}
		spellcheck="false"
		aria-label={t('Recipe as text')}></textarea>

	<div aria-live="polite">
		<p class="quiet">
			{t('{steps} steps, {foods} ingredients, {tools} tools', {
				steps: result.steps.length,
				foods: result.foods.length,
				tools: result.tools.length
			})}
		</p>
		{#each problems as problem}<p class="problem">{problem}</p>{/each}
	</div>
</main>

<style>
	main {
		padding-bottom: 60px;
	}
	.buttons {
		position: sticky;
		top: 0;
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
	}
	.problem {
		margin-top: 4px;
		color: var(--red);
		font-size: 15px;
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
