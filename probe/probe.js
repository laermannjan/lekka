(() => {
	const log = (m) => fetch('/probe-log?' + encodeURIComponent(m)).catch(() => {});
	addEventListener('error', (e) => log(`ERROR ${e.message}`));
	const name = (n) => n?.nodeType === 1 ? n.tagName.toLowerCase() + (n.id ? '#' + n.id : n.className?.baseVal === undefined && n.className ? '.' + String(n.className).split(' ')[0] : '') : String(n?.nodeName);
	for (const type of ['touchstart', 'touchcancel', 'click']) addEventListener(type, (e) => {
		const t = e.changedTouches?.[0] ?? e;
		log(`EVENT  ${type} ${name(e.target)} at ${Math.round(t.clientX)},${Math.round(t.clientY)}`);
	}, { capture: true, passive: true });
	const now = () => {
		const sure = document.getElementById('sure');
		return `PAGE   ${location.pathname} | asking ${!!sure && !sure.hidden} | amount field ${!!document.querySelector('.edit')} | ticks ${document.querySelectorAll('.done').length} | inside ${Math.round(document.querySelector('#book .roll')?.scrollTop ?? 0)}`;
	};
	let said = '';
	setInterval(() => { const n = now(); if (n !== said) { said = n; log(n); } }, 100);
})();
