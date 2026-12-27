(() => {
	const log = (m) => fetch('/probe-log?' + encodeURIComponent(m)).catch(() => {});
	addEventListener('error', (e) => log(`ERROR ${e.message}`));
	const R = Math.round;
	const state = () => {
		const v = visualViewport, d = [...document.querySelectorAll('.dock')].find((x) => x.getClientRects().length), r = d?.getBoundingClientRect(), a = document.activeElement;
		const low = document.querySelector('#low'), l = low?.getBoundingClientRect(), one = document.querySelector('#amount-0');
		return `y=${R(scrollY)} seen ${R(v.offsetTop)}..${R(v.offsetTop + v.height)} of ${innerHeight} | bar ${d?.id} ${r ? R(r.top) + '..' + R(r.bottom) : '-'} | focus ${a?.id || a?.tagName}` + (low ? ` | field "${low.value}" ${R(l.top)}..${R(l.bottom)}` : '') + (one ? ` | flour ${one.textContent}` : '') + ` | covered ${document.documentElement.style.getPropertyValue('--covered')}`;
	};
	let before = '', said = '';
	setInterval(() => { const now = state(); if (now === before && now !== said) { said = now; log(now); } before = now; }, 200);
})();
