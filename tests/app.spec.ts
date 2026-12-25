import { expect, test, type Page } from '@playwright/test';
import { SignJWT } from 'jose';
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const file = (name: string) => `.test/${name}.cook`;
const load = (name: string) => readFileSync(file(name), 'utf8');

test.beforeEach(() => {
	rmSync('.test', { recursive: true, force: true });
	cpSync('tests/recipes', '.test', { recursive: true });
});

async function signIn(page: Page, address = '/') {
	await page.goto(address);
	await page.getByPlaceholder('Enter any login').fill('Jan');
	await page.getByPlaceholder('and password').fill('anything');
	await page.getByRole('button', { name: 'Sign-in' }).click();
	await page.getByRole('button', { name: 'Continue' }).click();
}

const press = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).click();
const amount = (page: Page, food: string, amount: string) =>
	expect(
		page.getByRole('button', { name: `Change amount: ${food}, ${amount.replace(' ', '\u00a0')}` })
	).toBeVisible();

test('without signing in, nobody sees or changes a recipe', async ({ playwright, baseURL }) => {
	// Not even with a cookie that looks right but was not signed by Lekka
	const forged = await new SignJWT({ person: 'Jan' })
		.setProtectedHeader({ alg: 'HS256' })
		.sign(new TextEncoder().encode('guessed'));
	const extraHTTPHeaders = { cookie: `person=${forged}` };
	const request = await playwright.request.newContext({ baseURL, extraHTTPHeaders });
	const before = load('Erdkruste');
	const content = { data: { text: 'gone', seen: null } };

	expect((await request.get('/api/recipes')).status()).toBe(401);
	expect((await request.get('/api/pictures/Erdkruste.jpg')).status()).toBe(401);
	expect((await request.put('/api/recipes/Erdkruste', content)).status()).toBe(401);
	expect((await request.delete('/api/recipes/Erdkruste', content)).status()).toBe(401);
	expect(load('Erdkruste')).toBe(before);
});

test('from signing in to cooking without a connection', async ({ page, context }) => {
	await signIn(page, '/recipe/Erdkruste');
	await expect(
		page.getByText('Anstellgut (50 g) und Wasser (285 g; ca. 50 °C) in eine Schüssel geben und verrühren.')
	).toBeVisible();

	// 1000 g instead of 605 g of flour, and everything else follows
	await press(page, /Roggenvollkornmehl, 605/);
	await page.getByRole('textbox', { name: 'Amount' }).fill('1000');
	await press(page, 'Convert the whole recipe');
	await amount(page, 'Roggenvollkornmehl', '1000 g');
	await amount(page, 'Wasser', '884 g');

	const firstStep = page.getByRole('checkbox', { name: /Vorteig ansetzen/ });
	await firstStep.check();
	await press(page, 'Clear ticks');
	await expect(firstStep).not.toBeChecked();
	await press(page, 'Undo');

	await page.evaluate(() => navigator.serviceWorker.ready);
	await page.reload();
	await context.setOffline(true);
	await page.reload();

	await expect(page.getByText('No connection')).toBeVisible();
	await expect(firstStep).toBeChecked();
	await press(page, 'Reset');
	await amount(page, 'Roggenvollkornmehl', '605 g');

	// A recipe that was never opened is there as well
	await page.getByRole('link', { name: '‹ Recipes' }).click();
	await page.getByRole('searchbox').fill('quark');
	await page.getByRole('link', { name: /Roggenquarkbrot/ }).click();
	await expect(page.getByRole('heading', { name: 'Brühstück ansetzen' })).toBeVisible();
});

test('changing the amounts of a recipe for good, and taking it back', async ({ page }) => {
	const original = load('Pfannkuchen');
	await signIn(page, '/recipe/Pfannkuchen');

	// Shown for one and a half times as many, and then written that way
	await press(page, '4 Portionen');
	await page.getByRole('textbox', { name: 'Amount' }).fill('6');
	await press(page, 'Convert the amounts');
	await press(page, 'Save as standard');
	await expect(page.getByText('Now written for 6 Portionen')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Reset' })).toBeHidden();
	expect(load('Pfannkuchen')).toContain('servings: 6');
	expect(load('Pfannkuchen')).toContain('@Milch{375%ml}');

	await press(page, 'Undo');
	await expect(page.getByRole('button', { name: 'Reset' })).toBeVisible();
	expect(load('Pfannkuchen')).toBe(original);

	// One food only, while the recipe is still shown larger than it is written
	await press(page, /Milch, 375/);
	await page.getByRole('textbox', { name: 'Amount' }).fill('0.3');
	await page.getByRole('combobox', { name: 'Unit' }).selectOption('l');
	await press(page, 'from – to');
	await page.getByRole('textbox', { name: 'Amount up to' }).fill('0.6');
	await press(page, 'Change only Milch');
	await amount(page, 'Milch', '0.3–0.6 l');
	expect(load('Pfannkuchen')).toBe(original.replace(/@Milch\{.*?\}/, '@Milch{0.2-0.4%l}'));
});

test('two people change the same recipe', async ({ page }) => {
	await signIn(page, '/recipe/Kartoffelsuppe/edit');
	const editor = page.getByRole('textbox', { name: 'Recipe as text' });
	const mine = (await editor.inputValue()).replace('Kartoffelsuppe', 'Meine Suppe');
	await editor.fill(mine);

	writeFileSync(file('Kartoffelsuppe'), 'From somebody else.\n');
	await press(page, 'Save');
	await expect(page.getByText('Somebody else has changed this recipe')).toBeVisible();
	expect(load('Kartoffelsuppe')).toBe('From somebody else.\n');

	await press(page, 'Keep my version');
	await press(page, 'Save');
	await expect(page.getByRole('heading', { name: 'Meine Suppe' })).toBeVisible();
	expect(load('Kartoffelsuppe')).toBe(mine);
});

test('writing, losing and getting back a recipe', async ({ page }) => {
	await signIn(page, '/new?title=Lentil/Curry');
	const editor = page.getByRole('textbox', { name: 'Recipe as text' });
	await editor.press('Control+End');
	await editor.pressSequentially('200 g lentils');
	for (let i = 0; i < '200 g lentils'.length; i++) await editor.press('Shift+ArrowLeft');
	await press(page, 'Ingredient');
	await editor.pressSequentially(' cook.');

	// The phone closes the app before anything was saved
	await page.reload();
	await expect(editor).toHaveValue(/== First step ==\n\n@lentils\{200%g\} cook\.$/);
	await press(page, 'Save');
	await amount(page, 'lentils', '200 g');
	expect(existsSync(file('Lentil Curry'))).toBe(true);

	await press(page, 'More about this recipe');
	await press(page, 'Delete');
	await expect(page.getByRole('link', { name: /Erdkruste/ })).toBeVisible();
	expect(existsSync(file('Lentil Curry'))).toBe(false);

	await press(page, 'Undo');
	await expect(page.getByRole('link', { name: /Lentil/ })).toBeVisible();
	expect(load('Lentil Curry')).toContain('@lentils{200%g} cook.');
});

test.describe('on a phone that is set to German', () => {
	test.use({ locale: 'de-DE' });

	test('Lekka speaks German', async ({ page }) => {
		await signIn(page, '/recipe/Roggenquarkbrot');
		await expect(page.getByRole('heading', { name: 'Zubereitung' })).toBeVisible();
	});
});
