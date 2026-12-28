<script lang="ts">
	import { show } from './amount.ts';
	import { t } from './language.ts';
	import Mark from './Mark.svelte';
	import Mentioned from './Mentioned.svelte';
	import type { Mention, Step } from './recipe.ts';
	import { settings } from './settings.svelte.ts';
	import Words from './Words.svelte';

	interface Props {
		step: Step;
		/** Only heading, time, foods and tools with a temperature */
		brief?: boolean;
		/** The address of a picture that shows what to do or how it should look */
		picture?: string;
		done?: boolean;
	}
	let { step, brief = false, picture, done = $bindable(false) }: Props = $props();

	const { place, joined, strike } = $derived(settings.current);
	/** Without a heading, the text is all that says what to do. */
	const short = $derived(brief && !!step.title);
	const asList = $derived(place === 'list');
	const timers = $derived(step.parts.filter((part) => part.kind === 'timer'));
	const needed = $derived(
		step.parts.filter(
			(part): part is Mention => part.kind === 'food' || (part.kind === 'tool' && !!part.state)
		)
	);
</script>

{#snippet timer(text: string)}
	<Mark kind="time" where={short ? 'brief' : 'text'}>{text.replaceAll(' ', '\u00a0')}</Mark>
{/snippet}

<label class={{ done, struck: done && strike, brief }}>
	<input type="checkbox" bind:checked={done} aria-labelledby="step-{step.number}" />
	<div>
		<div class="top">
			<h3 id="step-{step.number}">{step.title || t('Step {number}', { number: step.number })}</h3>
			{#if short}<span class="timers">
					{#each timers as { text }}{@render timer(text)}{/each}
				</span>{/if}
		</div>

		{#if (short || asList) && needed.length}
			<ul>
				{#each needed as { kind, name, optional, amount, state }}
					<li>
						<span>
							<Mark {kind} where="brief">{name}</Mark>
							<small>
								<Mark kind="note" where="brief">
									{optional ? `${t('optional')} ` : ''}<Words text={state} where="brief" />
								</Mark>
							</small>
						</span>
						{#if amount}
							<strong><Mark kind={joined ? 'food' : 'amount'} where="brief">{show(amount)}</Mark></strong>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}

		{#if !short}
			<p class="text">
				{#each step.parts as part}
					{#if part.kind === 'text'}<Words text={part.text} where="text" />
					{:else if part.kind === 'timer'}{@render timer(part.text)}
					{:else}<Mentioned mention={part} />{/if}
				{/each}
			</p>
			{#if picture}<img src={picture} alt="" loading="lazy" />{/if}
			{#each step.notes as note}<p class="note"><Words text={note} /></p>{/each}
		{/if}
	</div>
</label>

<style>
	label {
		/* All text of a finished step is alike and fades, but can still be read */
		--faded: color-mix(in srgb, var(--dim) 85%, var(--bg));
		display: grid;
		grid-template-columns: 22px minmax(0, 1fr);
		column-gap: 14px;
		padding: 11px 0;
		cursor: pointer;
	}
	.brief {
		padding: 9px 0;
	}
	input {
		margin-top: 2px;
	}
	/* In an earlier version, nothing can be ticked */
	label:has(input:disabled) {
		grid-template-columns: minmax(0, 1fr);
		cursor: auto;
	}
	input:disabled {
		display: none;
	}
	.done > div {
		--ink: var(--faded);
		--dim: var(--faded);
		--soft: var(--faded);
	}
	.done :global(.mark) {
		opacity: 0.85;
	}
	.struck :is(.text, li) {
		text-decoration: line-through;
		text-decoration-thickness: 1px;
	}

	.top {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 4px 10px;
	}
	.timers {
		display: flex;
		gap: 5px;
		margin-left: auto;
		color: var(--dim);
		font-size: var(--aside);
	}
	h3,
	.text {
		font-size: var(--text);
		line-height: 1.42;
	}
	h3 {
		color: var(--ink);
	}
	/* The heading leads, and the text steps back */
	.text {
		margin-top: 2px;
		color: var(--dim);
	}
	img {
		display: block;
		width: 100%;
		aspect-ratio: 3 / 2;
		margin: 10px 0 4px;
		border-radius: 16px;
		background: var(--field);
		object-fit: cover;
	}
	.note {
		margin-top: 6px;
		color: var(--soft);
		font-size: var(--aside);
	}

	ul {
		margin: 4px 0 8px;
		color: var(--soft);
		font-size: var(--aside);
		line-height: 1.6;
	}
	li {
		display: flex;
		justify-content: space-between;
		gap: 14px;
	}
	li strong {
		color: var(--dim);
		font-weight: 600;
		white-space: nowrap;
	}
	strong :global(.tinted) {
		font-weight: 600;
	}
	li small {
		color: var(--soft);
		font-size: var(--fine);
	}
	/* The list is all there is, so it is as clear as the text would be */
	.brief ul {
		margin: 4px 0 0;
		color: var(--dim);
		font-size: var(--label);
	}
</style>
