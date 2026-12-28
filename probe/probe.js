(() => {
	const log = (m) => fetch('/probe-log?' + encodeURIComponent(m)).catch(() => {});
	addEventListener('error', (e) => log(`ERROR ${e.message}`));
	const now = () => {
		const sure = document.getElementById('sure');
		return `PAGE   ${location.pathname}${location.hash} | asking ${!!sure && !sure.hidden} | amount field ${!!document.querySelector('.edit')} | ticks ${document.querySelectorAll('.done').length} | focus ${document.activeElement?.tagName}`;
	};
	let said = '';
	setInterval(() => { const n = now(); if (n !== said) { said = n; log(n); } }, 200);
})();
