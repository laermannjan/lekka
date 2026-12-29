import { createHash, randomUUID } from 'node:crypto';
import {
	accessSync,
	chmodSync,
	constants,
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
	rmSync,
	statSync,
	writeFileSync
} from 'node:fs';
import { basename, extname, join } from 'node:path';
import { Conflict, type Pictures, type Stored, type Version } from '../api.ts';
import { numberOf, recipeOf } from '../pictures.ts';
import { copyFile, Versions } from './versions.ts';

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
 *
 * Every change keeps what was there before, so none of them can destroy anything. And every change can be
 * asked for twice: whoever got no answer the first time does not know whether it was done.
 */
export class Cookbook {
	readonly folder: string;
	/** How long earlier versions are kept */
	readonly days: number;
	readonly #versions: Versions;

	constructor(folder: string, days = 30) {
		this.folder = folder;
		this.days = days;
		this.#versions = new Versions(join(folder, '.versions'), days);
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
				if (!recipe) throw new Error('a link that leads nowhere');
				recipes.push(recipe);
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
		const current = this.read(name);
		if (current?.text === text) return current;
		this.#compare(name, seen);
		const moves = this.#moves(name, steps);
		this.#keep(name);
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
		if (!this.read(name)) return;
		this.#compare(name, seen);
		this.#keep(name);
		for (const file of this.#filesOf(name)) rmSync(file);
	}

	/** Everything that was kept and is not how the recipe is now, newest first */
	versions(): Version[] {
		return this.#earlier().flatMap(({ name, id, time }) => {
			const folder = this.#versions.find(name, id)!;
			const text = contents(join(folder, `${name}.txt`));
			return text ? [{ name, id, time, text: decode(text), pictures: picturesIn(folder) }] : [];
		});
	}

	/** The newest of them for each recipe: where taking back the last change leads to */
	latest(): Record<string, string> {
		return Object.fromEntries(
			this.#earlier()
				.toReversed()
				.map(({ name, id }) => [name, id])
		);
	}

	/** Makes a recipe what it was in a version, also if it was deleted. `seen` is what it is now. */
	restore(name: string, id: string, seen: string | null): Stored {
		const from = this.#versions.find(inside(name), id);
		if (!from) throw new Error(`no version ${id} of ${name}`);
		if (!id.endsWith(`-${this.#state(name)}`)) {
			this.#compare(name, seen);
			this.#keep(name);
			const files = Object.keys(picturesIn(from));
			for (const file of this.#picturesOf(name)) {
				if (!files.includes(file)) rmSync(join(this.folder, file));
			}
			for (const file of files) this.#copy(join(from, file), join(this.folder, file));
			const text = join(from, `${name}.txt`);
			if (seen === null) this.#copy(text, this.#path(name));
			else this.#write(this.#path(name), readFileSync(text));
		}
		return this.read(name)!;
	}

	pictures(): Pictures {
		return picturesIn(this.folder);
	}

	/** A picture as it is now, or as it was in a version */
	picture(file: string, version?: { name: string; id: string }): { data: Buffer; type: string } | null {
		const folder = version ? this.#versions.find(inside(version.name), version.id) : this.folder;
		const type = typeOf(inside(file));
		const data = folder && type && contents(join(folder, file));
		return data ? { data, type } : null;
	}

	savePicture(file: string, data: Uint8Array): void {
		if (!typeOf(file) || !data.length) throw new Error(`not a picture: ${file}`);
		const path = join(this.folder, inside(file));
		this.#keep(this.#recipeOf(file));
		this.#write(path, data);
		// "Soup.png" makes way for "Soup.jpg"
		for (const other of Object.keys(this.pictures())) {
			if (other !== file && stem(other) === stem(file)) rmSync(join(this.folder, other));
		}
	}

	removePicture(file: string): void {
		if (!typeOf(file)) throw new Error(`not a picture: ${file}`);
		const path = join(this.folder, inside(file));
		if (!existsSync(path)) return;
		this.#keep(this.#recipeOf(file));
		rmSync(path);
	}

	#keep(name: string | undefined) {
		const state = name && this.#state(name);
		if (state) this.#versions.keep(name, state, this.#filesOf(name));
	}

	/** Stands for the text and the pictures as they are now, empty if there is no such recipe */
	#state(name: string, pictures = this.#owners()): string {
		const text = contents(this.#path(name));
		return text ? fingerprint(decode(text) + JSON.stringify(pictures.get(name)?.sort())) : '';
	}

	#earlier() {
		const pictures = this.#owners();
		return [...this.#versions.all()]
			.flatMap(([name, kept]) => {
				let now = '';
				try {
					now = this.#state(name, pictures);
				} catch {
					// The file is there but cannot be read, see list(). Its versions can.
				}
				return kept.filter(({ state }) => state !== now);
			})
			.sort((a, b) => b.time - a.time);
	}

	#filesOf(name: string): string[] {
		return [this.#path(name), ...this.#picturesOf(name).map((file) => join(this.folder, file))];
	}

	#recipeOf(picture: string): string | undefined {
		return recipeOf(picture, (name) => existsSync(this.#path(name)));
	}

	/** All pictures with their stamps, by the recipe they belong to */
	#owners() {
		return Map.groupBy(Object.entries(this.pictures()), ([file]) => this.#recipeOf(file));
	}

	#picturesOf(name: string): string[] {
		return (
			this.#owners()
				.get(name)
				?.map(([file]) => file) ?? []
		);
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
			const old = readFileSync(path);
			try {
				writeFileSync(path, data, { flush: true });
			} catch (error) {
				// The disk is full, but there was space for this
				writeFileSync(path, old, { flush: true });
				throw error;
			}
		} else {
			this.#replace(path, (draft) => {
				writeFileSync(draft, data, { flush: true });
				if (before) chmodSync(draft, before.mode);
			});
		}
	}

	/** Renaming cannot be interrupted halfway, writing can. */
	#replace(path: string, make: (draft: string) => void) {
		const draft = join(this.folder, `.${randomUUID()}`);
		try {
			make(draft);
			renameSync(draft, path);
		} finally {
			rmSync(draft, { force: true });
		}
	}

	#copy(from: string, to: string) {
		this.#replace(to, (draft) => copyFile(from, draft));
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

/** All pictures in a folder, each with a stamp that changes whenever the picture does */
function picturesIn(folder: string): Pictures {
	const pictures: Pictures = {};
	for (const file of readdirSync(folder)) {
		if (!typeOf(file) || file.startsWith('.')) continue;
		try {
			const stats = statSync(join(folder, file));
			if (stats.isFile()) pictures[file] = `${Math.round(stats.mtimeMs)}-${stats.size}`;
		} catch {
			// A link that leads nowhere, or in a circle
		}
	}
	return pictures;
}

/** "Soup.4" of "Soup.4.jpg" */
const stem = (file: string) => basename(file, extname(file));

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
