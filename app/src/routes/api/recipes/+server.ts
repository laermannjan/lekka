import { json } from '@sveltejs/kit';
import { cookbook } from '#lib/server/setup.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ locals }) =>
	json({ person: locals.person, ...cookbook.list(), pictures: cookbook.pictures() });
