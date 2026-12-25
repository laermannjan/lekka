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
}

/** A title as a file name: "Bread/rolls: light" becomes "Bread rolls light" */
export function fileName(title: string): string {
	return title
		.normalize('NFC')
		.replace(/[/\\:*?"<>|\p{Cc}\s]+/gu, ' ')
		.replace(/^[ .]+| +$/g, '');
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

/** `seen` is the version the changes are based on, null for a new recipe. */
export async function saveRecipe(name: string, text: string, seen: string | null): Promise<Stored> {
	try {
		return await (await send('PUT', name, { text, seen })).json();
	} catch (error) {
		// It was saved the last time, only the answer got lost on the way
		if (error instanceof Conflict && error.current?.text === text) return error.current;
		throw error;
	}
}

export async function removeRecipe({ name, version }: Stored): Promise<void> {
	await send('DELETE', name, { seen: version });
}

async function send(method: string, name: string, content: object): Promise<Response> {
	const answer = await fetch(`/api/recipes/${encodeURIComponent(name)}`, {
		method,
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(content),
		signal: AbortSignal.timeout(20_000)
	});
	if (answer.status === 409) throw new Conflict(await answer.json());
	if (!answer.ok) throw new Error(`the server answered ${answer.status}`);
	return answer;
}
