(() => {
	const log = (m) => fetch('/probe-log?' + encodeURIComponent(m)).catch(() => {});
	addEventListener('error', (e) => log(`ERROR ${e.message}`));
	const R = Math.round, box = (x) => { const r = x?.getBoundingClientRect(); return r && r.height ? `${R(r.top)}..${R(r.bottom)}` : '-'; };
	const view = () => `y=${R(scrollY)} seen ${R(visualViewport.offsetTop)}+${R(visualViewport.height)} of ${innerHeight}`;
	const outer = () => 'FRAME  ' + view();
	const inner = () => {
		const d = [...document.querySelectorAll('.dock')].map((x) => x.id + ' ' + box(x)).filter((x) => !x.endsWith('-')), roll = [...document.querySelectorAll('.roll')].find((x) => x.clientHeight), t = document.querySelector('#text');
		return `PAGE   ${view()} | inside ${R(roll?.scrollTop ?? 0)} | bars ${d.join(', ') || '-'} | focus ${document.activeElement?.id || '-'} ${box(document.activeElement)}` + (document.querySelector('#figures')?.clientHeight ? ` | list at ${R(document.querySelector('#figures').scrollTop)} save ${box(document.querySelector('#store'))} value ${document.activeElement?.value}` : '') + (t?.clientHeight ? ` | save ${box(document.querySelector('#store'))} caret ${t.selectionStart} of ${t.value.length} at ${R(t.scrollTop)}` : '');
	};
	let before = '', said = '';
	setInterval(() => { const now = document.querySelector('iframe') ? outer() : inner(); if (now === before && now !== said) { said = now; log(now); } before = now; }, 200);
})();
