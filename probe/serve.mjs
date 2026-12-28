import { createServer, request } from 'node:http';
import { readFileSync } from 'node:fs';
// Lekka before and after runs on 4190 and 4191. This stands in front of it and adds the probe to every page.
const here = new URL('.', import.meta.url).pathname;
for (const [port, app] of [[5010, 4190], [5011, 4191]]) createServer((q, r) => {
	const [path, query = ''] = q.url.split('?');
	if (path === '/probe-log') { console.log(`${new Date().toISOString().slice(11, 21)}  ${decodeURIComponent(query)}`); return r.writeHead(204).end(); }
	if (path === '/probe.js') return r.writeHead(200, { 'content-type': 'text/javascript' }).end(readFileSync(here + 'probe.js'));
	const { 'accept-encoding': _, ...headers } = q.headers;
	q.pipe(request({ port: app, path: q.url, method: q.method, headers }, (a) => {
		if (!a.headers['content-type']?.startsWith('text/html')) return r.writeHead(a.statusCode, a.headers), a.pipe(r);
		let body = ''; a.on('data', (d) => (body += d)).on('end', () => {
			const { 'content-length': _, etag: __, ...rest } = a.headers;
			r.writeHead(a.statusCode, rest).end(body.replace('<head>', '<head><script src="/probe.js"></script>'));
		});
	}));
}).listen(port, () => console.log('serving'));
