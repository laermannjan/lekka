<script lang="ts">
	import { goto } from '$app/navigation';
	import { removeRecipe, saveRecipe } from './api.ts';
	import { RECIPES, reload } from './change.ts';
	import type { Entry } from './entry.ts';
	import { t } from './language.ts';
	import { tell, tellNotChanged } from './notice.svelte.ts';
	import { rescue } from './pictures.ts';
	import Sheet from './Sheet.svelte';

	/** Everything one can do with a recipe besides cooking it */
	interface Props {
		entry: Entry;
		onpictures: () => void;
		onclose: () => void;
	}
	let { entry, onpictures, onclose }: Props = $props();

	async function copy() {
		await navigator.clipboard.writeText(entry.text);
		onclose();
		tell(t('Recipe text copied'));
	}

	async function remove() {
		const { name, text, title, pictures } = entry;
		let back: () => Promise<void>;
		try {
			back = await rescue(Object.values(pictures));
			await removeRecipe(entry);
		} catch {
			return tellNotChanged();
		} finally {
			onclose();
		}
		// Before leaving, because a new version of Lekka waits as long as there is something to take back
		const restore = async () => {
			await saveRecipe(name, text, null);
			await back();
			await reload();
		};
		tell(t('{title} deleted', { title }), restore, 30_000);
		await goto('/', { invalidate: [RECIPES] });
	}
</script>

<Sheet title={entry.title} {onclose}>
	<a class="act" href="/recipe/{encodeURIComponent(entry.name)}/edit">{t('Edit')}</a>
	<button class="act" onclick={onpictures}>{t('Pictures')}</button>
	<a class="act" href="/settings">{t('Appearance')}</a>
	<button class="act" onclick={copy}>{t('Copy recipe text')}</button>
	<button class="act remove" onclick={remove}>{t('Delete')}</button>
</Sheet>

<style>
	/* On its own, so that nobody hits it by accident */
	.remove {
		margin-top: 24px;
		color: var(--red);
	}
</style>
