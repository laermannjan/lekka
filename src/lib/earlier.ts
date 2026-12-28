import { error } from '@sveltejs/kit';
import type { Earlier } from './api.ts';
import { t } from './language.ts';

/** Fetches all earlier versions, also those of deleted recipes. */
export async function earlier(get: typeof fetch): Promise<Earlier> {
	const answer = await get('/api/versions').catch(() => undefined);
	if (!answer?.ok) error(503, t('Lekka cannot be reached right now.'));
	return answer.json();
}
