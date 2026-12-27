/** What browser and server say to each other. */

export interface Stored {
	/** The file name without ".cook" */
	name: string;
	text: string;
	/** Changes with every change of the text */
	version: string;
}

/** Everything a device needs, also without a connection */
export interface Everything {
	/** Who is signed in, empty if this Lekka lets everybody in */
	person: string;
	recipes: Stored[];
	/** Files in the folder that could not be read */
	unreadable: string[];
	pictures: Pictures;
}

/** All picture files, each with a stamp that changes whenever the picture does */
export type Pictures = Record<string, string>;

/** What the server says to a change: the recipe if it was one that is still there, and all pictures */
export type Changed = Partial<Stored> & { pictures: Pictures };

/** A title as a file name: "Bread/rolls: light" becomes "Bread rolls light" */
export function fileName(title: string): string {
	return title
		.normalize('NFC')
		.replace(/[/\\:*?"<>|\p{Cc}\s]+/gu, ' ')
		.replace(/^[ .]+| +$/g, '');
}

/** With the stamp in it, an address always leads to the same picture. */
export function pictureAddress(file: string, stamp = ''): string {
	return `/api/pictures/${encodeURIComponent(file)}${stamp && `?${stamp}`}`;
}

/** Somebody else changed this recipe in the meantime. */
export class Conflict extends Error {
	/** What is there now, null if it was deleted */
	readonly current: Stored | null;

	constructor(current: Stored | null) {
		super('changed in the meantime');
		this.current = current;
	}
}

/**
 * `seen` is the version the changes are based on, null for a new recipe. `steps` says where each step of
 * that version is now, null if it is gone, for the pictures to follow.
 */
export async function saveRecipe(
	name: string,
	text: string,
	seen: string | null,
	steps: (number | null)[] = []
): Promise<Stored> {
	try {
		return await (await send('PUT', recipeAddress(name), { text, seen, steps })).json();
	} catch (error) {
		// It was saved the last time, only the answer got lost on the way
		if (error instanceof Conflict && error.current?.text === text) return error.current;
		throw error;
	}
}

export async function removeRecipe({ name, version }: Stored): Promise<void> {
	await send('DELETE', recipeAddress(name), { seen: version });
}

export async function savePicture(address: string, picture: Blob): Promise<void> {
	await send('PUT', address, picture);
}

export async function removePicture(address: string): Promise<void> {
	await send('DELETE', address, {});
}

const recipeAddress = (name: string) => `/api/recipes/${encodeURIComponent(name)}`;

async function send(method: string, address: string, content: object | Blob): Promise<Response> {
	const picture = content instanceof Blob;
	const answer = await fetch(address, {
		method,
		headers: { 'content-type': picture ? content.type : 'application/json' },
		body: picture ? content : JSON.stringify(content),
		signal: AbortSignal.timeout(picture ? 60_000 : 20_000)
	});
	if (answer.status === 409) throw new Conflict(await answer.json());
	if (!answer.ok) throw new Error(`the server answered ${answer.status}`);
	return answer;
}
