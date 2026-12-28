import { error } from '@sveltejs/kit';
import { cookbook } from '#lib/server/setup.ts';
import type { RequestHandler } from './$types';

/** A picture as it was in an earlier version. It never changes. */
export const GET: RequestHandler = ({ params }) => {
	const picture = cookbook.picture(params.file, params);
	if (!picture) error(404, 'There is no such picture.');
	return new Response(new Uint8Array(picture.data), {
		headers: { 'content-type': picture.type, 'cache-control': 'private, max-age=3600' }
	});
};
