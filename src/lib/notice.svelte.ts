import { Conflict, SignedOut } from './api.ts';
import { t } from './language.ts';

interface Notice {
	text: string;
	undo?: () => unknown;
}

/** The one short message at the bottom of the screen */
export const notice: { current: Notice | null } = $state({ current: null });

let timer: ReturnType<typeof setTimeout>;

export function tell(text: string, undo?: Notice['undo']) {
	clearTimeout(timer);
	notice.current = { text, undo };
	timer = setTimeout(() => (notice.current = null), undo ? 9000 : 4000);
}

/**
 * For a change that did not work. Without an answer, nobody knows whether it did: it may be done, and only
 * the answer got lost. Asking again does no harm, see Cookbook on the server.
 */
export function tellFailed(error: unknown, noAnswer = t('No answer from the server. Please try again.')) {
	if (error instanceof Conflict) tell(t('Not changed, because somebody else has just changed the recipe.'));
	else if (error instanceof SignedOut) tell(t('Please sign in again.'));
	else tell(noAnswer);
}

/** Takes back what the message is about. Without a connection, the button stays until it works. */
export async function undo() {
	const back = notice.current?.undo;
	clearTimeout(timer);
	notice.current = null;
	try {
		await back?.();
	} catch (error) {
		if (error instanceof Conflict || error instanceof SignedOut) tellFailed(error);
		else notice.current = { text: t('Not taken back yet. Is there a connection?'), undo: back };
	}
}
