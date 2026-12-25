import type { Handle } from '@sveltejs/kit/hooks';
import { login } from '#lib/server/setup.ts';

/** Only /api/ holds anything worth protecting. The pages themselves are the same for everybody. */
export const handle: Handle = async ({ event, resolve }) => {
	event.locals.person = login ? await login.person(event.cookies.get('person')) : '';
	if (event.url.pathname.startsWith('/api/') && event.locals.person === null) {
		return new Response(null, { status: 401 });
	}
	return resolve(event);
};
