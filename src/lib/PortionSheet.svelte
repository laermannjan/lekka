<script lang="ts">
	import { readNumber, showNumber } from './amount.ts';
	import Dial from './Dial.svelte';
	import { t } from './language.ts';
	import Sheet from './Sheet.svelte';

	interface Props {
		title: string;
		servings: number;
		step: number;
		/** "2 loaves" */
		show: (servings: number) => string;
		/** The amounts follow the number */
		onscale: (servings: number) => void;
		/** The amounts stay, only the number changes */
		onchange: (servings: number) => void;
		onclose: () => void;
	}
	let { title, servings, step, show, onscale, onchange, onclose }: Props = $props();

	// svelte-ignore state_referenced_locally
	let typed = $state([showNumber(servings)]);
	const wanted = $derived(readNumber(typed[0]));
</script>

<Sheet {title} {onclose}>
	<Dial bind:typed stepAt={() => step} />
	<button class="act main" disabled={!wanted} onclick={() => wanted && onscale(wanted)}>
		{t('Convert the amounts')}
	</button>
	<p class="hint">{t('All ingredients follow.')}</p>
	<button class="act" disabled={!wanted} onclick={() => wanted && onchange(wanted)}>
		{t('Change only the number')}
	</button>
	<p class="hint">
		{wanted
			? t('The amounts stay and are then for {yield}. Saved in the recipe.', { yield: show(wanted) })
			: t('Please enter a number above 0.')}
	</p>
</Sheet>
