<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		/** Tiles with the same name are one choice. Without one, a tile is on or off by itself. */
		name?: string;
		label: string;
		/** "some" when it only applies to some of what is being changed */
		chosen: boolean | 'some';
		disabled?: boolean;
		onchoose: (on: boolean) => void;
		children: Snippet;
	}
	/** Something to choose that shows what it does. Around it, --tile is its colour and --height its least height. */
	let { name, label, chosen, disabled = false, onchoose, children }: Props = $props();
</script>

<label class={{ some: chosen === 'some', disabled }}>
	<input
		type={name ? 'radio' : 'checkbox'}
		{name}
		{disabled}
		aria-label={label}
		checked={chosen === true}
		onchange={(event) => onchoose(event.currentTarget.checked)}
	/>
	{@render children()}
</label>

<style>
	label {
		position: relative;
		display: grid;
		place-content: center;
		min-height: var(--height, 44px);
		border-radius: 13px;
		background: var(--tile, var(--bg));
		color: var(--dim);
		font-size: 15px;
		line-height: 1.35;
		text-align: center;
		white-space: nowrap;
		cursor: pointer;
	}
	.some {
		box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--accent) 45%, transparent);
	}
	label:has(:checked) {
		box-shadow: 0 0 0 2px var(--accent);
	}
	label:has(:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 4px;
	}
	.disabled {
		background: none;
		box-shadow: inset 0 0 0 1px var(--line);
		color: var(--soft);
		cursor: default;
	}
	input {
		position: absolute;
		opacity: 0;
	}
	@media (max-width: 379px) {
		label {
			font-size: 13.5px;
		}
	}
	@media (max-width: 339px) {
		label {
			font-size: 12px;
		}
		label :global(:is(.box, .swapped, .filled)) {
			padding-inline: 4px;
		}
	}
</style>
