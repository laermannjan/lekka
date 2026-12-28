import { randomUUID } from 'node:crypto';
import { constants, cpSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';

const DAY = 24 * 60 * 60 * 1000;

/** A copy of what a recipe was like */
export interface Kept {
	name: string;
	/** Its folder: "1798455640000-3f9a71c2d0b4e586", from `time` and `state` */
	id: string;
	/** Until when the recipe was like this */
	time: number;
	/** Stands for the text and all pictures together. The same state is only kept once. */
	state: string;
}

/**
 * What recipes were like before somebody changed or deleted them: ".versions/Soup/1798455640000-3f9a71c2d0b4e586"
 * holds the text and the pictures of "Soup". The text ends in ".txt", so that no other program takes it for
 * one more recipe.
 */
export class Versions {
	readonly folder: string;
	readonly days: number;

	constructor(folder: string, days: number) {
		this.folder = folder;
		this.days = days;
	}

	keep(name: string, state: string, files: string[]): void {
		const home = join(this.folder, name);
		const before = this.#of(name);
		const time = Math.max(Date.now(), ...before.map((kept) => kept.time + 1));
		const same = before.find((kept) => kept.state === state);
		let copy = same && join(home, same.id);
		if (!copy) {
			copy = join(home, `.${randomUUID()}`);
			mkdirSync(copy, { recursive: true });
			for (const file of files) copyFile(file, join(copy, basename(file).replace(/\.cook$/, '.txt')));
		}
		// Only a complete copy gets a name that counts
		renameSync(copy, join(home, `${time}-${state}`));
	}

	/** All versions by recipe, newest first. Those that are too old go on this occasion. */
	all(): Map<string, Kept[]> {
		const all = new Map<string, Kept[]>();
		const oldest = Date.now() - this.days * DAY;
		for (const name of namesIn(this.folder)) {
			const kept = this.#of(name);
			const young = kept.filter(({ time }) => time >= oldest);
			for (const { id } of kept.slice(young.length)) rmSync(join(this.folder, name, id), { recursive: true });
			if (young.length) all.set(name, young);
			else if (kept.length) rmSync(join(this.folder, name), { recursive: true });
		}
		return all;
	}

	/** The folder of a version, undefined if there is none (any more) */
	find(name: string, id: string): string | undefined {
		return this.#of(name).some((kept) => kept.id === id) ? join(this.folder, name, id) : undefined;
	}

	#of(name: string): Kept[] {
		return namesIn(join(this.folder, name))
			.flatMap((id) => {
				const [, time, state] = id.match(/^(\d+)-(\w+)$/) ?? [];
				return state ? [{ name, id, time: Number(time), state }] : [];
			})
			.sort((a, b) => b.time - a.time);
	}
}

/** Nothing if there is no such folder, or something else with that name */
function namesIn(folder: string): string[] {
	try {
		return readdirSync(folder);
	} catch (error) {
		if (['ENOENT', 'ENOTDIR'].includes((error as NodeJS.ErrnoException).code!)) return [];
		throw error;
	}
}

/** With its date, because that is what tells one picture from another. Some disks need no space for a copy. */
export function copyFile(from: string, to: string): void {
	cpSync(from, to, { dereference: true, preserveTimestamps: true, mode: constants.COPYFILE_FICLONE });
}
