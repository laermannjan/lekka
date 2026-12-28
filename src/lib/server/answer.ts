import { json } from '@sveltejs/kit';
import { Conflict, type Changed, type Stored } from '../api.ts';
import { cookbook } from './setup.ts';

/** Changes something, and says what is different now. */
export function answer(change: () => Stored | void): Response {
	try {
		const recipe = change();
		const changed: Changed = { ...recipe, pictures: cookbook.pictures(), versions: cookbook.latest() };
		return json(changed);
	} catch (error) {
		if (error instanceof Conflict) return json(error.current, { status: 409 });
		throw error;
	}
}
