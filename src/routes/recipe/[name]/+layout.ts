import { error } from '@sveltejs/kit';
import { t } from '#lib/language.ts';
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = async ({ params, parent }) => {
	const { entries } = await parent();
	const entry = entries.find(({ name }) => name === params.name);
	if (!entry) error(404, t('This recipe does not exist (any more).'));
	return { entry };
};
