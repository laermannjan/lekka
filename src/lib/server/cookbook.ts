import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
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

	list(): Stored[] {
		return readdirSync(this.folder)
			.filter((file) => file.endsWith('.cook') && !file.startsWith('.'))
			.map((file) => this.read(basename(file, '.cook')))
			.filter((recipe) => recipe !== null);
	}

	read(name: string): Stored | null {
		const text = contents(this.#path(name))?.toString('utf8');
		return text === undefined ? null : { name, text, version: fingerprint(text) };
	}

	/** `seen` is the version the changes are based on, null for a new recipe. */
	save(name: string, text: string, seen: string | null): Stored {
		this.#compare(name, seen);
		const path = this.#path(name);
		// Renaming cannot be interrupted halfway, writing can
		const draft = join(this.folder, `.${randomUUID()}`);
		writeFileSync(draft, text);
		renameSync(draft, path);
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

function fingerprint(text: string): string {
	return createHash('sha256').update(text).digest('hex').slice(0, 16);
}
