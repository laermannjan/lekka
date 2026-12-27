import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
const here = new URL('.', import.meta.url).pathname, type = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', jpg: 'image/jpeg' };
createServer((q, r) => {
	const [path, query = ''] = q.url.split('?');
	if (path === '/probe-log') { console.log(`${new Date().toISOString().slice(11, 21)}  PAGE  ${decodeURIComponent(query)}`); return r.writeHead(204).end(); }
	try {
		const file = path === '/probe.js' ? here + 'probe.js' : here + '../site/' + (path.slice(1) || 'index.html');
		let body = readFileSync(file);
		if (file.endsWith('.html')) body = String(body).replace('<head>', '<head><script src="/probe.js"></script>');
		r.writeHead(200, { 'content-type': type[file.split('.').pop()], 'cache-control': 'no-store' }).end(body);
	} catch { r.writeHead(404).end(); }
}).listen(5010, () => console.log('serving'));
