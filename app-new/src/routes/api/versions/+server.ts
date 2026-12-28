import { json } from '@sveltejs/kit';
import type { Earlier } from '#lib/api.ts';
import { cookbook } from '#lib/server/setup.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = () =>
	json({ days: cookbook.days, versions: cookbook.versions() } satisfies Earlier);
