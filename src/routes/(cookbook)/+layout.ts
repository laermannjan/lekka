import { error, redirect } from '@sveltejs/kit';
import type { Everything } from '#lib/api.ts';
import { RECIPES } from '#lib/change.ts';
import { entries } from '#lib/entry.ts';
import { t } from '#lib/language.ts';
import type { LayoutLoad } from './$types';

let first = true;

export const load: LayoutLoad = async ({ fetch, url, depends }) => {
	depends(RECIPES);
	// Lekka opens with the recipes of the last visit and asks for news right after, see the layout above
	const copy = first ? await globalThis.caches?.match('/api/recipes') : undefined;
	first = false;
	const answer =
		copy ?? (await fetch('/api/recipes').catch(() => error(503, t('Lekka cannot be reached right now.'))));
	if (answer.status === 401)
		redirect(303, `/sign-in?target=${encodeURIComponent(url.pathname + url.search)}`);
	if (!answer.ok) error(answer.status, t('Lekka has a problem and cannot load the recipes.'));
	const everything: Everything = await answer.json();
	return {
		person: everything.person,
		unreadable: everything.unreadable,
		/** Set if there is no connection: how old the recipes are */
		copied: answer.headers.get('x-copied'),
		entries: entries(everything)
	};
};
