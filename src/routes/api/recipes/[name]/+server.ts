import { json } from '@sveltejs/kit';
import { Conflict, type Changed, type Stored } from '#lib/api.ts';
import { cookbook } from '#lib/server/setup.ts';
import type { RequestHandler } from './$types';

export const PUT: RequestHandler = async ({ params, request }) => {
	const { text, seen, steps } = await request.json();
	return answer(() => cookbook.save(params.name, text, seen, steps));
};

export const DELETE: RequestHandler = async ({ params, request }) => {
	const { seen } = await request.json();
	return answer(() => cookbook.remove(params.name, seen));
};

function answer(change: () => Stored | void): Response {
	try {
		const recipe = change();
		return json({ ...recipe, pictures: cookbook.pictures() } satisfies Changed);
	} catch (error) {
		if (error instanceof Conflict) return json(error.current, { status: 409 });
		throw error;
	}
}
