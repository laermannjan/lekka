import { error } from '@sveltejs/kit';
import { draftOf } from '#lib/device.svelte.ts';
import { t } from '#lib/language.ts';
import type { PageLoad } from './$types';

/** Somebody may delete a recipe that is being written here. What was typed still has to be reachable. */
export const load: PageLoad = async ({ params: { name }, parent }) => {
	const { entries } = await parent();
	const entry = entries.find((entry) => entry.name === name) ?? null;
	if (!entry && !draftOf(name).current) error(404, t('This recipe does not exist (any more).'));
	return { name, entry };
};
