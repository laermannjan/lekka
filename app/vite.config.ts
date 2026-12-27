import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			adapter: adapter(),
			// The same page has to work under every address, because offline there is only one copy of it
			paths: { relative: false },
			// The Cooklang parser is a module that has to be waited for. Up to version 26, Safari breaks when
			// several files wait for the same one: https://bugs.webkit.org/show_bug.cgi?id=242740
			output: { bundleStrategy: 'single' }
		})
	]
});
