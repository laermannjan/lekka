import { afterNavigate, beforeNavigate } from '$app/navigation';
import { reload } from './change.ts';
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
	const look = () => {
		if (document.visibilityState !== 'visible') return;
		// Without a connection, there is a next time
		worker
			.getRegistration()
			.then((registration) => registration?.update())
			.catch(() => {});
	};

	worker.addEventListener('controllerchange', () => {
		// The very first one was not there yet to copy the recipes that are on the screen
		if (!controlled) reload();
		outdated = controlled;
		controlled = true;
	});
	document.addEventListener('visibilitychange', look);
	afterNavigate(look);
	beforeNavigate(({ from, to, willUnload }) => {
		// A message would be lost, and with it the way to take something back. Leaving an editor brings one.
		const writing = /\/(new|edit)$/.test(from?.route.id ?? '');
		if (outdated && to && !willUnload && !notice.current && !writing) location.href = to.url.href;
	});
}
