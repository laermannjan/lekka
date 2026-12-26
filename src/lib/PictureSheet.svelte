<script lang="ts">
	import { reload } from './change.ts';
	import type { Entry } from './entry.ts';
	import { t } from './language.ts';
	import { tell, tellNotChanged } from './notice.svelte.ts';
	import { rescue, setPicture, shrink } from './pictures.ts';
	import { removePicture } from './api.ts';
	import Sheet from './Sheet.svelte';

	/** Adds and removes pictures of the finished dish and of the steps. */
	let { entry, onclose }: { entry: Entry; onclose: () => void } = $props();

	const places = $derived([{ number: 0, title: t('Finished dish') }, ...entry.recipe.steps]);
	/** The title can also have one that only the text of the recipe names. */
	const pictureOf = (number: number) => (number ? entry.pictures[number] : entry.picture);
	/** The number of the place that is waiting for its picture */
	let busy = $state<number | null>(null);

	async function add(number: number, input: HTMLInputElement) {
		const photo = input.files?.[0];
		// Otherwise, choosing the same one again would not count as a change
		input.value = '';
		if (!photo) return;
		busy = number;
		const picture = await shrink(photo).catch(() => null);
		if (picture) {
			await change(t('Picture added'), () => setPicture(entry.name, number, picture, entry.pictures[number]));
		} else {
			tell(t('This picture cannot be read.'));
		}
		busy = null;
	}

	function remove(number: number) {
		const address = entry.pictures[number];
		change(t('Picture removed'), async () => {
			const back = await rescue([address]);
			await removePicture(address);
			return back;
		});
	}

	/** `make` changes something and returns what undoes it. */
	async function change(message: string, make: () => Promise<() => Promise<void>>) {
		try {
			const back = await make();
			await reload();
			tell(message, () => back().then(reload));
		} catch {
			tellNotChanged();
		}
	}
</script>

<Sheet title={t('Pictures')} {onclose}>
	<ul>
		{#each places as { number, title } (number)}
			<li>
				<label class={{ busy: busy === number }}>
					{#if pictureOf(number)}<img src={pictureOf(number)} alt="" />{:else}<span class="tile">+</span>{/if}
					<span>
						{#if number}<i>{number}</i>{/if}{title || t('Step {number}', { number })}
					</span>
					<input
						type="file"
						accept="image/*"
						disabled={busy !== null}
						onchange={({ currentTarget }) => add(number, currentTarget)}
					/>
				</label>
				{#if entry.pictures[number]}
					<button class="link" onclick={() => remove(number)}>{t('Remove')}</button>
				{/if}
			</li>
		{/each}
	</ul>
	<button class="act main" onclick={onclose}>{t('Done')}</button>
</Sheet>

<style>
	/* In sight, however many steps there are */
	.main {
		position: sticky;
		bottom: 12px;
		box-shadow: 0 0 0 12px var(--bg);
	}
	li {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 8px 0;
		border-top: 1px solid var(--line);
	}
	label {
		position: relative;
		flex: 1;
		display: grid;
		grid-template-columns: 72px minmax(0, 1fr);
		gap: 14px;
		align-items: center;
		line-height: 1.3;
		cursor: pointer;
	}
	label:has(:focus-visible) {
		outline: 2px solid var(--blue);
		border-radius: 9px;
	}
	.busy {
		opacity: 0.4;
	}
	img,
	.tile {
		width: 72px;
		height: 54px;
		border-radius: 9px;
		background: var(--field);
		object-fit: cover;
	}
	.tile {
		display: grid;
		place-content: center;
		color: var(--soft);
		font-size: 24px;
	}
	i {
		margin-right: 7px;
		color: var(--soft);
		font-style: normal;
	}
	input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}
</style>
