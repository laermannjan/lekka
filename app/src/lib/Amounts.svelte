<script lang="ts">
	import { readAmount, readNumber, showNumber, type Amount } from './amount.ts';
	import { t } from './language.ts';
	import { mentions, read } from './recipe.ts';
	import { changeAmounts, changeServings } from './write.ts';

	/** Every number of a recipe as a field. Changing one leaves all others as they are. */
	interface Props {
		title: string;
		/** What the fields start with. After that, the text follows them. */
		text: string;
		/** Whether the recipe is shown at another size than it is written for */
		scaled: boolean;
		/** Called with the changed text, or with null as long as a field holds no number */
		onchange: (text: string | null) => void;
	}
	let { title, text, scaled, onchange }: Props = $props();

	// svelte-ignore state_referenced_locally
	const written = text;
	const { servings, portion, steps } = read(written);
	const foods = mentions(steps, 'food');
	const groups = steps
		.map(({ number, title }) => ({
			title: title || t('Step {number}', { number }),
			rows: foods.flatMap(({ step, name, state, amount }, index) =>
				step === number && amount ? [{ index, name, state, unit: amount.unit }] : []
			)
		}))
		.filter(({ rows }) => rows.length);

	/** One field for an amount, two for a range */
	const fields = ({ low, high }: Amount) => (low === high ? [low] : [low, high]).map(showNumber);
	const before = foods.map(({ amount }) => (amount ? fields(amount) : []));
	let typed = $state(before.map((fields) => [...fields]));
	let makes = $state([showNumber(servings)]);

	function update() {
		const amounts = foods.map(({ amount }, index) => {
			// What nobody has touched stays to the letter: "1/3" does not become "0.333"
			if (!amount || typed[index].join() === before[index].join()) return undefined;
			return readAmount(typed[index], amount.unit);
		});
		const count = readNumber(makes[0]);
		if (!count || amounts.includes(null)) return onchange(null);
		const changed = changeAmounts(written, amounts as (Amount | undefined)[]);
		onchange(count === servings ? changed : changeServings(changed, count));
	}

	let list: HTMLElement;
	/** Whether a keyboard covers the lower half of the screen */
	let typing = $state(false);
	const touch = matchMedia('(pointer: coarse)');

	/**
	 * An iPhone moves the whole page until it sees the field, and decides how far when the field gets the
	 * focus. So the field goes to the upper half before that. Then nothing has to move, and saving stays in
	 * reach.
	 */
	function reach(field: HTMLElement) {
		if (!touch.matches) return;
		// Not by way of `typing`, because the list has to have its new height at once
		list.classList.add('typing');
		typing = true;
		list.scrollTop += field.getBoundingClientRect().top - innerHeight / 4;
	}
	function tap({ target }: MouseEvent) {
		const field = (target as Element).closest('label')?.control;
		if (!field) (document.activeElement as HTMLElement).blur();
		else if (field !== document.activeElement) reach(field);
	}
	/** Between two fields, the keyboard stays. */
	function hold(event: MouseEvent) {
		if (touch.matches && event.target instanceof HTMLLabelElement) event.preventDefault();
	}
	/** On to the next field, as in every form of a phone */
	function press(event: KeyboardEvent & { currentTarget: HTMLInputElement }) {
		if (event.key !== 'Enter') return;
		const all = [...list.querySelectorAll('input')];
		const next = all[all.indexOf(event.currentTarget) + 1];
		if (!next) return event.currentTarget.blur();
		reach(next);
		next.focus();
	}
</script>

{#snippet row(name: string, state: string, fields: string[], unit: string)}
	<li class={{ wrong: !readAmount(fields, '') }}>
		<span>{name} <small>{state}</small></span>
		<span class="fields">
			{#each fields as _, index}
				{index ? '–' : ''}
				<label>
					<input
						bind:value={fields[index]}
						oninput={update}
						onkeydown={press}
						onfocus={(event) => event.currentTarget.select()}
						inputmode="decimal"
						enterkeyhint="next"
						autocomplete="off"
						aria-label={index ? t('{food} up to', { food: name }) : name}
					/>
				</label>
			{/each}
		</span>
		<span class="unit">{unit}</span>
	</li>
{/snippet}

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (only about the keyboard on the screen) -->
<div
	class={['list', { typing }]}
	bind:this={list}
	onclick={tap}
	onmousedown={hold}
	onfocusout={({ relatedTarget }) => (typing = list.contains(relatedTarget as Node))}
>
	<h1>{title}</h1>
	{#if scaled}<p class="quiet">{t('These are the saved amounts, not the converted ones.')}</p>{/if}
	<ul class="pile">
		{@render row(t('Makes'), '', makes, portion[servings > 1 ? 1 : 0])}
	</ul>
	{#each groups as { title, rows }}
		<h2>{title}</h2>
		<ul class="pile">
			{#each rows as { index, name, state, unit }}
				{@render row(name, state, typed[index], unit)}
			{/each}
		</ul>
	{/each}
</div>

<style>
	.list {
		flex: 1;
		overflow: hidden auto;
		overscroll-behavior: contain;
		padding: 0 16px 110px;
	}
	h2 {
		margin: 22px 16px 8px;
		color: var(--soft);
		font-size: 15px;
		font-weight: 400;
	}
	.quiet {
		margin: -8px 0 16px;
	}
	li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(2.2em, auto);
		gap: 8px;
		align-items: center;
		min-height: 50px;
		line-height: 1.3;
	}
	small {
		color: var(--soft);
		font-size: 15px;
	}
	.fields {
		display: flex;
		align-items: center;
		gap: 5px;
	}
	.unit {
		color: var(--soft);
	}
	input {
		display: block;
		min-width: 3.4em;
		max-width: 6em;
		height: 36px;
		padding: 0 10px;
		border: 0;
		border-radius: 10px;
		background: var(--group);
		text-align: right;
		field-sizing: content;
		outline: 0;
	}
	input:focus {
		box-shadow: 0 0 0 2px var(--accent);
	}
	.wrong input {
		box-shadow: 0 0 0 2px var(--red);
	}

	@media (pointer: coarse) {
		.typing {
			flex: none;
			height: calc(50svh - 60px);
			padding-bottom: 30svh;
		}
		/* A tap hits the label, and only that gives the focus to the field, see reach() */
		input:not(:focus) {
			pointer-events: none;
		}
	}
</style>
