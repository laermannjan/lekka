<script lang="ts">
	import { page } from '$app/state';
	import { t } from '#lib/language.ts';
</script>

<main class="wrap">
	<h1>Hm.</h1>
	<p>{page.error?.message}</p>
	<p><a class="link" href="/">{t('To the recipes')}</a></p>
</main>
