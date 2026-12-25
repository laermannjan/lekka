import { error } from '@sveltejs/kit';
import { read, type Recipe } from '#lib/recipe.ts';
import type { Stored } from '#lib/api.ts';
import { t } from '#lib/language.ts';
import type { LayoutLoad } from './$types';

// Everything a page shows comes from the recipes, and those can be read without a connection
export const ssr = false;

export interface Entry extends Stored {
	title: string;
	/** The address of the title picture, empty if there is none */
	picture: string;
	recipe: Recipe;
}

function entry(stored: Stored): Entry {
	const recipe = read(stored.text);
	const { title, image } = recipe;
	const elsewhere = /^https?:/.test(image);
	return {
		...stored,
		title: title || stored.name,
		picture: elsewhere || !image ? image : `/api/pictures/${encodeURIComponent(image)}`,
		recipe
	};
}

export const load: LayoutLoad = async ({ fetch, url }) => {
	const answer = await fetch('/api/recipes').catch(() => error(503, t('Lekka cannot be reached right now.')));
	if (answer.status === 401) {
		location.href = `/sign-in?target=${encodeURIComponent(url.pathname + url.search)}`;
		await new Promise(() => {}); // The browser is about to leave this page
	}
	if (!answer.ok) error(answer.status, t('Lekka has a problem and cannot load the recipes.'));
	const { person, recipes }: { person: string; recipes: Stored[] } = await answer.json();
	return {
		person,
		/** Set if there is no connection: how old the recipes are */
		copied: answer.headers.get('x-copied'),
		entries: recipes.map(entry)
	};
};
