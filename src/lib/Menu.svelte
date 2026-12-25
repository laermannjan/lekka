<script lang="ts">
	import { goto } from '$app/navigation';
	import { removeRecipe, saveRecipe, type Stored } from './api.ts';
	import { RECIPES, reload } from './change.ts';
	import { t } from './language.ts';
	import { tell, tellNotChanged } from './notice.svelte.ts';
	import Sheet from './Sheet.svelte';

	/** Everything one can do with a recipe besides cooking it */
	let { recipe, title, onclose }: { recipe: Stored; title: string; onclose: () => void } = $props();

	async function copy() {
		await navigator.clipboard.writeText(recipe.text);
		onclose();
		tell(t('Recipe text copied'));
	}

	async function remove() {
		const { name, text } = recipe;
		const message = t('{title} deleted', { title });
		try {
			await removeRecipe(recipe);
		} catch {
			onclose();
			return tellNotChanged();
		}
		await goto('/', { invalidate: [RECIPES] });
		tell(message, () => saveRecipe(name, text, null).then(reload));
	}
</script>

<Sheet {title} {onclose}>
	<a class="act" href="/recipe/{encodeURIComponent(recipe.name)}/edit">{t('Edit')}</a>
	<a class="act" href="/settings">{t('Appearance')}</a>
	<button class="act" onclick={copy}>{t('Copy recipe text')}</button>
	<button class="act remove" onclick={remove}>{t('Delete')}</button>
</Sheet>

<style>
	.remove {
		color: var(--heat);
	}
</style>
