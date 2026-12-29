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
	/** The newest earlier version of each recipe, also of deleted ones: where taking something back leads to */
	versions: Record<string, string>;
}

/** What a recipe was like before somebody changed or deleted it */
export interface Version {
	name: string;
	id: string;
	/** Until when it was like this */
	time: number;
	text: string;
	/** Its pictures at that time */
	pictures: Pictures;
}

export interface Earlier {
	/** How long a version is kept */
	days: number;
	/** Newest first */
	versions: Version[];
}

/** All picture files, each with a stamp that changes whenever the picture does */
export type Pictures = Record<string, string>;

/** What the server says to a change: the recipe if there still is one, and what else is different now */
export type Changed = Partial<Stored> & Pick<Everything, 'pictures' | 'versions'>;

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

/** The sign-in has run out. The page leaves for a new one, and comes back to where it was. */
export class SignedOut extends Error {}

/** `page` is where to go afterwards. */
export function signInAddress({ pathname, search }: URL | Location): string {
	return `/sign-in?target=${encodeURIComponent(pathname + search)}`;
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
): Promise<Changed> {
	return send('PUT', recipeAddress(name), { text, seen, steps });
}

export async function removeRecipe({ name, version }: Stored): Promise<Changed> {
	return send('DELETE', recipeAddress(name), { seen: version });
}

/** Makes a recipe what it was in the version `id`. `seen` is the version it has now, null if it was deleted. */
export async function restoreRecipe(name: string, id: string, seen: string | null): Promise<Changed> {
	return send('POST', versionAddress(name, id), { seen });
}

export async function savePicture(address: string, picture: Blob): Promise<Changed> {
	return send('PUT', address, picture);
}

export async function removePicture(address: string): Promise<Changed> {
	return send('DELETE', address, {});
}

const recipeAddress = (name: string) => `/api/recipes/${encodeURIComponent(name)}`;
export const versionAddress = (name: string, id: string) => `/api/versions/${encodeURIComponent(name)}/${id}`;

async function send(method: string, address: string, content: object | Blob): Promise<Changed> {
	const picture = content instanceof Blob;
	const answer = await fetch(address, {
		method,
		headers: { 'content-type': picture ? content.type : 'application/json' },
		body: picture ? content : JSON.stringify(content),
		signal: AbortSignal.timeout(picture ? 60_000 : 20_000)
	});
	if (answer.status === 409) throw new Conflict(await answer.json());
	if (answer.status === 401) {
		location.href = signInAddress(location);
		throw new SignedOut();
	}
	if (!answer.ok) throw new Error(`the server answered ${answer.status}`);
	return answer.json();
}
