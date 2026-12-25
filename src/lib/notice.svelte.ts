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

/** For changes to a recipe that the server did not take */
export function tellNotChanged() {
	tell(t('Not changed. Either there is no connection, or somebody has just changed the recipe.'));
}
