<script lang="ts">
	import { page } from '$app/state';
	import Editor from '#lib/Editor.svelte';
	import { t } from '#lib/language.ts';

	const template = `---
title: ${page.url.searchParams.get('title') ?? ''}
servings: 4
portion: ${t('serving')}, ${t('servings')}
tags: []
---

== ${t('First step')} ==

`;
</script>

<svelte:head><title>{t('New recipe')}</title></svelte:head>

<Editor name={null} recipe={null} {template} />
