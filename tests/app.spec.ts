import { expect, test, type Page } from '@playwright/test';
import { SignJWT } from 'jose';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { lose, network } from './network.ts';

const file = (name: string) => `.test/${name}.cook`;
const load = (name: string) => readFileSync(file(name), 'utf8');

test.beforeAll(() => new Promise<void>((done) => network.listen(4180, done)));
test.afterAll(() => void network.close());
test.beforeEach(() => {
	lose(null);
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
const text = (page: Page) => page.getByRole('textbox', { name: 'Recipe as text' });
/** What a phone does when somebody unlocks it */
const lookAgain = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
/** Lekka has everything it needs without a connection. */
const copied = (page: Page) =>
	expect.poll(() => page.evaluate(async () => !!(await caches.match('/api/recipes')))).toBe(true);

test('without signing in, nobody sees or changes a recipe', async ({ playwright, baseURL }) => {
	// Not even with a cookie that looks right but was not signed by Lekka
	const forged = await new SignJWT({ person: 'Jan' })
		.setProtectedHeader({ alg: 'HS256' })
		.sign(new TextEncoder().encode('guessed'));
	const extraHTTPHeaders = { cookie: `person=${forged}` };
	const request = await playwright.request.newContext({ baseURL, extraHTTPHeaders });
	const before = load('Erdkruste');
	const content = { data: { text: 'gone', seen: null } };

	// The second address is the first one, written oddly
	for (const api of ['/api', '/%61pi']) {
		expect((await request.get(`${api}/recipes`)).status()).toBe(401);
		expect((await request.get(`${api}/pictures/Erdkruste.jpg`)).status()).toBe(401);
		expect((await request.put(`${api}/recipes/Erdkruste`, content)).status()).toBe(401);
		expect((await request.delete(`${api}/recipes/Erdkruste`, content)).status()).toBe(401);
	}
	expect(load('Erdkruste')).toBe(before);
});

test('where no login is set up, everybody is in', async ({ page }) => {
	await page.goto('http://localhost:4183/recipe/Pfannkuchen');
	await press(page, /Milch, 250/);
	await page.getByRole('textbox', { name: 'Amount' }).fill('300');
	await press(page, 'Change only Milch');
	await amount(page, 'Milch', '300 ml');
	expect(load('Pfannkuchen')).toContain('@Milch{300%ml}');

	await page.goto('http://localhost:4183/settings');
	await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Sign out' })).toBeHidden();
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

	await copied(page);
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
	const editor = text(page);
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
	const editor = text(page);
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

test('nothing that was typed gets lost', async ({ page }) => {
	// While somebody writes, somebody else deletes the recipe
	await signIn(page, '/recipe/Kartoffelsuppe/edit');
	const mine = (await text(page).inputValue()).replace('Kartoffelsuppe', 'Meine Suppe');
	await text(page).fill(mine);
	rmSync(file('Kartoffelsuppe'));
	await page.reload();
	await expect(text(page)).toHaveValue(mine);
	await press(page, 'Save');
	await expect(page.getByText('This recipe was deleted in the meantime.')).toBeVisible();
	await press(page, 'Save');
	await expect(page.getByRole('heading', { name: 'Meine Suppe' })).toBeVisible();
	expect(load('Meine Suppe')).toBe(mine);

	// A new recipe is not finished yet when another one is pasted into the list
	await page.goto('/new?title=Unfinished');
	await text(page).press('Control+End');
	await text(page).pressSequentially('Cook.');
	await page.goto('/');
	await page.getByRole('searchbox').evaluate((search) => {
		const clipboardData = new DataTransfer();
		clipboardData.setData('text/plain', 'title: Pasted\n\nBake.');
		search.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
	});
	await expect(text(page)).toHaveValue(/Bake/);
	await press(page, 'Undo');
	await expect(text(page)).toHaveValue(/Unfinished[^]*Cook\.$/);

	// It gets saved, but the app is closed before it hears of that. Saving again is no conflict.
	lose(/^PUT/);
	await press(page, 'Save');
	await expect(text(page)).not.toBeEditable();
	await expect.poll(() => existsSync(file('Unfinished'))).toBe(true);
	lose(null);
	await page.reload();
	await press(page, 'Save');
	await expect(page.getByRole('heading', { name: 'Unfinished' })).toBeVisible();
});

test('two phones show the same recipe', async ({ page: mine, context, browser }) => {
	await signIn(mine, '/recipe/Pfannkuchen');
	const cookies = await context.cookies();
	const theirs = await (await browser.newContext({ storageState: { cookies, origins: [] } })).newPage();
	await theirs.goto('/recipe/Pfannkuchen');
	await copied(theirs);

	// Both cook for six, and one of them makes that the standard. The other one still cooks for six.
	for (const page of [mine, theirs]) {
		await press(page, /^More$/);
		await press(page, /^More$/);
		await amount(page, 'Milch', '375 ml');
	}
	await press(theirs, 'Save as standard');
	await expect(theirs.getByText('Now written for 6 Portionen')).toBeVisible();
	await lookAgain(mine);
	await expect(mine.getByRole('button', { name: 'Reset' })).toBeHidden();
	await expect(mine.getByRole('button', { name: '6 Portionen' })).toBeVisible();
	await amount(mine, 'Milch', '375 ml');

	// An amount that has been open for a while does not replace a newer one
	await press(mine, /Milch, 375/);
	await press(theirs, /Milch, 375/);
	await theirs.getByRole('textbox', { name: 'Amount' }).fill('400');
	await press(theirs, 'Change only Milch');
	await amount(theirs, 'Milch', '400 ml');
	await lookAgain(mine);
	await amount(mine, 'Milch', '400 ml');
	await mine.getByRole('textbox', { name: 'Amount' }).fill('500');
	await press(mine, 'Change only Milch');
	await expect(mine.getByText('Not changed.')).toBeVisible();
	expect(load('Pfannkuchen')).toContain('@Milch{400%ml}');
});

test('what is saved stays on the screen, and a stuck network keeps nobody waiting', async ({ page }) => {
	await signIn(page, '/recipe/Pfannkuchen');
	await copied(page);

	lose(/^GET/);
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Pfannkuchen', level: 1 })).toBeVisible({ timeout: 2000 });
	await press(page, /Milch, 250/);
	await page.getByRole('textbox', { name: 'Amount' }).fill('300');
	await press(page, 'Change only Milch');
	await expect(page.getByText('No connection')).toBeVisible({ timeout: 10_000 });
	await amount(page, 'Milch', '300 ml');
	expect(load('Pfannkuchen')).toContain('@Milch{300%ml}');
});

test('taking something back works as soon as there is a connection', async ({ page, context }) => {
	const original = load('Pfannkuchen');
	await signIn(page, '/recipe/Pfannkuchen');
	await copied(page);
	await press(page, 'More about this recipe');
	await press(page, 'Delete');
	await expect(page.getByText('Pfannkuchen deleted')).toBeVisible();

	await context.setOffline(true);
	await press(page, 'Undo');
	await expect(page.getByText('Not taken back yet.')).toBeVisible();
	await context.setOffline(false);
	await press(page, 'Undo');
	await expect(page.getByRole('link', { name: /Pfannkuchen/ })).toBeVisible();
	expect(load('Pfannkuchen')).toBe(original);
});

test('ticks and amounts last for 60 hours', async ({ page }) => {
	await signIn(page, '/recipe/Pfannkuchen');
	const start = Date.now();
	const after = (hours: number) => page.clock.setSystemTime(start + hours * 60 * 60 * 1000);
	const step = page.getByRole('checkbox', { name: /Teig/ }).first();
	await press(page, /^More$/);
	await step.check();

	// Opening the recipe starts the 60 hours again
	for (const hours of [50, 100]) {
		await after(hours);
		await page.reload();
		await expect(step).toBeChecked();
		await expect(page.getByRole('button', { name: '5 Portionen' })).toBeVisible();
	}
	await after(161);
	await page.goto('/');
	await expect(page.getByRole('link', { name: /Pfannkuchen/ })).not.toContainText('done');
	await page.goto('/recipe/Pfannkuchen');
	await expect(step).not.toBeChecked();
	await expect(page.getByRole('button', { name: '4 Portionen' })).toBeVisible();
});

test('signing out leaves no recipes behind', async ({ page }) => {
	await signIn(page, '/settings');
	await copied(page);
	await press(page, 'Sign out');
	await expect(page.getByRole('heading', { name: 'Signed out' })).toBeVisible();
	expect((await page.request.get('/api/recipes')).status()).toBe(401);
	expect(await page.evaluate(async () => !!(await caches.match('/api/recipes')))).toBe(false);
});

test('odd files and long names', async ({ page }) => {
	mkdirSync('.test/Folder.cook');
	writeFileSync(file('Long'), '---\ntitle: Zwetschgenstreuselkuchen\n---\n@Zwetschgen{1.25%kg} backen.\n');
	await signIn(page);
	await expect(page.getByText('These files cannot be read: Folder.cook')).toBeVisible();

	await page.getByRole('link', { name: /Zwetschgenstreuselkuchen/ }).click();
	const title = page.getByRole('heading', { name: 'Zwetschgenstreuselkuchen' });
	expect(await title.evaluate((h1) => h1.scrollWidth <= h1.clientWidth)).toBe(true);

	// A tap between two buttons is not a tap beside the sheet
	await press(page, /Zwetschgen, 1.25/);
	const sheet = page.getByRole('dialog', { name: 'Zwetschgen' });
	const { x, y, width } = (await sheet.boundingBox())!;
	await page.mouse.click(x + 6, y + 100);
	await expect(sheet).toBeVisible();
	await page.mouse.click(x + width / 2, y - 30);
	await expect(sheet).toBeHidden();
});

test.describe('on a phone that is set to German', () => {
	test.use({ locale: 'de-DE' });

	test('Lekka speaks German', async ({ page }) => {
		await signIn(page, '/recipe/Roggenquarkbrot');
		await expect(page.getByRole('heading', { name: 'Zubereitung' })).toBeVisible();
	});
});
