import { pictureAddress, type Everything, type Stored } from './api.ts';
import { picturesOf } from './pictures.ts';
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

/** `pictures` is missing in what a device has kept from an earlier version of Lekka. */
export function entries({ recipes, pictures = {} }: Everything): Entry[] {
	return recipes.map((stored) => {
		const recipe = read(stored.text);
		const { title, image } = recipe;
		const own = picturesOf(stored.name, pictures);
		const named = /^https?:/.test(image) ? image : pictures[image] && pictureAddress(image, pictures[image]);
		return { ...stored, title: title || stored.name, recipe, pictures: own, picture: own[0] ?? named ?? '' };
	});
}
