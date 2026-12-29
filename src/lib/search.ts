import type { Entry } from './entry.ts';

export interface Hit<T> {
	item: T;
	/** The food that matched, if neither title nor tag did */
	food?: string;
}

/** Finds recipes by title, then tag, then food, ignoring case and accents. */
export function search<T extends Pick<Entry, 'title' | 'recipe'>>(items: T[], query: string): Hit<T>[] {
	const wanted = fold(query.trim());
	const matches = (text: string) => fold(text).includes(wanted);

	const ranked = items.map((item) => {
		const { tags, foods } = item.recipe;
		if (matches(item.title)) return { item, rank: 0 };
		if (tags.some(matches)) return { item, rank: 1 };
		const food = foods.find(({ name }) => matches(name))?.name;
		return { item, food, rank: food ? 2 : Infinity };
	});
	return ranked.filter(({ rank }) => rank < Infinity).sort((a, b) => a.rank - b.rank);
}

function fold(text: string): string {
	return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}
