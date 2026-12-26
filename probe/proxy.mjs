// Between Safari and Lekka: puts a probe into the page and writes down what is asked for
import { createServer, request } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const started = Date.now();
const { LISTEN, TARGET, NAME } = process.env;
const say = (text) => console.log(`${NAME} ${((Date.now() - started) / 1000).toFixed(1).padStart(6)}  ${text}`);
createServer((q, r) => {
	const [path, query = ''] = q.url.split('?');
	if (path === '/probe-log') { say(`PAGE  ${decodeURIComponent(query)}`); r.writeHead(204).end(); return; }
	if (path === '/probe.js') { r.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }).end(readFileSync(here + 'probe.js')); return; }
	if (path.startsWith('/probe-photo/')) {
		const file = here + path.split('/').pop();
		if (!existsSync(file)) { r.writeHead(404).end(); return; }
		r.writeHead(200, { 'content-type': file.endsWith('heic') ? 'image/heic' : 'image/jpeg', 'cache-control': 'no-store' }).end(readFileSync(file)); return;
	}
	const headers = { ...q.headers }; delete headers['accept-encoding'];
	const o = request({ port: Number(TARGET), path: q.url, method: q.method, headers }, (a) => {
		const html = String(a.headers['content-type']).startsWith('text/html');
		if (!path.startsWith('/_app/immutable')) say(`      ${q.method} ${q.url} ${a.statusCode} (sent ${q.headers['content-length'] ?? '-'})`);
		else if (a.statusCode >= 400) say(`      ${q.method} ${q.url} ${a.statusCode}  <-- missing`);
		if (!html) { r.writeHead(a.statusCode, a.headers); a.pipe(r); return; }
		const parts = []; a.on('data', (d) => parts.push(d)); a.on('end', () => {
			const h = { ...a.headers }; delete h['content-length']; delete h.etag;
			r.writeHead(a.statusCode, h).end(Buffer.concat(parts).toString().replace('<head>', '<head><script src="/probe.js"></script>'));
		});
	});
	o.on('error', (e) => { say(`      ${q.method} ${q.url} no server: ${e.message}`); r.writeHead(502).end(); });
	q.pipe(o);
}).listen(Number(LISTEN), () => say('proxy ready'));
