import type { Stored } from './api.ts';

/** Something this device remembers between visits. It never leaves the device. */
export class Remembered<T> {
	readonly #key: string;
	#value: T = $state.raw()!;

	constructor(key: string, fallback: T) {
		this.#key = key;
		this.#value = stored(key) ?? fallback;
	}

	get current(): T {
		return this.#value;
	}

	/** Takes a new value as a whole. Changing something inside the old one goes unnoticed. */
	set current(value: T) {
		this.#value = value;
		localStorage.setItem(this.#key, JSON.stringify(value));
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

/** What somebody did with a recipe so far */
export interface Progress {
	factor: number;
	/** The keys of the foods and steps that are ticked off */
	foods: string[];
	steps: string[];
}

export function progressOf(name: string): Remembered<Progress> {
	return new Remembered(`progress/${name}`, { factor: 1, foods: [], steps: [] });
}

/** A recipe that was being written, and the one it started from. That is null for a new recipe. */
export interface Draft {
	text: string;
	base: Stored | null;
}

export function draftOf(name: string | null): Remembered<Draft | null> {
	return new Remembered(`draft/${name ?? ''}`, null);
}
