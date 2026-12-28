(() => {
	const log = (m) => fetch('/probe-log?' + encodeURIComponent(m)).catch(() => {});
	addEventListener('error', (e) => log(`ERROR ${e.message}`)); addEventListener('unhandledrejection', (e) => log(`ERROR ${e.reason}`));
	const now = () => `PAGE   ${location.port}${decodeURIComponent(location.pathname)} | asking ${!!document.querySelector('.sure')} | amount field ${!!document.querySelector('.edit')} | ticks ${document.querySelectorAll('.done').length} | says ${document.querySelector('div[role=status]')?.textContent.trim().slice(0, 60)} | inside ${Math.round(document.querySelector('.roll')?.scrollTop ?? 0)}`;
	let said = '';
	setInterval(() => { const n = now(); if (n !== said) { said = n; log(n); } }, 200);
})();
