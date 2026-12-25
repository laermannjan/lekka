import { connect, createServer, type Socket } from 'node:net';

/**
 * The network between the browser and Lekka. It can be told to lose answers, as it happens in a kitchen
 * with bad reception: the server has done what it was asked, but nobody hears of it.
 */
let lost: RegExp | null = null;
const waiting = new Set<Socket>();

/** `requests` matches the first line of those that get no answer, such as "GET /api/recipes HTTP/1.1". */
export function lose(requests: RegExp | null) {
	lost = requests;
	for (const socket of waiting) socket.destroy();
	waiting.clear();
}

export const network = createServer((browser) => {
	const server = connect(4182, 'localhost');
	browser.on('data', (data) => {
		if (lost?.test(data.toString('latin1').split('\r\n')[0])) waiting.add(browser);
		server.write(data);
	});
	server.on('data', (data) => {
		if (!waiting.has(browser)) browser.write(data);
	});
	browser.on('close', () => server.destroy()).on('error', () => {});
	server.on('close', () => waiting.has(browser) || browser.destroy()).on('error', () => {});
});
