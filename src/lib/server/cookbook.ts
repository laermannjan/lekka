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
import { Conflict, type Stored } from '../api.ts';

const PICTURES: Record<string, string> = {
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

	/** `seen` is the version the changes are based on, null for a new recipe. */
	save(name: string, text: string, seen: string | null): Stored {
		this.#compare(name, seen);
		const path = this.#path(name);
		const before = statSync(path, { throwIfNoEntry: false });
		if (before && before.uid !== process.getuid?.() && writable(path)) {
			// Only a file that is written in place keeps its owner
			writeFileSync(path, text, { flush: true });
		} else {
			this.#replace(path, text, before?.mode);
		}
		return { name, text, version: fingerprint(text) };
	}

	remove(name: string, seen: string): void {
		this.#compare(name, seen);
		rmSync(this.#path(name));
	}

	picture(file: string): { data: Buffer; type: string } | null {
		const type = PICTURES[extname(file).toLowerCase()];
		const data = type && contents(join(this.folder, inside(file)));
		return data ? { data, type } : null;
	}

	/** Renaming cannot be interrupted halfway, writing can. */
	#replace(path: string, text: string, mode?: number) {
		const draft = join(this.folder, `.${randomUUID()}`);
		try {
			writeFileSync(draft, text, { flush: true });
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
