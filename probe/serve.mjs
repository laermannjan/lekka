import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
const here = new URL('.', import.meta.url).pathname, type = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', jpg: 'image/jpeg' };
// The prototype is shown inside a frame, like in the Claude app
const frame = (v, hash) => `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><script src="/probe.js"></script><style>html,body{margin:0;height:100%}iframe{display:block;border:0;width:100%;height:100%}</style></head><body><iframe src="/${v}/#${hash}" sandbox="allow-scripts allow-same-origin allow-forms"></iframe></body></html>`;
createServer((q, r) => {
	const [path, query = ''] = q.url.split('?');
	if (path === '/probe-log') { console.log(`${new Date().toISOString().slice(11, 21)}  ${decodeURIComponent(query)}`); return r.writeHead(204).end(); }
	try {
		if (path.startsWith('/frame/')) return r.writeHead(200, { 'content-type': type.html }).end(frame(path.slice(7), query));
		const file = path === '/probe.js' ? here + 'probe.js' : here + '../site' + (path.endsWith('/') ? path + 'index.html' : path);
		let body = readFileSync(file);
		if (file.endsWith('.html')) body = String(body).replace('<head>', '<head><script src="/probe.js"></script>');
		r.writeHead(200, { 'content-type': type[file.split('.').pop()], 'cache-control': 'no-store' }).end(body);
	} catch { r.writeHead(404).end(); }
}).listen(5010, () => console.log('serving'));
