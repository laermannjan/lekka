import { invalidate } from '$app/navigation';
import { saveRecipe, type Stored } from './api.ts';
import { progressOf, type Progress } from './device.svelte.ts';
import { tell } from './notice.svelte.ts';

export const reload = () => invalidate('/api/recipes');

/**
 * Saves a changed text, shows it, and offers to take it back. `progress` is what changes along with
 * it on this device.
 */
export async function change(
	{ name, text: before, version }: Stored,
	text: string,
	message: string,
	progress: Partial<Progress> = {}
) {
	const saved = await saveRecipe(name, text, version);
	const kept = progressOf(name);
	const progressBefore = kept.current;
	kept.current = { ...progressBefore, ...progress };
	await reload();

	tell(message, async () => {
		await saveRecipe(name, before, saved.version);
		kept.current = progressBefore;
		await reload();
	});
}
