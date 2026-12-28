<script module lang="ts">
	/** Drawn as one line each, on 24 × 24 */
	const SHAPES = {
		back: 'M14.5 5l-7 7 7 7',
		close: 'M6 6l12 12M18 6 6 18',
		tick: 'M5 12.5l4.5 4.5L19 7',
		plus: 'M12 5v14M5 12h14',
		search: 'M4.5 10.5a6 6 0 1 0 12 0a6 6 0 1 0-12 0M15 15l5 5',
		settings:
			'M3 7h9M18 7h3M3 17h3M12 17h9M12.4 7a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0M6.4 17a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0',
		edit: 'M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1z',
		picture:
			'M6.5 5h11a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zM7.4 10a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0M4 17l5-4 3.5 2.5L16 12l4.5 4',
		letters: 'M3 18 7.5 6 12 18M4.6 14h5.8M14.5 15a3 3 0 1 0 6 0a3 3 0 1 0-6 0M20.5 12v6',
		copy: 'M11 8.5h6a2.5 2.5 0 0 1 2.5 2.5v6a2.5 2.5 0 0 1-2.5 2.5h-6A2.5 2.5 0 0 1 8.5 17v-6A2.5 2.5 0 0 1 11 8.5zM15.5 5.5a2 2 0 0 0-2-1h-6a3 3 0 0 0-3 3v6a2 2 0 0 0 1 2',
		remove: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5M10.2 11v5M13.8 11v5'
	};
</script>

<script lang="ts">
	let { name }: { name: keyof typeof SHAPES } = $props();
</script>

<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d={SHAPES[name]} /></svg>

<style>
	svg {
		display: block;
		flex: none;
	}
	path {
		fill: none;
		stroke: currentcolor;
		stroke-width: 1.9;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
