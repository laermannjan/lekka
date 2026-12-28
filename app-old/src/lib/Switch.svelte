<script lang="ts">
	import type { Snippet } from 'svelte';

	/** Something that is on or off */
	let { on, onturn, children }: { on: boolean; onturn: (on: boolean) => void; children: Snippet } = $props();
</script>

<label>
	{@render children()}
	<input type="checkbox" role="switch" bind:checked={() => on, onturn} />
</label>

<style>
	label {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 14px;
		min-height: 34px;
		line-height: 1.3;
		cursor: pointer;
	}
	input[type='checkbox'] {
		justify-content: start;
		width: 48px;
		height: 29px;
		padding: 0 3px;
		border: 0;
		border-radius: 15px;
		background: light-dark(rgb(0 0 0 / 0.14), rgb(255 255 255 / 0.2));
		transition: background 0.2s;
	}
	input[type='checkbox']:checked {
		background: var(--accent);
	}
	input[type='checkbox']::after,
	input[type='checkbox']:checked::after {
		content: '';
		width: 23px;
		height: 23px;
		border: 0;
		border-radius: 50%;
		background: #fff;
		box-shadow: 0 1px 3px rgb(0 0 0 / 0.25);
		transform: none;
		transition: translate 0.2s;
	}
	input[type='checkbox']:checked::after {
		background: var(--on-accent);
		translate: 19px 0;
	}
</style>
