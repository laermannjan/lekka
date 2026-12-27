import { Conflict } from './api.ts';
import { t } from './language.ts';

interface Notice {
	text: string;
	undo?: () => unknown;
}

/** The one short message at the bottom of the screen */
export const notice: { current: Notice | null } = $state({ current: null });

let timer: ReturnType<typeof setTimeout>;

export function tell(text: string, undo?: Notice['undo'], time = undo ? 9000 : 4000) {
	clearTimeout(timer);
	notice.current = { text, undo };
	timer = setTimeout(() => (notice.current = null), time);
}

/** For changes to a recipe that the server did not take */
export function tellNotChanged() {
	tell(t('Not changed. Either there is no connection, or somebody has just changed the recipe.'));
}

/** Takes back what the message is about. Without a connection, the button stays until it works. */
export async function undo() {
	const back = notice.current?.undo;
	clearTimeout(timer);
	notice.current = null;
	try {
		await back?.();
	} catch (error) {
		if (error instanceof Conflict) tellNotChanged();
		else notice.current = { text: t('Not taken back yet. Is there a connection?'), undo: back };
	}
}
