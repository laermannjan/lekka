<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Kind, Style } from './marks.ts';

	/** A word that stands out */
	interface Props {
		style: Style;
		/** What it is, so that a tap on it in the settings leads there. Left out within something bigger. */
		kind?: Kind;
		/** Only its colour and font, where a box or line would be too much */
		flat?: boolean;
		/** On which sides its box touches another one */
		left?: boolean;
		right?: boolean;
		children: Snippet;
	}
	let { style, kind, flat = false, left, right, children }: Props = $props();
</script>

<span
	data-kind={kind}
	data-color={style.color}
	class={['mark', !flat && style.form, { bold: style.bold, italic: style.italic, left, right }]}
>
	{@render children()}
</span>

<style>
	.mark {
		color: var(--word);
	}
	[data-kind='time'],
	[data-kind='heat'] {
		white-space: nowrap;
	}
	/* A colour needs a little more to be seen */
	.mark:not([data-color='text']),
	.dotted,
	.box,
	.swapped,
	.filled {
		font-weight: 500;
	}
	.mark.bold {
		font-weight: 650;
	}
	.italic {
		font-style: italic;
	}
	.dotted {
		text-decoration: underline dotted 2px;
		text-decoration-skip-ink: none;
		text-underline-offset: 0.26em;
	}
	.box,
	.swapped,
	.filled {
		padding: 1px 6px;
		border-radius: 7px;
		background: var(--word);
		box-decoration-break: clone;
		-webkit-box-decoration-break: clone;
	}
	.box {
		background: var(--box);
	}
	.swapped {
		color: var(--box);
	}
	.filled {
		color: var(--behind);
	}
	.left {
		border-start-start-radius: 0;
		border-end-start-radius: 0;
	}
	.right {
		border-start-end-radius: 0;
		border-end-end-radius: 0;
	}
</style>
