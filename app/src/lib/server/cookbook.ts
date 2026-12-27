import { createHash, randomUUID } from 'node:crypto';
import {
	accessSync,
	chmodSync,
	constants,
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
	rmSync,
	statSync,
	writeFileSync
} from 'node:fs';
import { basename, extname, join } from 'node:path';
import { Conflict, type Pictures, type Stored } from '../api.ts';
import { numberOf } from '../pictures.ts';

/** The endings of pictures */
const TYPES: Record<string, string> = {
	'.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg',
	'.png': 'image/png',
	'.webp': 'image/webp',
	'.avif': 'image/avif'
};

/**
 * A folder of .cook files, and the pictures that belong to them.
 *
 * All access is synchronous on purpose: the files are small, and nothing can slip in between
 * comparing a recipe and overwriting it.
 */
export class Cookbook {
	readonly folder: string;

	constructor(folder: string) {
		this.folder = folder;
		mkdirSync(folder, { recursive: true });
	}

	/** All recipes, and the names of the files that cannot be read. One of those must not hide the rest. */
	list(): { recipes: Stored[]; unreadable: string[] } {
		const recipes: Stored[] = [];
		const unreadable: string[] = [];
		for (const file of readdirSync(this.folder)) {
			if (!file.endsWith('.cook') || file.startsWith('.')) continue;
			try {
				const recipe = this.read(basename(file, '.cook'));
				if (recipe) recipes.push(recipe);
			} catch (error) {
				console.error(`Cannot read ${file}:`, error);
				unreadable.push(file);
			}
		}
		return { recipes, unreadable };
	}

	read(name: string): Stored | null {
		const data = contents(this.#path(name));
		if (!data) return null;
		const text = decode(data);
		return { name, text, version: fingerprint(text) };
	}

	/** See `saveRecipe` in api.ts for what `seen` and `steps` are. */
	save(name: string, text: string, seen: string | null, steps: (number | null)[] = []): Stored {
		this.#compare(name, seen);
		const moves = this.#moves(name, steps);
		this.#write(this.#path(name), text);
		// All pictures go aside first, because one may get the number that another one still has
		for (const { file, aside } of moves) renameSync(file, aside);
		for (const { aside, to } of moves) {
			if (to) renameSync(aside, to);
			else rmSync(aside);
		}
		return { name, text, version: fingerprint(text) };
	}

	/** Removes a recipe and its pictures. */
	remove(name: string, seen: string): void {
		this.#compare(name, seen);
		rmSync(this.#path(name));
		for (const file of this.#picturesOf(name)) this.removePicture(file);
	}

	pictures(): Pictures {
		const pictures: Pictures = {};
		for (const file of readdirSync(this.folder)) {
			if (!typeOf(file) || file.startsWith('.')) continue;
			const stats = statSync(join(this.folder, file), { throwIfNoEntry: false });
			if (stats?.isFile()) pictures[file] = `${Math.round(stats.mtimeMs)}-${stats.size}`;
		}
		return pictures;
	}

	picture(file: string): { data: Buffer; type: string } | null {
		const type = typeOf(inside(file));
		const data = type && contents(join(this.folder, file));
		return data ? { data, type } : null;
	}

	savePicture(file: string, data: Uint8Array): void {
		if (!typeOf(file) || !data.length) throw new Error(`not a picture: ${file}`);
		this.#write(join(this.folder, inside(file)), data);
		// "Soup.png" makes way for "Soup.jpg"
		const name = basename(file, extname(file));
		for (const other of Object.keys(this.pictures())) {
			if (other !== file && basename(other, extname(other)) === name) this.removePicture(other);
		}
	}

	removePicture(file: string): void {
		if (!typeOf(file)) throw new Error(`not a picture: ${file}`);
		rmSync(join(this.folder, inside(file)), { force: true });
	}

	#picturesOf(name: string): string[] {
		return Object.keys(this.pictures()).filter((file) => numberOf(file, name) !== null);
	}

	/** Which pictures get another number, and where to. Nowhere if their step is gone. */
	#moves(name: string, steps: (number | null)[]) {
		return this.#picturesOf(name).flatMap((picture) => {
			const from = numberOf(picture, name)!;
			const now = steps[from - 1];
			if (now === undefined || now === from) return [];
			const file = join(this.folder, picture);
			const to = now && join(this.folder, inside(`${name}.${now}${extname(picture)}`));
			return { file, to, aside: join(this.folder, `.${randomUUID()}`) };
		});
	}

	#write(path: string, data: string | Uint8Array) {
		const before = statSync(path, { throwIfNoEntry: false });
		if (before && before.uid !== process.getuid?.() && writable(path)) {
			// Only a file that is written in place keeps its owner
			writeFileSync(path, data, { flush: true });
		} else {
			this.#replace(path, data, before?.mode);
		}
	}

	/** Renaming cannot be interrupted halfway, writing can. */
	#replace(path: string, data: string | Uint8Array, mode?: number) {
		const draft = join(this.folder, `.${randomUUID()}`);
		try {
			writeFileSync(draft, data, { flush: true });
			if (mode) chmodSync(draft, mode);
			renameSync(draft, path);
		} finally {
			rmSync(draft, { force: true });
		}
	}

	#compare(name: string, seen: string | null) {
		const current = this.read(name);
		if ((current?.version ?? null) !== seen) throw new Conflict(current);
	}

	#path(name: string): string {
		return join(this.folder, `${inside(name)}.cook`);
	}
}

/** Refuses names that would lead out of the folder or to a hidden file. */
function inside(name: string): string {
	if (!name || name.startsWith('.') || /[/\\\0]/.test(name)) throw new Error(`not a file name: ${name}`);
	return name;
}

/** Undefined if a file is not a picture */
function typeOf(file: string): string | undefined {
	return TYPES[extname(file).toLowerCase()];
}

function contents(path: string): Buffer | undefined {
	try {
		return readFileSync(path);
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
		throw error;
	}
}

function writable(path: string): boolean {
	try {
		accessSync(path, constants.W_OK);
		return true;
	} catch {
		return false;
	}
}

/** Everything is written in UTF-8, but old files from Windows are not. */
function decode(data: Buffer): string {
	try {
		return new TextDecoder('utf-8', { fatal: true }).decode(data);
	} catch {
		return new TextDecoder('windows-1252').decode(data);
	}
}

function fingerprint(text: string): string {
	return createHash('sha256').update(text).digest('hex').slice(0, 16);
}
