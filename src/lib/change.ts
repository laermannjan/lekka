import { invalidate } from '$app/navigation';
import { removeRecipe, saveRecipe } from './api.ts';
import { progressOf } from './device.svelte.ts';
import type { Entry } from './entry.ts';
import { t } from './language.ts';
import { tell } from './notice.svelte.ts';
import { follow, rescue } from './pictures.ts';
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
	const { servings } = progressOf(name).current;
	const steps = follow(read(before).steps, read(text).steps);
	const gone = steps.flatMap((now, index) => (now ? [] : (pictures[index + 1] ?? [])));
	const back = await rescue(gone);
	const saved = await saveRecipe(name, text, version, steps);
	if (asWritten) showFor(name, null);
	await reload();

	const all = gone.length ? `${message}. ${t('The pictures of removed steps are gone as well.')}` : message;
	tell(all, async () => {
		await saveRecipe(
			name,
			before,
			saved.version,
			read(text).steps.map(({ number }) => steps.indexOf(number) + 1 || null)
		);
		await back();
		if (asWritten) showFor(name, servings);
		await reload();
	});
}

/** Deletes a recipe with its pictures, and offers to bring both back. */
export async function remove(entry: Entry) {
	const { name, text, title, pictures } = entry;
	const back = await rescue(Object.values(pictures));
	await removeRecipe(entry);
	const restore = async () => {
		await saveRecipe(name, text, null);
		await back();
		await reload();
	};
	tell(t('{title} deleted', { title }), restore, 30_000);
}

function showFor(name: string, servings: number | null) {
	const progress = progressOf(name);
	progress.current = { ...progress.current, servings };
}
