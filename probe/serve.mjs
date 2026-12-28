import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const T = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', jpg: 'image/jpeg' };
createServer((q, r) => {
	let [path, query = ''] = q.url.split('?');
	if (path === '/probe-log') { console.log(`${new Date().toISOString().slice(11, 21)}  ${decodeURIComponent(query)}`); return r.writeHead(204).end(); }
	if (path.endsWith('/')) path += 'index.html';
	try {
		let body = readFileSync(path === '/probe.js' ? here + 'probe.js' : `${here}../site${path}`);
		if (path.endsWith('.html')) body = String(body).replace('<head>', '<head><script src="/probe.js"></script>');
		r.writeHead(200, { 'content-type': T[path.split('.').pop()], 'cache-control': 'no-store' }).end(body);
	} catch { r.writeHead(404).end(); }
}).listen(5010, () => console.log('serving'));
