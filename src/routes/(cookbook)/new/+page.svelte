<script lang="ts">
	import { page } from '$app/state';
	import Editor from '#lib/Editor.svelte';
	import { t } from '#lib/language.ts';

	// A second colon would make everything between the dashes unreadable
	const title = (page.url.searchParams.get('title') ?? '').replace(/:(?=\s|$)/g, '');

	const template = `---
title: ${title}
servings: 4
portion: ${t('serving')}, ${t('servings')}
tags: []
---

== ${t('First step')} ==

`;
</script>

<svelte:head><title>{t('New recipe')}</title></svelte:head>

<Editor name={null} recipe={null} {template} />
