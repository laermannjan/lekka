import { invalidate } from '$app/navigation';
import { removeRecipe, restoreRecipe, saveRecipe } from './api.ts';
import { draftOf, progressOf, type Progress } from './device.svelte.ts';
import type { Entry } from './entry.ts';
import { t } from './language.ts';
import { tell } from './notice.svelte.ts';
import { follow } from './pictures.ts';
import { read } from './recipe.ts';

/** What the pages depend on, for SvelteKit */
export const RECIPES = 'lekka:recipes';

export const reload = () => invalidate(RECIPES);

/**
 * Saves a changed text, shows it, and offers to take it back. `asWritten` is for a text that already
 * holds the amounts this device was showing.
 */
export async function change(
	{ name, text: before, version, pictures }: Pick<Entry, 'name' | 'text' | 'version' | 'pictures'>,
	text: string,
	message: string,
	{ asWritten = false } = {}
) {
	if (text === before) return tell(message);
	const { servings, chosen } = progressOf(name).current;
	const steps = follow(read(before).steps, read(text).steps);
	const saved = await saveRecipe(name, text, version, steps);
	if (asWritten) cook(name, { servings: null, chosen: {} });
	await reload();

	const gone = steps.some((now, index) => !now && pictures[index + 1]);
	const all = gone ? `${message}. ${t('The pictures of removed steps are gone as well.')}` : message;
	tell(all, async () => {
		await restoreRecipe(name, saved.versions[name], saved.version!);
		if (asWritten) cook(name, { servings, chosen });
		await reload();
	});
}

/** Deletes a recipe with its pictures, and offers to bring both back. */
export async function remove(entry: Entry) {
	const { name, title } = entry;
	const { versions } = await removeRecipe(entry);
	draftOf(name).current = null;
	tell(t('{title} deleted', { title }), () => restore(name, versions[name], null));
}

/** Makes a recipe what it was in an earlier version, and shows it. `seen` is the text it has now. */
export async function restore(name: string, id: string, seen: string | null) {
	const restored = await restoreRecipe(name, id, seen);
	await reload();
	return restored;
}

function cook(name: string, amounts: Pick<Progress, 'servings' | 'chosen'>) {
	const progress = progressOf(name);
	progress.current = { ...progress.current, ...amounts };
}
