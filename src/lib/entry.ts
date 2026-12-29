import { pictureAddress, type Everything, type Pictures, type Stored } from './api.ts';
import { picturesOf, recipeOf } from './pictures.ts';
import { read, type Recipe } from './recipe.ts';

/** A recipe with everything the screens need of it */
export interface Entry extends Stored {
	title: string;
	recipe: Recipe;
	/** The addresses of its own pictures: 0 is the finished dish, the others show the step with that number. */
	pictures: Record<number, string>;
	/** The address of the title picture, empty if there is none */
	picture: string;
}

/** The recipes of the last time, by their text */
let known = new Map<string, Recipe>();

/** `pictures` is missing in what a device has kept from an earlier version of Lekka. */
export function entries({ recipes, pictures = {} }: Everything): Entry[] {
	// Every look at the server brings all recipes, and nearly all of them are as they were
	known = new Map(recipes.map(({ text }) => [text, known.get(text) ?? read(text)]));
	const names = new Set(recipes.map(({ name }) => name));
	const own: Record<string, Pictures> = {};
	for (const [file, stamp] of Object.entries(pictures)) {
		const name = recipeOf(file, (name) => names.has(name));
		if (name) (own[name] ??= {})[file] = stamp;
	}
	return recipes.map((stored) => {
		const recipe = known.get(stored.text)!;
		const { title, image } = recipe;
		const shown = picturesOf(stored.name, own[stored.name] ?? {});
		const named = /^https?:/.test(image) ? image : pictures[image] && pictureAddress(image, pictures[image]);
		return {
			...stored,
			title: title || stored.name,
			recipe,
			pictures: shown,
			picture: shown[0] ?? named ?? ''
		};
	});
}
