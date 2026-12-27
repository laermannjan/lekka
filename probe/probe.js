(() => {
	const log = (m) => fetch('/probe-log?' + encodeURIComponent(m)).catch(() => {});
	addEventListener('error', (e) => log(`ERROR ${e.message}`)); addEventListener('unhandledrejection', (e) => log(`ERROR ${e.reason}`));
	const R = Math.round, box = (x) => { const r = x?.getBoundingClientRect(); return r && r.height ? `${R(r.top)}..${R(r.bottom)}` : '-'; };
	const now = () => {
		const v = visualViewport, a = document.activeElement, roll = document.querySelector('.roll, .list');
		return `PAGE   ${location.pathname} y=${R(scrollY)} seen ${R(v.offsetTop)}+${R(v.height)} of ${innerHeight} | inside ${R(roll?.scrollTop ?? 0)} | dock ${box(document.querySelector('.dock'))} save ${box(document.querySelector('.save'))} | focus ${a?.tagName} ${box(a)} ${(a?.value ?? '').slice(-20).replace(/\s/g, ' ')}`;
	};
	let before = '', said = '';
	setInterval(() => { const n = now(); if (n === before && n !== said) { said = n; log(n); } before = n; }, 200);
})();
