import { error, redirect } from '@sveltejs/kit';
import { signInAddress, type Everything } from '#lib/api.ts';
import { RECIPES } from '#lib/change.ts';
import { entries } from '#lib/entry.ts';
import { t } from '#lib/language.ts';
import type { LayoutLoad } from './$types';

/** What the pages show at the moment. `copied` says how old it is, if it is not fresh from the server. */
let shown: (Everything & { copied: string | null; date: string | null }) | undefined;

export const load: LayoutLoad = async ({ fetch, url, depends }) => {
	depends(RECIPES);
	// Lekka opens with the recipes of the last visit and asks for news right after, see the layout above
	const copy = shown ? undefined : await globalThis.caches?.match('/api/recipes');
	const answer = copy ?? (await fetch('/api/recipes').catch(() => undefined));
	if (answer?.status === 401) redirect(303, signInAddress(url));

	// The connection can drop halfway through an answer
	const everything: Everything | undefined = await answer?.json().catch(() => undefined);
	if (answer?.ok && everything) {
		const { headers } = answer;
		shown = { ...everything, copied: headers.get('x-copied'), date: headers.get('date') };
	} else if (shown) {
		// There is no copy on this device either, but somebody may be cooking from what is on the screen
		shown.copied ??= shown.date;
	} else if (answer && !answer.ok) {
		error(answer.status, t('Lekka has a problem and cannot load the recipes.'));
	} else {
		error(503, t('Lekka cannot be reached right now.'));
	}
	return {
		person: shown.person,
		unreadable: shown.unreadable,
		/** Missing in what a device has kept from an earlier version of Lekka */
		versions: shown.versions ?? {},
		/** Set if there is no connection: how old the recipes are */
		copied: shown.copied,
		entries: entries(shown)
	};
};
