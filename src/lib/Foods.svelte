<script lang="ts">
	import { flushSync } from 'svelte';
	import { readAmount, readNumber, show, showNumber, tidy } from './amount.ts';
	import Icon from './Icon.svelte';
	import { raise, touch } from './keyboard.ts';
	import { t } from './language.ts';
	import type { Food, MeasuredFood, Step } from './recipe.ts';
	import Words from './Words.svelte';

	interface Props {
		foods: Food[];
		steps: Step[];
		/** The keys of the foods that are ticked off */
		done: string[];
		/** Somebody has this much of a food, and everything else shall follow. For a range, one end counts. */
		onscale: (food: Food, amount: number, end: 'low' | 'high') => void;
	}
	let { foods, steps, done = $bindable(), onscale }: Props = $props();

	const measured = (food: Food): food is MeasuredFood => !!food.total;
	const nameOf = (number: number) => steps[number - 1].title || t('Step {number}', { number });

	/** The amount that is a field at the moment, two for a range */
	let editing = $state<{ food: Food; before: string[]; typed: string[] } | null>(null);
	let list: HTMLElement;
	let scrollBack = () => {};

	function edit(food: MeasuredFood) {
		const { low, high } = tidy(food.total);
		const before = (low === high ? [low] : [low, high]).map(showNumber);
		// A phone only opens its keyboard for a field that is there before the tap is over
		flushSync(() => (editing = { food, before, typed: [...before] }));
		const field = list.querySelector<HTMLInputElement>('.edit input')!;
		const covered = touch.matches && field.getBoundingClientRect().top > innerHeight * 0.4;
		scrollBack = covered ? raise(field, list.closest('.roll')!) : () => {};
		field.focus({ preventScroll: true });
	}

	function close() {
		editing = null;
		scrollBack();
	}

	function accept() {
		if (!editing || !readAmount(editing.typed, '')) return;
		const { food, before, typed } = editing;
		close();
		// Whoever changes only the upper end of a range means that one
		const end = typed.findIndex((text, index) => text !== before[index]);
		if (end >= 0) onscale(food, readNumber(typed[end])!, end ? 'high' : 'low');
	}

	/** A tap beside the field puts it away and does nothing else, unless it is on another amount. */
	function leave(event: MouseEvent) {
		const target = event.target as Element;
		if (!editing || target.closest('.edit')) return;
		event.stopPropagation();
		event.preventDefault();
		close();
		const other = foods.find(({ key }) => key === target.closest<HTMLElement>('[data-food]')?.dataset.food);
		if (other && measured(other)) edit(other);
	}

	function press(event: KeyboardEvent) {
		if (event.key === 'Escape') close();
		if (event.key === 'Enter' && event.target instanceof HTMLInputElement) accept();
	}

	/** Some keyboards have a check mark of their own. It takes the focus away without a tap on the page. */
	let touched = 0;
	const tapped = () => (touched = Date.now());
	function finish({ relatedTarget }: FocusEvent) {
		if (!relatedTarget && Date.now() - touched > 500 && document.hasFocus()) accept();
	}
</script>

<svelte:window onclickcapture={leave} onpointerdowncapture={tapped} onpointerupcapture={tapped} />

<ul bind:this={list} aria-label={t('Ingredients')}>
	{#each foods as food (food.key)}
		<li>
			<label class={{ done: done.includes(food.key) }}>
				<input type="checkbox" bind:group={done} value={food.key} aria-label={food.name} />
				<span class="name">{food.name}</span>

				{#if editing?.food.key === food.key}
					<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (a tap between the fields is no tick) -->
					<span
						class="edit"
						role="group"
						onclick={(event) => event.preventDefault()}
						onkeydown={press}
						onfocusout={finish}
					>
						<button
							class="main"
							aria-label={t('Convert')}
							disabled={!readAmount(editing.typed, '')}
							onclick={accept}
						>
							<Icon name="tick" />
						</button>
						{#each editing.typed as _, index}
							{index ? '–' : ''}
							<input
								bind:value={editing.typed[index]}
								inputmode="decimal"
								enterkeyhint="done"
								autocomplete="off"
								aria-label={index ? t('Amount up to') : t('Amount')}
								onfocus={(event) => event.currentTarget.select()}
							/>
						{/each}
						{food.total?.unit}
					</span>
				{:else if food.fixed && food.total}
					<span class="fixed">{show(food.total)}</span>
				{:else if measured(food)}
					<button
						class="amount"
						data-food={food.key}
						onclick={(event) => {
							// Otherwise, Safari takes it for a tap on the label as well
							event.preventDefault();
							edit(food);
						}}
						aria-label={t('Change amount: {food}, {amount}', { food: food.name, amount: show(food.total) })}
					>
						{show(food.total)}
					</button>
				{/if}

				{#if food.uses.length > 1}
					{#each food.uses as { step, amount, state }}
						<small>
							<span>{nameOf(step)}{state && ', '}<Words text={state} /></span>
							<span class="fixed">{amount ? show(amount) : ''}</span>
						</small>
					{/each}
				{:else if food.optional || food.uses[0].state}
					<small>
						<span>
							{food.optional ? t('optional') : ''}{food.optional && food.uses[0].state ? ', ' : ''}<Words
								text={food.uses[0].state}
							/>
						</span>
					</small>
				{/if}
			</label>
		</li>
	{/each}
</ul>

<style>
	ul {
		margin-top: 8px;
	}
	/* The line starts below the name */
	li:not(:last-child) {
		background: linear-gradient(var(--line), var(--line)) 36px 100% / calc(100% - 36px) 1px no-repeat;
	}
	label {
		display: grid;
		grid-template-columns: 22px minmax(0, 1fr) auto;
		column-gap: 14px;
		align-items: center;
		padding: 6px 0;
		font-size: var(--label);
		cursor: pointer;
	}
	small {
		grid-column: 2 / 4;
		display: flex;
		justify-content: space-between;
		gap: 12px;
		color: var(--soft);
		font-size: var(--fine);
		line-height: 1.5;
	}
	small:last-child {
		margin-bottom: 5px;
	}
	.fixed {
		color: var(--soft);
		white-space: nowrap;
	}
	/* What stands on a grey area can be tapped */
	.amount {
		position: relative;
		min-height: 30px;
		margin: 2px -2px 2px 0;
		padding: 0 9px;
		border-radius: 10px;
		background: var(--field);
		white-space: nowrap;
	}
	.amount::after {
		content: '';
		position: absolute;
		inset: -8px -8px -8px -24px;
	}
	/* In an earlier version, nothing can be changed or ticked */
	li:has(input:disabled) {
		background-position: 0 100%;
		background-size: 100% 1px;
	}
	label:has(> input:disabled) {
		grid-template-columns: minmax(0, 1fr) auto;
		cursor: auto;
	}
	input[type='checkbox']:disabled {
		display: none;
	}
	:disabled ~ small {
		grid-column: 1 / 3;
	}
	.amount:disabled {
		margin: 0;
		padding: 0;
		background: none;
		color: var(--soft);
		opacity: 1;
	}

	.done {
		color: var(--soft);
	}
	.done :is(.name, .amount) {
		text-decoration: line-through;
	}
	.done .amount {
		background: none;
	}

	/* The field stands exactly where the number stood */
	.edit {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 5px;
		height: 34px;
		color: var(--ink);
		white-space: nowrap;
	}
	.edit input {
		min-width: 2.4em;
		max-width: 6em;
		height: 32px;
		padding: 0 8px;
		border: 0;
		border-radius: 10px;
		background: var(--bg);
		box-shadow: 0 0 0 2px var(--accent);
		font-weight: 600;
		text-align: right;
		field-sizing: content;
		outline: 0;
	}
	/* Left of the number, so that it stays where it is, and above the name, so that this does as well */
	.edit button {
		position: absolute;
		right: calc(100% + 8px);
		display: grid;
		place-content: center;
		width: 36px;
		min-height: 36px;
		border-radius: 50%;
		box-shadow: 0 0 0 6px var(--bg);
	}
	.edit button::after {
		content: '';
		position: absolute;
		inset: -6px;
	}
	.edit button:disabled {
		background: var(--field);
		color: var(--soft);
		opacity: 1;
	}
</style>
