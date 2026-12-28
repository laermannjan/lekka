import { earlier } from '#lib/earlier.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ fetch }) => earlier(fetch);
