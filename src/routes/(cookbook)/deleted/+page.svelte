<script lang="ts">
	import { daysSince, showDay, showDays } from '#lib/date.ts';
	import { t } from '#lib/language.ts';
	import { read } from '#lib/recipe.ts';
	import VersionList from '#lib/VersionList.svelte';

	let { data } = $props();

	/** Of each recipe that is gone, the version it had when it was deleted. The newest come first. */
	const rows = $derived(
		data.versions
			.filter(({ name }) => !data.entries.some((entry) => entry.name === name))
			.filter(({ name }, index, all) => all.findIndex((other) => other.name === name) === index)
			.map((version) => ({
				version,
				title: read(version.text).title || version.name,
				text: t('deleted {day}, {days} left', {
					day: showDay(version.time),
					days: showDays(Math.max(1, data.days - daysSince(version.time)))
				})
			}))
	);
</script>

<VersionList title={t('Deleted recipes')} back="/" days={data.days} {rows} />
