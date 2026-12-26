<script lang="ts">
	import { show } from './amount.ts';
	import Mark from './Mark.svelte';
	import type { Mention } from './recipe.ts';
	import { settings, type Kind, type Settings } from './settings.svelte.ts';
	import Words from './Words.svelte';

	/** A food or tool in the text of a step, with its amount and what else is said about it */
	let { mention, place = settings.current.place }: { mention: Mention; place?: Settings['place'] } = $props();

	interface Piece {
		/** Missing for plain text */
		kind?: Kind;
		text: string;
	}

	const pieces = $derived.by((): Piece[] => {
		const { kind, state } = mention;
		const name: Piece = { kind, text: mention.shown };
		if (place === 'list') return [name];
		const note: Piece[] = state ? [{ text: ' ' }, { kind: 'note', text: `(${state})` }] : [];
		if (!mention.amount) return [name, ...note];

		const joined = kind === 'tool' || settings.current.joined;
		const amount: Piece = { kind: joined ? kind : 'amount', text: show(mention.amount) };
		if (place === 'brackets') {
			const rest = state ? `; ${state})` : ')';
			return [name, { text: ' ' }, { kind: 'note', text: '(' }, amount, { kind: 'note', text: rest }];
		}
		const [first, second] = place === 'before' ? [amount, name] : [name, amount];
		// "3 eggs" stays on one line, "285 g water" may break
		const gap = mention.amount.unit ? ' ' : '\u00a0';
		if (joined) return [{ kind, text: first.text + gap + second.text }, ...note];
		return [first, { text: gap }, second, ...note];
	});
</script>

{#each pieces as { kind, text }}
	{#if !kind}{text}{:else if kind === 'note'}<Mark {kind}><Words {text} where="text" /></Mark>
	{:else}<Mark {kind}>{text}</Mark>{/if}
{/each}
