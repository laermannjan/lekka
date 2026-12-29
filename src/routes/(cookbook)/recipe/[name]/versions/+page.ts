import { earlier } from '#lib/earlier.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch, params, url }) => ({
	...(await earlier(fetch, url)),
	...params
});
