<script lang="ts">
	import { nudge, readNumber, showNumber } from './amount.ts';
	import { t } from './language.ts';

	interface Props {
		/** What stands in the fields: one for an amount, two for a range */
		typed: string[];
		/** How far − and + go from a value */
		stepAt: (value: number) => number;
	}
	let { typed = $bindable(), stepAt }: Props = $props();

	function turn(direction: 1 | -1) {
		typed = typed.map((text) => {
			const value = readNumber(text) ?? 0;
			// Going down from 200, the steps below 200 count
			const step = stepAt(direction < 0 ? value - 0.001 : value);
			return showNumber(nudge(value, step, direction));
		});
	}

	/** The "done" key only puts the keyboard away. What the amount means is still to be chosen. */
	function finish(event: KeyboardEvent & { currentTarget: HTMLInputElement }) {
		if (event.key === 'Enter') event.currentTarget.blur();
	}
</script>

<div class="dial">
	<button aria-label={t('Less')} onclick={() => turn(-1)}>−</button>
	<div class="fields">
		{#each typed as text, index}
			{#if index > 0}–{/if}
			<input
				bind:value={typed[index]}
				size={Math.max(text.length, 2)}
				inputmode="decimal"
				enterkeyhint="done"
				autocomplete="off"
				aria-label={index ? t('Amount up to') : t('Amount')}
				onfocus={(event) => event.currentTarget.select()}
				onkeydown={finish}
			/>
		{/each}
	</div>
	<button aria-label={t('More')} onclick={() => turn(1)}>+</button>
</div>

<style>
	.dial {
		display: flex;
		align-items: center;
		gap: 12px;
		margin: 18px 0;
	}
	button {
		flex: none;
		width: 52px;
		height: 52px;
		border-radius: 50%;
		background: var(--field);
		font-size: 28px;
		line-height: 1;
	}
	.fields {
		flex: 1;
		display: flex;
		justify-content: center;
		align-items: center;
		height: 64px;
		border-radius: 14px;
		box-shadow: inset 0 0 0 1.5px var(--line);
		font-size: 30px;
		font-weight: 600;
	}
	input {
		padding: 0;
		border: 0;
		background: none;
		text-align: center;
		outline: none;
	}
</style>
