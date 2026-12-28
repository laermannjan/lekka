import type { Stored } from './api.ts';

/** Something this device remembers between visits. It never leaves the device. */
export class Remembered<T> {
	readonly #key: string;
	#value: T = $state.raw()!;

	/** After `lifetime` milliseconds without a new value, it is back to the fallback. */
	constructor(key: string, fallback: T, lifetime = Infinity) {
		this.#key = key;
		const kept = stored(key);
		this.#value = kept && Date.now() - kept.since < lifetime ? kept.value : fallback;
	}

	get current(): T {
		return this.#value;
	}

	/** Takes a new value as a whole. Changing something inside the old one goes unnoticed. */
	set current(value: T) {
		this.#value = value;
		try {
			localStorage.setItem(this.#key, JSON.stringify({ value, since: Date.now() }));
		} catch {
			// The storage is full or switched off. It still holds until the app is closed.
		}
	}

	/** Starts the lifetime again. */
	renew() {
		this.current = this.#value;
	}
}

function stored(key: string) {
	try {
		return JSON.parse(localStorage.getItem(key) ?? 'null');
	} catch {
		return null;
	}
}

/** When each recipe was last looked at */
export const opened = new Remembered<Record<string, number>>('opened', {});

/** How far somebody had scrolled on each page */
export const places = new Remembered<Record<string, number>>('places', {});

/** What somebody did with a recipe so far */
export interface Progress {
	/** How much to cook, null for as much as the recipe is written for */
	servings: number | null;
	/** The keys of the foods and steps that are ticked off */
	foods: string[];
	steps: string[];
}

/** Two and a half days are enough for a bread that takes a weekend, and next time starts afresh. */
const COOKING = 60 * 60 * 60 * 1000;

export function progressOf(name: string): Remembered<Progress> {
	return new Remembered(`progress/${name}`, { servings: null, foods: [], steps: [] }, COOKING);
}

/** A recipe that was being written, and the one it started from. That is null for a new recipe. */
export interface Draft {
	text: string;
	base: Stored | null;
}

export function draftOf(name: string | null): Remembered<Draft | null> {
	return new Remembered(`draft/${name ?? ''}`, null);
}
