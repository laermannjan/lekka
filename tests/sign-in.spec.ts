import { expect, test } from '@playwright/test';
import { cpSync, mkdirSync } from 'node:fs';
import { network } from './network.ts';

test.beforeAll(() => new Promise<void>((done) => network.listen(4180, done)));
test.afterAll(() => void network.close());

test('sign in', async ({ page }) => {
	mkdirSync('.test', { recursive: true });
	cpSync('tests/recipes', '.test', { recursive: true });
	const start = Date.now();
	const log: string[] = [];
	const say = (text: string) => log.push(`${String(Date.now() - start).padStart(5)}  ${text}`);
	page.on('request', (r) => r.isNavigationRequest() && say(`request  ${r.method()} ${r.url().slice(0, 90)}`));
	page.on('response', (r) => r.request().isNavigationRequest() && say(`response ${r.status()} ${r.url().slice(0, 90)}`));
	page.on('requestfailed', (r) => say(`failed   ${r.method()} ${r.url().slice(0, 90)} ${r.failure()?.errorText}`));
	page.on('framenavigated', (f) => say(`arrived  ${f.url().slice(0, 90)}`));
	page.on('domcontentloaded', () => say('content'));
	page.on('load', () => say('load'));
	try {
		await page.goto('/recipe/Erdkruste');
		say('--- goto done');
		const name = page.getByPlaceholder('Enter any login');
		await expect(name).toBeFocused();
		await name.fill('Jan');
		await page.getByPlaceholder('and password').fill('anything');
		say('--- filled');
		await page.getByRole('button', { name: 'Sign-in' }).click();
		say('--- clicked');
		await page.getByRole('button', { name: 'Continue' }).click({ timeout: 5000 });
	} catch (error) {
		say(`--- stuck at ${page.url()}`);
		const seen = await page
			.evaluate(() => ({
				ready: document.readyState,
				text: document.body?.innerText.replace(/\s+/g, ' ').slice(0, 200),
				fields: [...document.querySelectorAll('input')].map((x) => `${x.name}=${x.value} valid=${x.checkValidity()}`),
				active: document.activeElement?.outerHTML.slice(0, 80)
			}))
			.catch(String);
		console.log(`STUCK ${JSON.stringify(seen)}\n${log.join('\n')}\nEND`);
		throw error;
	}
});
