<script lang="ts">
	import type { Snippet } from 'svelte';
	import { settings, type Color, type Kind } from './settings.svelte.ts';

	/** Something in the look that was chosen for its kind */
	interface Props {
		kind: Kind;
		/**
		 * In the text of a step, in its short version or list, where only the colour is up to that choice, or
		 * anywhere else, where a box would be too much
		 */
		where?: 'text' | 'brief' | 'aside';
		/** To show what another colour would look like */
		tint?: Color;
		children: Snippet;
	}
	let { kind, where = 'text', tint, children }: Props = $props();

	const style = $derived(settings.current[kind]);
	const color = $derived(tint ?? (where === 'brief' && !style.brief ? 'none' : style.color));
	const font = $derived(where === 'brief' ? null : style.font);
	const box = $derived(style.box && (where === 'text' || (where === 'brief' && kind === 'time')));
	const tinted = $derived(color !== 'none' && color !== 'soft');
</script>

<span
	data-kind={kind}
	class={['mark', font, { tinted, box, whole: kind === 'time' }]}
	style:color="var(--{color})"
	style:background={box ? `var(--${color}-box)` : null}
>
	{@render children()}
</span>

<style>
	.normal {
		font-weight: 400;
		font-style: normal;
	}
	/* A colour needs a little more to be seen */
	.tinted {
		font-weight: 500;
	}
	.bold {
		font-weight: 600;
		font-style: normal;
	}
	.italic {
		font-weight: 400;
		font-style: italic;
	}
	.whole {
		white-space: nowrap;
	}
	.box {
		padding: 1px 6px;
		border-radius: 7px;
		box-decoration-break: clone;
		-webkit-box-decoration-break: clone;
	}
</style>
