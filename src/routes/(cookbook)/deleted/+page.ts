import { earlier } from '#lib/earlier.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ fetch, url }) => earlier(fetch, url);
