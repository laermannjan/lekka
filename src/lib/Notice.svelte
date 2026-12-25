<script lang="ts">
	import { t } from './language.ts';
	import { notice, tellNotChanged } from './notice.svelte.ts';

	async function undo() {
		const back = notice.current?.undo;
		notice.current = null;
		try {
			await back?.();
		} catch {
			tellNotChanged();
		}
	}
</script>

<div role="status">
	{#if notice.current}
		<p>
			{notice.current.text}
			{#if notice.current.undo}<button onclick={undo}>{t('Undo')}</button>{/if}
		</p>
	{/if}
</div>

<style>
	p {
		position: fixed;
		left: 50%;
		bottom: calc(20px + env(safe-area-inset-bottom, 0px));
		transform: translateX(-50%);
		display: flex;
		align-items: center;
		gap: 14px;
		width: max-content;
		max-width: calc(100vw - 32px);
		min-height: 48px;
		padding: 2px 18px;
		border-radius: 13px;
		background: var(--ink);
		color: var(--bg);
		font-size: 16px;
		line-height: 1.3;
	}
	button {
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 3px;
	}
</style>
