<script lang="ts">
	import { show } from './amount.ts';
	import { t } from './language.ts';
	import type { Mention, Step } from './recipe.ts';
	import { settings } from './settings.svelte.ts';
	import Words from './Words.svelte';

	interface Props {
		step: Step;
		/** Only heading, time, foods and tools with a temperature */
		brief?: boolean;
		done?: boolean;
	}
	let { step, brief = false, done = $bindable(false) }: Props = $props();

	const asList = $derived(settings.current.amounts === 'list');
	const timers = $derived(step.parts.filter((part) => part.kind === 'timer'));
	const needed = $derived(
		step.parts.filter(
			(part): part is Mention => part.kind === 'food' || (part.kind === 'tool' && !!part.state)
		)
	);

	/** What stands behind a name: "(285 g; ca. 50 °C)" or just "285 g, ca. 50 °C" */
	function details({ amount, state }: Mention): string {
		if (asList) return '';
		const all = [amount && show(amount), state].filter(Boolean);
		if (!all.length) return '';
		return settings.current.amounts === 'after' ? all.join(', ') : `(${all.join('; ')})`;
	}
</script>

{#snippet timer(text: string)}
	<b class="timer">{text.replaceAll(' ', '\u00a0')}</b>
{/snippet}

<label class={{ done, brief }}>
	<input type="checkbox" bind:checked={done} aria-labelledby="step-{step.number}" />
	<div>
		<div class="top">
			<h3 id="step-{step.number}"><i>{step.number}</i>{step.title}</h3>
			{#if brief}{#each timers as { text }}{@render timer(text)}{/each}{/if}
		</div>

		{#if (brief || asList) && needed.length}
			<ul>
				{#each needed as { kind, name, optional, amount, state }}
					<li>
						<span>
							<span class={kind}>{name}</span>
							<small>{optional ? `${t('optional')} ` : ''}<Words text={state} /></small>
						</span>
						{#if amount}<strong>{show(amount)}</strong>{/if}
					</li>
				{/each}
			</ul>
		{/if}

		{#if !brief}
			<p class="text">
				{#each step.parts as part}
					{#if part.kind === 'text'}<Words text={part.text} />
					{:else if part.kind === 'timer'}{@render timer(part.text)}
					{:else}<b class={part.kind}>{part.shown}</b>{#if details(part)}{' '}<small>
								<Words text={details(part)} />
							</small>{/if}
					{/if}
				{/each}
			</p>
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
	/* Still readable, and the colours can still be told apart */
	.done > div {
		opacity: 0.6;
	}

	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 10px;
	}
	h3 {
		flex: 1;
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

	.text {
		margin-top: 6px;
		font-size: var(--text);
		line-height: 1.55;
	}
	.text small {
		color: var(--soft);
		font-size: 0.82em;
	}
	.note {
		margin-top: 10px;
		color: var(--soft);
		font-size: 15px;
	}

	b {
		font-weight: 600;
	}
	.tool {
		color: var(--tool);
		font-weight: 500;
	}
	.timer {
		color: var(--time);
		white-space: nowrap;
	}
	.timer,
	b.tool {
		border-radius: 6px;
		padding: 1px 6px;
		background: var(--time-box);
		box-decoration-break: clone;
		-webkit-box-decoration-break: clone;
	}
	b.tool {
		background: var(--tool-box);
	}
	/* Without boxes there is nothing to keep a distance from */
	:global(:root:is([data-marks='color'], [data-marks='bold'])) :is(.timer, b.tool) {
		padding-inline: 0;
	}

	ul {
		margin: 6px 0 12px;
		padding-right: 9px;
		color: var(--soft);
		font-size: 15px;
		line-height: 1.6;
	}
	.brief ul {
		margin: 8px 0 0;
		color: inherit;
		font-size: 17px;
	}
	li {
		display: flex;
		justify-content: space-between;
		gap: 14px;
	}
	li small {
		color: var(--soft);
		font-size: 14px;
	}
	li strong {
		color: var(--ink);
		font-weight: 600;
		white-space: nowrap;
	}
</style>
