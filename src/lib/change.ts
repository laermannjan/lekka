import { invalidate } from '$app/navigation';
import { saveRecipe, type Stored } from './api.ts';
import { progressOf } from './device.svelte.ts';
import { tell } from './notice.svelte.ts';

/** What the pages depend on, for SvelteKit */
export const RECIPES = 'lekka:recipes';

export const reload = () => invalidate(RECIPES);

/**
 * Saves a changed text, shows it, and offers to take it back. `asWritten` is for a text that already
 * holds the amounts this device was showing.
 */
export async function change(
	{ name, text: before, version }: Stored,
	text: string,
	message: string,
	{ asWritten = false } = {}
) {
	const { servings } = progressOf(name).current;
	const saved = await saveRecipe(name, text, version);
	if (asWritten) showFor(name, null);
	await reload();

	tell(message, async () => {
		await saveRecipe(name, before, saved.version);
		if (asWritten) showFor(name, servings);
		await reload();
	});
}

function showFor(name: string, servings: number | null) {
	const progress = progressOf(name);
	progress.current = { ...progress.current, servings };
}
