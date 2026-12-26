(async () => {
	const wait = (ms) => new Promise((r) => setTimeout(r, ms));
	const log = (m) => fetch('/probe-log?' + encodeURIComponent(m)).catch(() => {});
	const id = Math.random().toString(36).slice(2, 6);
	const original = console.error;
	console.error = (...all) => { log(`[${id}] CONSOLE ${all.map((e) => (e?.stack ? `${e.name}: ${e.message} @ ${e.stack.split('\n').slice(0, 2).join(' < ')}` : String(e))).join(' ').slice(0, 400)}`); original(...all); };
	addEventListener('error', (e) => log(`[${id}] ERROR ${e.message}`));
	addEventListener('unhandledrejection', (e) => log(`[${id}] REJECTED ${e.reason?.name} ${e.reason?.message}`));
	addEventListener('pageshow', (e) => log(`[${id}] pageshow persisted=${e.persisted}`));
	document.addEventListener('visibilitychange', () => log(`[${id}] ${document.visibilityState}`));
	navigator.serviceWorker?.addEventListener('controllerchange', () => log(`[${id}] controllerchange`));
	const button = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.getAttribute('aria-label') ?? b.textContent) && b.offsetParent);
	async function menu() {
		const more = button(/More about this recipe|Mehr zu diesem Rezept/);
		if (!more) return 'no menu here: ' + (document.body?.innerText ?? '').slice(0, 80).replace(/\s+/g, ' ');
		more.click(); await wait(300);
		return button(/^(Pictures|Bilder)$/) ? 'NEW' : 'old';
	}
	const state = async () => {
		const names = await caches.keys().catch((e) => ['caches: ' + e.message]);
		const r = await navigator.serviceWorker?.getRegistration();
		return `controller=${navigator.serviceWorker?.controller?.state} installing=${r?.installing?.state} waiting=${r?.waiting?.state} active=${r?.active?.state} caches=${names.join(',')}`;
	};
	log(`[${id}] start ${location.pathname} ${navigator.userAgent.match(/(OS [\d_]+|Chrome\/\d+|Version\/[\d.]+)/g)}`);
	await wait(2500);
	log(`[${id}] after 2.5 s: ${await menu()} | ${await state()}`);
	document.querySelector('dialog')?.close();
	await wait(4000);
	log(`[${id}] after 6.5 s: ${await menu()} | ${await state()}`);
	const want = await fetch('/probe-photo/list.jpg').then((r) => (r.ok ? r.text() : '')).catch(() => '');
	if (!want || sessionStorage.done || (await menu()) !== 'NEW') { document.querySelector('dialog')?.close(); return; }
	sessionStorage.done = 1;
	button(/^(Pictures|Bilder)$/)?.click(); await wait(400);
	const inputs = document.querySelectorAll('dialog input[type=file]');
	log(`[${id}] places for pictures: ${inputs.length}`);
	let place = 1;
	for (const name of want.trim().split('\n')) {
		const blob = await (await fetch('/probe-photo/' + name)).blob();
		const input = document.querySelectorAll('dialog input[type=file]')[place++];
		const files = new DataTransfer(); files.items.add(new File([blob], name, { type: blob.type }));
		input.files = files.files; input.dispatchEvent(new Event('change', { bubbles: true }));
		let said = ''; const begin = Date.now();
		while (!said && Date.now() - begin < 30000) { await wait(100); said = [...document.querySelectorAll('dialog [role=status]')].map((e) => e.innerText).join('').replace(/\s+/g, ' ').trim(); }
		log(`[${id}] ${name} (${(blob.size / 1e6).toFixed(1)} MB): "${said}" after ${((Date.now() - begin) / 1000).toFixed(1)} s, dialog open=${!!document.querySelector('dialog')?.open}`);
		await wait(1500);
		const img = document.querySelectorAll('dialog li')[place - 1]?.querySelector('img');
		log(`[${id}]    shown: ${img ? img.naturalWidth + 'x' + img.naturalHeight : 'nothing'}`);
		await wait(9000);
	}
	log(`[${id}] pictures done`);
})();
