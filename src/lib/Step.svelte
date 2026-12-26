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

	const { place, joined } = $derived(settings.current);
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

<label class={{ done, brief }}>
	<input type="checkbox" bind:checked={done} aria-labelledby="step-{step.number}" />
	<div>
		<div class="top">
			<h3 id="step-{step.number}"><i>{step.number}</i>{step.title}</h3>
			{#if short}{#each timers as { text }}{@render timer(text)}{/each}{/if}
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
		display: grid;
		grid-template-columns: 24px minmax(0, 1fr);
		column-gap: 14px;
		padding: 20px 0 22px;
		cursor: pointer;
	}
	.brief {
		padding: 12px 0 14px;
	}
	input {
		margin-top: 2px;
	}
	/* All text is alike, and everything fades so little that a time can still be read */
	.done > div {
		--ink: var(--dim);
		--soft: var(--dim);
		opacity: 0.82;
	}

	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 10px;
		color: var(--dim);
	}
	h3 {
		flex: 1;
		color: var(--ink);
		font-size: var(--title);
		font-weight: 600;
		line-height: 1.35;
	}
	h3 i {
		margin-right: 7px;
		color: var(--soft);
		font-style: normal;
		font-weight: 500;
	}

	/* The heading leads, and the text steps back */
	.text {
		margin-top: 8px;
		color: var(--dim);
		font-size: var(--text);
		line-height: 1.55;
	}
	img {
		display: block;
		width: 100%;
		aspect-ratio: 3 / 2;
		margin-top: 14px;
		border-radius: 12px;
		background: var(--field);
		object-fit: cover;
	}
	.note {
		margin-top: 10px;
		color: var(--soft);
		font-size: var(--aside);
	}

	ul {
		margin: 6px 0 12px;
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
		margin: 8px 0 0;
		color: var(--dim);
		font-size: var(--label);
	}
</style>
