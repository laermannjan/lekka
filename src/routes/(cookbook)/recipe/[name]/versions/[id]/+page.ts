import { error } from '@sveltejs/kit';
import { earlier } from '#lib/earlier.ts';
import { t } from '#lib/language.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch, params: { name, id }, url }) => {
	const { versions } = await earlier(fetch, url);
	const version = versions.find((version) => version.name === name && version.id === id);
	if (!version) error(404, t('This version does not exist (any more).'));
	return { version };
};
