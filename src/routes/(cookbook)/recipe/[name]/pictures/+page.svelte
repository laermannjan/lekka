<script lang="ts">
	import { pictureAddress, removePicture, savePicture, type Changed } from '#lib/api.ts';
	import { reload, restore } from '#lib/change.ts';
	import Icon from '#lib/Icon.svelte';
	import { t } from '#lib/language.ts';
	import { tell, tellFailed } from '#lib/notice.svelte.ts';
	import { shrink } from '#lib/pictures.ts';
	import Roll from '#lib/Roll.svelte';

	/** Adds and removes pictures of the finished dish and of the steps. */
	let { data } = $props();

	const entry = $derived(data.entry);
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
			const file = number ? `${entry.name}.${number}.jpg` : `${entry.name}.jpg`;
			await change(t('Picture added'), savePicture(pictureAddress(file), picture));
		} else {
			tell(t('This picture cannot be read.'));
		}
		busy = null;
	}

	async function change(message: string, done: Promise<Changed>) {
		const { name, version } = entry;
		try {
			const { versions } = await done;
			await reload();
			tell(message, () => restore(name, versions[name], version));
		} catch (error) {
			tellFailed(error);
		}
	}
</script>

<svelte:head><title>{entry.title}</title></svelte:head>

<Roll>
	<nav class="bar">
		<a
			class="round float"
			href="/recipe/{encodeURIComponent(entry.name)}"
			data-sveltekit-replacestate
			aria-label={t('Back')}
		>
			<Icon name="back" />
		</a>
	</nav>

	<main class="wrap">
		<h1>{t('Pictures')}</h1>
		<ul class="pile">
			{#each places as { number, title } (number)}
				<li>
					<label class={{ busy: busy === number }}>
						{#if pictureOf(number)}
							<img src={pictureOf(number)} alt="" />
						{:else}
							<span class="tile"><Icon name="plus" /></span>
						{/if}
						<span>{title || t('Step {number}', { number })}</span>
						<input
							type="file"
							accept="image/*"
							disabled={busy !== null}
							onchange={({ currentTarget }) => add(number, currentTarget)}
						/>
					</label>
					{#if entry.pictures[number]}
						<button
							class="small"
							onclick={() => change(t('Picture removed'), removePicture(entry.pictures[number]))}
						>
							{t('Remove')}
						</button>
					{/if}
				</li>
			{/each}
		</ul>
	</main>
</Roll>

<style>
	li {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 9px 0;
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
		outline: 2px solid var(--accent);
		border-radius: 12px;
	}
	.busy {
		opacity: 0.4;
	}
	img,
	.tile {
		width: 72px;
		height: 54px;
		border-radius: 12px;
		background: var(--group);
		object-fit: cover;
	}
	.tile {
		display: grid;
		place-content: center;
		color: var(--soft);
	}
	button {
		background: var(--group);
	}
	input {
		position: absolute;
		width: 1px;
		opacity: 0;
		pointer-events: none;
	}
</style>
