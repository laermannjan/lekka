import type { Stored } from './api.ts';
import type { Conversion } from './convert.ts';

/** Something this device remembers between visits. It never leaves the device. */
export class Remembered<T> {
	readonly #key: string;
	readonly #fallback: T;
	#value: T = $state.raw()!;

	/** After `lifetime` milliseconds without a new value, it is back to the fallback. */
	constructor(key: string, fallback: T, lifetime = Infinity) {
		this.#key = key;
		this.#fallback = fallback;
		this.recall(lifetime);
	}

	/** Takes what the device has kept, no matter who wrote it. */
	recall(lifetime = Infinity) {
		const kept = stored(this.#key);
		this.#value = kept && Date.now() - kept.since < lifetime ? kept.value : this.#fallback;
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
	/** See Conversion. Missing in what was remembered before there was such a thing. */
	chosen?: Conversion['chosen'];
	/** Whether to show it in short, if somebody has said so for this recipe */
	brief?: boolean;
	/** The keys of the foods and steps that are ticked off */
	foods: string[];
	steps: string[];
}

/** Two and a half days are enough for a bread that takes a weekend, and next time starts afresh. */
const COOKING = 60 * 60 * 60 * 1000;

export function progressOf(name: string): Remembered<Progress> {
	return new Remembered(`progress/${name}`, { servings: null, chosen: {}, foods: [], steps: [] }, COOKING);
}

/**
 * A recipe that is being written, and the one it started from. That is null for a new recipe. It is only here
 * in case Lekka gets closed: whoever leaves the editor drops it, unless it could not be saved.
 */
export interface Draft {
	text: string;
	base: Stored | null;
	unsaved?: boolean;
}

const drafts = new Map<string, Remembered<Draft | null>>();

/** Everybody gets the same one, so an open editor follows when a draft is put back. */
export function draftOf(name: string | null): Remembered<Draft | null> {
	const key = `draft/${name ?? ''}`;
	const draft = drafts.get(key) ?? new Remembered<Draft | null>(key, null);
	drafts.set(key, draft);
	return draft;
}

// Another tab may be writing the same recipe
addEventListener('storage', ({ key }) => drafts.get(key ?? '')?.recall());
