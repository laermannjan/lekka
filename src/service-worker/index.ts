import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';
import { resolve } from '$app/paths';
import { self } from '$app/service-worker';

/** The files of the app. They never change under the same version, so they come from here first. */
const APP = `app-${version}`;
/** The last seen recipes and pictures, for when there is no connection. */
const COPIES = 'copies';

/** In a kitchen with bad reception, the copy is better than waiting. */
const PATIENCE = 4000;

const files = [...immutable, ...assets].map(({ path }) => resolve(path));

self.addEventListener('install', (event) => {
	// "/" stands for all pages: they are the same until the app fills them
	event.waitUntil(caches.open(APP).then((cache) => cache.addAll(['/', ...files])));
	self.skipWaiting();
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches.keys().then((names) => {
			const old = names.filter((name) => name !== APP && name !== COPIES);
			return Promise.all(old.map((name) => caches.delete(name)));
		})
	);
});

self.addEventListener('fetch', (event) => {
	const { method, mode, url } = event.request;
	const { origin, pathname } = new URL(url);
	if (method !== 'GET' || origin !== self.location.origin) return;

	if (files.includes(pathname)) event.respondWith(fromApp(event.request));
	else if (pathname.startsWith('/api/')) event.respondWith(fresh(event));
	else if (mode === 'navigate' && !pathname.startsWith('/sign-in')) {
		event.respondWith(fetch(event.request).catch(() => fromApp('/')));
	}
});

async function fromApp(request: RequestInfo): Promise<Response> {
	const cache = await caches.open(APP);
	return (await cache.match(request)) ?? fetch(request);
}

/** The answer of the server if there is one in time, and the copy of an earlier one if not. */
async function fresh(event: FetchEvent): Promise<Response> {
	const copies = await caches.open(COPIES);
	const answer = fetch(event.request).then(async (response) => {
		if (response.status >= 500) throw new Error('the server is not well');
		if (response.ok) await copies.put(event.request, response.clone());
		return response;
	});
	event.waitUntil(answer.catch(() => {}));

	const copy = await copies.match(event.request);
	if (!copy) return answer;
	const late = new Promise<never>((_, reject) => setTimeout(reject, PATIENCE));
	return Promise.race([answer, late]).catch(() => marked(copy));
}

/** Tells the app that this is a copy, and how old it is. */
function marked(copy: Response): Response {
	const headers = new Headers(copy.headers);
	headers.set('x-copied', copy.headers.get('date') ?? '');
	return new Response(copy.body, { status: copy.status, headers });
}
