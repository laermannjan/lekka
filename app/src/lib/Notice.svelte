<script lang="ts">
	import { t } from './language.ts';
	import { notice, undo } from './notice.svelte.ts';
</script>

<div role="status">
	{#if notice.current}
		<p class="float">
			{notice.current.text}
			{#if notice.current.undo}<button onclick={undo}>{t('Undo')}</button>{/if}
		</p>
	{/if}
</div>

<style>
	/* Above the bar */
	p {
		position: absolute;
		bottom: calc(var(--edge) + 62px);
		left: 50%;
		z-index: 4;
		display: flex;
		align-items: center;
		gap: 16px;
		width: max-content;
		max-width: calc(100vw - 24px);
		min-height: 48px;
		padding: 2px 18px;
		border-radius: 24px;
		font-size: 16px;
		line-height: 1.3;
		transform: translateX(-50%);
	}
	button {
		flex: none;
		font-weight: 600;
	}
</style>
