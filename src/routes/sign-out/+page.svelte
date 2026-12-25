<script lang="ts">
	import { t } from '#lib/language.ts';
</script>

<svelte:head><title>Lekka</title></svelte:head>

<main class="wrap">
	<h1>{t('Signed out')}</h1>
	<p><a class="link" href="/sign-in">{t('Sign in again')}</a></p>
</main>
