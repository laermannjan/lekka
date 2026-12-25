<script lang="ts">
	import { convert, readAmount, showNumber, stepAt, tidy, type Amount } from './amount.ts';
	import Dial from './Dial.svelte';
	import { t } from './language.ts';
	import { factorFor, type Food } from './recipe.ts';
	import Sheet from './Sheet.svelte';

	interface Props {
		food: Food & { total: Amount };
		/** The recipe as written, to find out how much of everything a new amount means */
		text: string;
		/** What it is written for */
		servings: number;
		/** "2 loaves" */
		show: (servings: number) => string;
		/** Everything else follows the new amount */
		onscale: (servings: number) => void;
		/** Only this food changes */
		onchange: (food: Food, wanted: Amount) => void;
		onclose: () => void;
	}
	let { food, text, servings, show, onscale, onchange, onclose }: Props = $props();

	const UNITS = [
		'g',
		'kg',
		'ml',
		'l',
		t('tsp'),
		t('tbsp'),
		t('pinch'),
		t('bunch'),
		t('cloves'),
		t('can'),
		''
	];

	// The fields start with the present amount and then belong to whoever types in them
	// svelte-ignore state_referenced_locally
	const { low, high, unit: before } = tidy(food.total);
	const start = (low === high ? [low] : [low, high]).map(showNumber);
	let typed = $state(start);
	let unit = $state(before);

	const wanted = $derived(readAmount(typed, unit));
	const factor = $derived.by(() => {
		const amount = wanted && convert(wanted, before);
		if (!amount) return null;
		// Whoever changes only the upper end of a range means that one
		const end = typed.length > 1 && typed[0] === start[0] ? 'high' : 'low';
		return factorFor(text, food.key, amount[end], end);
	});

	const outcome = $derived.by(() => {
		if (!wanted) return t('Please enter a number above 0.');
		if (factor) return t('Makes {yield}.', { yield: show(servings * factor) });
		if (convert(wanted, before)) return t('This amount is fixed and stays as it is.');
		return t('{from} cannot be converted to {to}.', { from: before || '1', to: unit || '1' });
	});
	const steps = $derived([...new Set(food.uses.filter(({ amount }) => amount).map(({ step }) => step))]);

	function toggleRange() {
		typed = typed.length > 1 ? [typed[0]] : [typed[0], typed[0]];
	}
</script>

<Sheet title={food.name} {onclose}>
	<Dial bind:typed stepAt={(value) => stepAt(value, unit)} />
	<div class="unit">
		<select bind:value={unit} aria-label={t('Unit')}>
			{#each new Set([before, ...UNITS]) as unit}
				<option value={unit}>{unit || t('no unit')}</option>
			{/each}
		</select>
		<button aria-pressed={typed.length > 1} onclick={toggleRange}>{t('from – to')}</button>
	</div>

	<button class="act main" disabled={!factor} onclick={() => factor && onscale(servings * factor)}>
		{t('Convert the whole recipe')}
	</button>
	<p class="hint">{outcome}</p>
	<button class="act" disabled={!wanted} onclick={() => wanted && onchange(food, wanted)}>
		{t('Change only {food}', { food: food.name })}
	</button>
	<p class="hint">
		{steps.length > 1
			? t('Saved in the recipe, shared out between steps {steps}.', { steps: steps.join(', ') })
			: t('Saved in the recipe.')}
	</p>
</Sheet>

<style>
	.unit {
		display: flex;
		justify-content: center;
		gap: 10px;
		margin-bottom: 20px;
	}
	.unit > * {
		min-height: 44px;
		padding: 0 14px;
		border: 0;
		border-radius: 11px;
		background: var(--field);
	}
	button[aria-pressed='true'] {
		background: var(--ink);
		color: var(--bg);
	}
</style>
