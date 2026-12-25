/** Keeps the screen on until the returned function is called. */
export function keepAwake(): () => void {
	let lock: WakeLockSentinel | undefined;
	let over = false;

	// The system takes the lock away whenever the app is in the background
	const ask = async () => {
		if (over || document.visibilityState !== 'visible') return;
		lock = await navigator.wakeLock?.request('screen').catch(() => undefined);
		if (over) await lock?.release();
	};
	document.addEventListener('visibilitychange', ask);
	ask();

	return () => {
		over = true;
		document.removeEventListener('visibilitychange', ask);
		lock?.release();
	};
}
