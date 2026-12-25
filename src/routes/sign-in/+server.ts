import { redirect } from '@sveltejs/kit';
import { login } from '#lib/server/setup.ts';
import type { RequestHandler } from './$types';

/** /sign-in?target=/recipe/Soup. SvelteKit refuses targets outside of Lekka. */
export const GET: RequestHandler = async ({ url, cookies }) => {
	const target = url.searchParams.get('target') ?? '/';
	if (!login) redirect(303, target);

	const start = await login.start(`${url.origin}/sign-in/done`, target);
	cookies.set('sign-in', start.note, { path: '/sign-in', maxAge: 600 });
	redirect(303, start.url, { external: true });
};
