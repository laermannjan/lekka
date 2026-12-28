import { answer } from '#lib/server/answer.ts';
import { cookbook } from '#lib/server/setup.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ params, request }) => {
	const { seen } = await request.json();
	return answer(() => cookbook.restore(params.name, params.id, seen));
};
