<script lang="ts">
	import { show } from './amount.ts';
	import { t } from './language.ts';
	import type { Food, MeasuredFood } from './recipe.ts';
	import Words from './Words.svelte';

	interface Props {
		foods: Food[];
		/** The keys of the foods that are ticked off */
		done: string[];
		onamount: (food: MeasuredFood) => void;
	}
	let { foods, done = $bindable(), onamount }: Props = $props();

	const measured = (food: Food): food is MeasuredFood => !!food.total;
</script>

<ul aria-label={t('Ingredients')}>
	{#each foods as food (food.key)}
		<li>
			<label class={{ done: done.includes(food.key) }}>
				<input type="checkbox" bind:group={done} value={food.key} aria-label={food.name} />
				<span class="name">{food.name}</span>
				{#if measured(food)}
					<button
						type="button"
						onclick={() => onamount(food)}
						aria-label={t('Change amount: {food}, {amount}', { food: food.name, amount: show(food.total) })}
					>
						{show(food.total)}
					</button>
				{/if}

				{#if food.uses.length > 1}
					{#each food.uses as { step, amount, state }}
						<small>
							<span>{t('Step {number}', { number: step })}{state && ', '}<Words text={state} /></span>
							<span>{amount ? show(amount) : ''}</span>
						</small>
					{/each}
				{:else if food.optional || food.uses[0].state}
					<small>
						<span>{food.optional ? `${t('optional')} ` : ''}<Words text={food.uses[0].state} /></span>
					</small>
				{/if}
			</label>
		</li>
	{/each}
</ul>

<style>
	ul {
		margin-top: 20px;
		border-top: 1px solid var(--line);
	}
	li {
		border-bottom: 1px solid var(--line);
	}
	label {
		display: grid;
		grid-template-columns: 24px minmax(0, 1fr) auto;
		column-gap: 14px;
		align-items: center;
		padding: 9px 0;
		font-size: var(--label);
		cursor: pointer;
	}
	button {
		position: relative;
		min-height: 34px;
		font-weight: 600;
		white-space: nowrap;
	}
	/* Looks like the number of servings, because a tap does the same */
	label:not(.done) button {
		text-decoration: underline dotted var(--soft) 1.5px;
		text-underline-offset: 5px;
	}
	/* Easier to hit than it looks */
	button::after {
		content: '';
		position: absolute;
		inset: -7px -4px -7px -20px;
	}
	small {
		grid-column: 2 / 4;
		display: flex;
		justify-content: space-between;
		gap: 12px;
		color: var(--soft);
		font-size: var(--fine);
	}
	.done {
		color: var(--soft);
	}
	.done :is(.name, button) {
		text-decoration: line-through;
	}
</style>
