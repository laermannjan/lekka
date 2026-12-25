import type { RequestHandler } from './$types';

export const POST: RequestHandler = ({ cookies }) => {
	cookies.delete('person', { path: '/' });
	return new Response(null, { status: 204 });
};
