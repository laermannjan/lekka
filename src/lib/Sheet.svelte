<script lang="ts">
	import type { Snippet } from 'svelte';
	import Notice from './Notice.svelte';

	/**
	 * What lies over the page until it is closed. Everything that keeps the two apart is in here: as a modal
	 * dialog, the browser keeps taps, focus and Escape inside, and the page neither scrolls nor moves meanwhile.
	 */
	interface Props {
		title: string;
		/** Called when the sheet is closed, however that happens */
		onclose: () => void;
		children: Snippet;
	}
	let { title, onclose, children }: Props = $props();

	let dialog: HTMLDialogElement;
	/** What can be seen of the window. The keyboard and the bars of the browser cover the rest. */
	let seen = $state({ height: 0, below: 0 });

	$effect(() => {
		// The browser gives the focus back only to whoever closes the dialog, not when it is taken away
		const opener = document.activeElement as HTMLElement;
		dialog.showModal();
		return () => opener.focus({ preventScroll: true });
	});

	$effect(() => {
		const view = window.visualViewport!;
		const look = () => {
			const below = Math.max(0, window.innerHeight - view.height - view.offsetTop);
			seen = { height: view.height, below };
		};
		look();
		view.addEventListener('resize', look);
		view.addEventListener('scroll', look);
		return () => {
			view.removeEventListener('resize', look);
			view.removeEventListener('scroll', look);
		};
	});
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (Escape closes it) -->
<dialog
	bind:this={dialog}
	style:bottom="{seen.below}px"
	style:max-height="{seen.height - 44}px"
	aria-label={title}
	onclick={({ target }) => target === dialog && dialog.close()}
	{onclose}
>
	<div>
		<!-- svelte-ignore a11y_autofocus (otherwise the first field would open the keyboard) -->
		<h2 tabindex="-1" autofocus>{title}</h2>
		{@render children()}
	</div>
	<!-- The one below cannot be reached as long as this is open -->
	<Notice />
</dialog>

<style>
	/* The page stays where it is. Where scrollbars take up space, that is kept, so nothing jumps. */
	:global(:root:has(dialog[open])) {
		overflow: hidden;
		scrollbar-gutter: stable;
	}
	dialog {
		position: fixed;
		inset: auto 0 0;
		width: 100%;
		max-width: 520px;
		margin: 0 auto;
		padding: 0;
		overflow: auto;
		overscroll-behavior: contain;
		border: 0;
		border-radius: 18px 18px 0 0;
		background: var(--bg);
		color: var(--ink);
	}
	/* Not on the dialog itself, because a tap on that is taken for one beside it */
	div {
		padding: 22px 20px calc(22px + env(safe-area-inset-bottom, 0px));
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 0.42);
	}
	h2 {
		margin-bottom: 10px;
		font-size: 20px;
		text-align: center;
		outline: none;
	}
</style>
