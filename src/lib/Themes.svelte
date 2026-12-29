<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import { t } from './language.ts';
	import { isTheme, THEMES } from './marks.ts';
	import { read } from './recipe.ts';
	import Sentence from './Sentence.svelte';
	import { settings } from './settings.svelte.ts';
	import Tile from './Tile.svelte';

	/** Whole looks to start from. Each shows itself in a sentence that has everything in it. */
	let { onchoose }: { onchoose: () => void } = $props();

	const [example] = read(
		t('== Brown ==\n\nBrown @butter{50%g}(soft) in a #pan{} at 160 °C for about ~{5%min}.')
	).steps;

	/** The chosen one is in sight when the page opens. */
	const reveal: Attachment<HTMLElement> = (strip) => {
		const card = strip.querySelector(':checked')?.closest('.card') as HTMLElement | null;
		if (card) strip.scrollLeft = card.offsetLeft - strip.offsetLeft - 20;
	};
</script>

<fieldset>
	<legend class="quiet">{t('Themes')}</legend>
	<div class="strip" {@attach reveal}>
		{#each THEMES as { title, marks }}
			<div class="card" data-background={marks.background}>
				<Tile
					name="theme"
					label={t(title)}
					chosen={isTheme(settings.current, marks)}
					onchoose={() => {
						settings.change(marks);
						onchoose();
					}}
				>
					<span class="quiet">{t(title)}</span>
					<p><Sentence parts={example.parts} {marks} /></p>
				</Tile>
			</div>
		{/each}
	</div>
</fieldset>

<style>
	/* Swiped through from edge to edge */
	.strip {
		display: flex;
		gap: 10px;
		margin: 0 -20px;
		padding: 3px 20px;
		overflow: auto hidden;
		scroll-padding: 20px;
		scroll-snap-type: x proximity;
		scrollbar-width: none;
	}
	.card {
		--tile: var(--field);
		--behind: var(--field);
		flex: none;
		width: 254px;
		scroll-snap-align: start;
	}
	.card > :global(label) {
		height: 100%;
		place-content: start stretch;
		padding: 12px 16px 14px;
		border-radius: 20px;
		text-align: start;
		white-space: normal;
	}
	p {
		margin-top: 4px;
		font-size: 16px;
		line-height: 1.6;
	}
</style>
