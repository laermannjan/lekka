import { error, json } from '@sveltejs/kit';
import type { Changed } from '#lib/api.ts';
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
	cookbook.savePicture(params.file, new Uint8Array(await request.arrayBuffer()));
	return json({ pictures: cookbook.pictures() } satisfies Changed);
};

export const DELETE: RequestHandler = ({ params }) => {
	cookbook.removePicture(params.file);
	return json({ pictures: cookbook.pictures() } satisfies Changed);
};
