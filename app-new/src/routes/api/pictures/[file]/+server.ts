import { error } from '@sveltejs/kit';
import { answer } from '#lib/server/answer.ts';
import { cookbook } from '#lib/server/setup.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params }) => {
	const picture = cookbook.picture(params.file);
	if (!picture) error(404, 'There is no such picture.');
	return new Response(new Uint8Array(picture.data), {
		headers: { 'content-type': picture.type, 'cache-control': 'private, max-age=3600' }
	});
};

export const PUT: RequestHandler = async ({ params, request }) => {
	const picture = new Uint8Array(await request.arrayBuffer());
	return answer(() => cookbook.savePicture(params.file, picture));
};

export const DELETE: RequestHandler = ({ params }) => answer(() => cookbook.removePicture(params.file));
