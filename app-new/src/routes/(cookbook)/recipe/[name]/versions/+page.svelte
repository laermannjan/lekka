<script lang="ts">
	import { compareTo } from '#lib/compare.ts';
	import { showMoment } from '#lib/date.ts';
	import { t } from '#lib/language.ts';
	import VersionList from '#lib/VersionList.svelte';

	let { data } = $props();

	const entry = $derived(data.entries.find(({ name }) => name === data.name));
	const rows = $derived(
		data.versions
			.filter(({ name }) => name === data.name)
			.map((version) => ({
				version,
				title: showMoment(version.time),
				text: entry ? compareTo(entry, version) : ''
			}))
	);
</script>

<VersionList
	title={t('Earlier versions')}
	back="/recipe/{encodeURIComponent(data.name)}"
	days={data.days}
	{rows}
/>
