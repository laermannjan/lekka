<script lang="ts">
	import type { Snippet } from 'svelte';
	import Notice from './Notice.svelte';

	interface Props {
		title: string;
		/** Called when the sheet is closed, however that happens */
		onclose: () => void;
		children: Snippet;
	}
	let { title, onclose, children }: Props = $props();

	let dialog: HTMLDialogElement;
	let lifted = $state(0);

	$effect(() => dialog.showModal());

	/** The keyboard of a phone covers the lower part of the page, so the sheet moves above it. */
	function lift() {
		const seen = window.visualViewport;
		if (seen) lifted = Math.max(0, window.innerHeight - seen.height - seen.offsetTop);
	}
	$effect(() => {
		window.visualViewport?.addEventListener('resize', lift);
		return () => window.visualViewport?.removeEventListener('resize', lift);
	});
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (Escape closes it) -->
<dialog
	bind:this={dialog}
	style:bottom="{lifted}px"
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
	dialog {
		position: fixed;
		inset: auto 0 0;
		width: 100%;
		max-width: 520px;
		max-height: 92vh;
		margin: 0 auto;
		padding: 0;
		overflow: auto;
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
