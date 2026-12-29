import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';
import { resolve } from '$app/paths';
import { self } from '$app/service-worker';
import { pictureAddress, type Changed, type Everything, type Stored } from '#lib/api.ts';

/** The files of the app. They never change under the same version, so they come from here first. */
const APP = `app-${version}`;
/** The last seen recipes and pictures, for when there is no connection. */
const COPIES = 'copies';

/** In a kitchen with bad reception, the copy is better than waiting. */
const PATIENCE = 4000;

const PICTURES = pictureAddress('');
const EVERYTHING = '/api/recipes';

const files = [...immutable, ...assets].map(({ path }) => resolve(path));

self.addEventListener('install', (event) => {
	// "/" stands for all pages: they are the same until the app fills them
	event.waitUntil(caches.open(APP).then((cache) => cache.addAll(['/', ...files])));
	self.skipWaiting();
});

self.addEventListener('activate', (event) => {
	event.waitUntil(start());
});

self.addEventListener('fetch', (event) => {
	const { method, mode, url } = event.request;
	const { origin, pathname } = new URL(url);
	if (origin !== self.location.origin) return;

	if (method === 'GET' && pathname.startsWith(PICTURES)) event.respondWith(picture(event.request));
	else if (pathname === EVERYTHING) event.respondWith(fresh(event));
	else if (pathname.startsWith('/api/')) {
		// Earlier versions are only for somebody with a connection
		if (method !== 'GET') event.respondWith(saved(event.request));
	} else if (method !== 'GET') return;
	else if (files.includes(pathname)) event.respondWith(fromApp(event.request));
	else if (mode === 'navigate' && !pathname.startsWith('/sign-in')) event.respondWith(fromApp('/'));
});

async function start() {
	for (const name of await caches.keys()) {
		if (name !== APP && name !== COPIES) await caches.delete(name);
	}
	await self.clients.claim();
	// Nothing here may ask the server: until this is done, no page gets anything, not even from here
	await dropOldPictures(await caches.open(COPIES));
}

async function dropOldPictures(copies: Cache) {
	const everything: Everything | undefined = await (await copies.match(EVERYTHING))?.json();
	const current = Object.entries(everything?.pictures ?? {}).map((picture) => pictureAddress(...picture));
	for (const { url } of await copies.keys()) {
		const { pathname, search } = new URL(url);
		if (pathname.startsWith(PICTURES) && !current.includes(pathname + search)) await copies.delete(url);
	}
}

async function fromApp(request: RequestInfo): Promise<Response> {
	const cache = await caches.open(APP);
	return (await cache.match(request)) ?? fetch(request);
}

/** Lekka works without a copy as well, for example when the phone has no space left for one. */
function keep(copies: Cache, request: RequestInfo, response: Response): Promise<void> {
	return copies.put(request, response).catch(() => {});
}

/** An address always leads to the same picture, so nobody has to ask for one that is here. */
async function picture(request: Request): Promise<Response> {
	const copies = await caches.open(COPIES);
	const copy = await copies.match(request);
	if (copy) return copy;
	const response = await fetch(request);
	if (response.ok) await keep(copies, request, response.clone());
	return response;
}

/** The answer of the server if there is one in time, and the copy of an earlier one if not. */
async function fresh(event: FetchEvent): Promise<Response> {
	const copies = await caches.open(COPIES);
	const answer = fetch(event.request).then(async (response) => {
		if (response.status >= 500) throw new Error('the server is not well');
		if (response.ok) {
			// This fails if the connection dropped halfway
			await response.clone().json();
			await keep(copies, event.request, response.clone());
		}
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

/** Changes something on the server, and in the copy too. Otherwise the old text might show up again. */
async function saved(request: Request): Promise<Response> {
	const response = await fetch(request);
	if (!response.ok) return response;
	const copies = await caches.open(COPIES);
	const copy = await copies.match(EVERYTHING);
	if (!copy) return response;

	const { recipes: before, ...rest }: Everything = await copy.json();
	const { pictures, versions, ...recipe }: Changed = await response.clone().json();
	const address = new URL(request.url).pathname;
	const recipes = before.filter(
		({ name }) => name !== recipe.name && address !== `${EVERYTHING}/${encodeURIComponent(name)}`
	);
	if (recipe.name) recipes.push(recipe as Stored);
	const { headers } = copy;
	await keep(
		copies,
		EVERYTHING,
		new Response(JSON.stringify({ ...rest, recipes, pictures, versions }), { headers })
	);
	return response;
}
