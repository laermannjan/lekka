import { readFileSync } from 'node:fs';
import { connect, createServer, type Socket } from 'node:net';

/**
 * The network between the browser and Lekka. It can be told to lose answers, as it happens in a kitchen
 * with bad reception: the server has done what it was asked, but nobody hears of it.
 */
let lost: RegExp | null = null;
const waiting = new Set<Socket>();
/** Or to break off an answer after its first few words */
let broken: RegExp | null = null;
const breaking = new Set<Socket>();
/** Or to keep an answer to itself for a while */
let slow: RegExp | null = null;
const held = new Map<Socket, (string | Buffer)[]>();

/** `requests` matches the first line of those that get no answer, such as "GET /api/recipes HTTP/1.1". */
export function lose(requests: RegExp | null) {
	lost = requests;
	for (const socket of waiting) socket.destroy();
	waiting.clear();
}

export function cut(requests: RegExp | null) {
	broken = requests;
}

/** With null, everything that was held arrives. */
export function hold(requests: RegExp | null) {
	slow = requests;
	if (slow) return;
	for (const [browser, answer] of held) for (const data of answer) browser.write(data);
	held.clear();
}

/** Whether there is a newer Lekka. To a browser, that is a service worker with other contents. */
let newer = false;

export function release(another: boolean) {
	newer = another;
}

function newerWorker(): string {
	const script = `${readFileSync('build/client/service-worker.js', 'utf8')}\n// newer`;
	const head = [
		'HTTP/1.1 200 OK',
		'content-type: text/javascript',
		`content-length: ${Buffer.byteLength(script)}`
	];
	return `${head.join('\r\n')}\r\n\r\n${script}`;
}

export const network = createServer((browser) => {
	const server = connect(4182, 'localhost');
	browser.on('data', (data) => {
		const request = data.toString('latin1').split('\r\n')[0];
		if (newer && request.startsWith('GET /service-worker.js')) return browser.write(newerWorker());
		if (lost?.test(request)) waiting.add(browser);
		if (broken?.test(request)) breaking.add(browser);
		if (slow?.test(request)) held.set(browser, []);
		server.write(data);
	});
	server.on('data', (data) => {
		if (held.has(browser)) held.get(browser)!.push(data);
		else if (breaking.delete(browser)) {
			const words = data.indexOf('\r\n\r\n') + 14;
			browser.write(data.slice(0, words), () => browser.destroy());
		} else if (!waiting.has(browser)) browser.write(data);
	});
	browser.on('close', () => server.destroy()).on('error', () => {});
	server.on('close', () => waiting.has(browser) || browser.destroy()).on('error', () => {});
});
