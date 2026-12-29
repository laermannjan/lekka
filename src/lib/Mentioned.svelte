<script lang="ts">
	import { show } from './amount.ts';
	import { highlight } from './highlight.ts';
	import Mark from './Mark.svelte';
	import { related, type Marks, type Style } from './marks.ts';
	import type { Mention } from './recipe.ts';
	import Words from './Words.svelte';

	interface Props {
		mention: Mention;
		marks: Marks;
		/** Only the name, where a list says the rest */
		bare?: boolean;
	}
	/** A food or tool in the text of a step, with its amount and what else is said about it */
	let { mention, marks, bare = false }: Props = $props();

	interface Piece {
		text: string;
		/** Null for plain text */
		style: Style | null;
		/** See Mark */
		left?: boolean;
		right?: boolean;
	}

	/** Keeps "50 °C" on one line */
	const whole = (text: string) =>
		highlight(text)
			.map((words) => words.text)
			.join('');

	/** What stands in one group only parts when it is wider than the line. */
	const groups = $derived.by((): Piece[][] => {
		const { kind, shown, state } = mention;
		const style = marks[kind];
		const name: Piece = { text: shown, style };
		const groups = [[name]];
		if (bare) return groups;

		if (mention.amount) {
			const text = show(mention.amount);
			// "3 eggs" stays on one line, "285 g water" may break
			const gap = mention.amount.unit ? ' ' : '\u00a0';
			const own = kind === 'food' ? related(style, marks.amount) : style;
			if (own === style) name.text = text + gap + shown;
			else if (!own) groups.unshift([{ text: text + gap, style: null }]);
			else {
				groups[0].unshift({ text, style: own, right: true });
				name.left = true;
			}
		}
		if (state) {
			const own = kind === 'food' ? related(style, marks.note) : null;
			if (own === style) name.text += ` (${whole(state)})`;
			else if (!own) groups.push([{ text: ` (${state})`, style: null }]);
			else {
				groups.push([{ text: whole(state), style: own, left: true }]);
				name.right = true;
			}
		}
		return groups;
	});
</script>

<span class="mention" data-kind={mention.kind}>
	{#each groups as group}<span class={{ pair: group.length > 1 }}>
			{#each group as { text, style, left, right }}
				<!-- Somewhere to break the line, and a space for those who listen or copy -->
				{#if left}<span class="seam">{' '}</span>{/if}{#if style}<Mark {style} {left} {right}>
						{text}
					</Mark>{:else}<Words {text} {marks} />{/if}
			{/each}
		</span>{/each}
</span>

<style>
	.pair {
		display: inline-block;
		max-width: 100%;
	}
	.seam {
		font-size: 0;
	}
</style>
