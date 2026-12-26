import { onMount } from 'svelte';
import { afterNavigate, beforeNavigate } from '$app/navigation';
import { notice } from './notice.svelte.ts';

/**
 * An app that stays open runs the version it was started with. This looks for a newer one now and then, and
 * starts it when somebody goes to another screen anyway.
 */
export function keepUpToDate() {
	const worker = navigator.serviceWorker as ServiceWorkerContainer | undefined;
	if (!worker) return;

	/** The service worker brings the new version. The very first one belongs to this version. */
	let controlled = !!worker.controller;
	let outdated = false;
	const change = () => {
		outdated = controlled;
		controlled = true;
	};
	const look = () => {
		if (document.visibilityState !== 'visible') return;
		// Without a connection, there is a next time
		worker
			.getRegistration()
			.then((registration) => registration?.update())
			.catch(() => {});
	};

	onMount(() => {
		worker.addEventListener('controllerchange', change);
		document.addEventListener('visibilitychange', look);
		return () => {
			worker.removeEventListener('controllerchange', change);
			document.removeEventListener('visibilitychange', look);
		};
	});
	afterNavigate(look);
	beforeNavigate(({ to, willUnload }) => {
		// A message would be lost, and with it the way to take something back
		if (outdated && to && !willUnload && !notice.current) location.href = to.url.href;
	});
}
