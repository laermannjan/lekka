import { error, redirect } from '@sveltejs/kit';
import { login } from '#lib/server/setup.ts';
import type { RequestHandler } from './$types';

/** The provider sends people here after they signed in. */
export const GET: RequestHandler = async ({ url, cookies }) => {
	const note = cookies.get('sign-in') ?? '';
	const back = await login?.finish(url, note).catch((reason) => {
		console.error('Signing in failed:', reason);
		error(502, 'Signing in did not work.');
	});
	cookies.delete('sign-in', { path: '/sign-in' });
	if (back) cookies.set('person', back.cookie, { path: '/', maxAge: 90 * 24 * 60 * 60 });
	redirect(303, back?.target ?? '/');
};
