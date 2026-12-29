import { error, redirect } from '@sveltejs/kit';
import { signInAddress, type Earlier } from './api.ts';
import { t } from './language.ts';

/** Fetches all earlier versions, also those of deleted recipes. */
export async function earlier(get: typeof fetch, page: URL): Promise<Earlier> {
	const answer = await get('/api/versions').catch(() => undefined);
	if (answer?.status === 401) redirect(303, signInAddress(page));
	const everything: Earlier | undefined = await answer?.json().catch(() => undefined);
	if (!answer?.ok || !everything) error(503, t('Lekka cannot be reached right now.'));
	return everything;
}
