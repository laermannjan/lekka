import { json } from '@sveltejs/kit';
import { Conflict } from '#lib/api.ts';
import { cookbook } from '#lib/server/setup.ts';
import type { RequestHandler } from './$types';

export const PUT: RequestHandler = async ({ params, request }) => {
	const { text, seen } = await request.json();
	return answer(() => json(cookbook.save(params.name, text, seen)));
};

export const DELETE: RequestHandler = async ({ params, request }) => {
	const { seen } = await request.json();
	return answer(() => {
		cookbook.remove(params.name, seen);
		return new Response(null, { status: 204 });
	});
};

function answer(change: () => Response): Response {
	try {
		return change();
	} catch (error) {
		if (error instanceof Conflict) return json(error.current, { status: 409 });
		throw error;
	}
}
