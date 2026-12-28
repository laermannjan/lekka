import { answer } from '#lib/server/answer.ts';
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
