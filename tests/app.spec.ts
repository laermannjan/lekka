import { expect, test, type Locator, type Page } from '@playwright/test';
import { SignJWT } from 'jose';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cut, hold, lose, network, release } from './network.ts';

const file = (name: string) => `.test/${name}.cook`;
const load = (name: string) => readFileSync(file(name), 'utf8');

test.beforeAll(() => new Promise<void>((done) => network.listen(4180, done)));
test.afterAll(() => void network.close());
test.beforeEach(() => {
	lose(null);
	cut(null);
	hold(null);
	release(false);
	rmSync('.test', { recursive: true, force: true });
	cpSync('tests/recipes', '.test', { recursive: true });
});

async function signIn(page: Page, address = '/') {
	await page.goto(address);
	const name = page.getByPlaceholder('Enter any login');
	// The page gives this field the focus by itself. If that came later, the password would end up in it.
	await expect(name).toBeFocused();
	await name.fill('Jan');
	await page.getByPlaceholder('and password').fill('anything');
	await page.getByRole('button', { name: 'Sign-in' }).click();
	await page.getByRole('button', { name: 'Continue' }).click();
}

const press = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).click();
const amount = (page: Page, food: string, amount: string) =>
	expect(
		page.getByRole('button', { name: `Change amount: ${food}, ${amount.replace(' ', '\u00a0')}` })
	).toBeVisible();
const follow = (page: Page, name: string | RegExp) => page.getByRole('link', { name }).click();
/** The field of an amount, one of several if several steps use that food */
const field = (page: Page, food: string) => page.getByRole('textbox', { name: food, exact: true });
const portions = (page: Page) => page.locator('output');
const remove = async (page: Page) => {
	await press(page, 'Delete recipe');
	await press(page, 'Really delete');
};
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
		for (const address of [`${api}/recipes/Erdkruste`, `${api}/pictures/Erdkruste.jpg`]) {
			expect((await request.put(address, content)).status()).toBe(401);
			expect((await request.delete(address, content)).status()).toBe(401);
		}
		expect((await request.get(`${api}/versions`)).status()).toBe(401);
		expect((await request.get(`${api}/versions/Erdkruste/1-a/Erdkruste.jpg`)).status()).toBe(401);
		expect((await request.post(`${api}/versions/Erdkruste/1-a`, content)).status()).toBe(401);
	}
	expect(load('Erdkruste')).toBe(before);
	expect(existsSync('.test/Erdkruste.jpg')).toBe(true);
});

test('where no login is set up, everybody is in', async ({ page }) => {
	await page.goto('http://localhost:4183/recipe/Pfannkuchen/edit');
	await field(page, 'Milch').fill('300');
	await press(page, 'Save');
	await amount(page, 'Milch', '300 ml');
	expect(load('Pfannkuchen')).toContain('@Milch{300%ml}');

	await page.goto('http://localhost:4183/settings');
	await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Sign out' })).toBeHidden();
});

test('from signing in to cooking without a connection', async ({ page, context }) => {
	await signIn(page, '/recipe/Erdkruste');
	await expect(
		page.getByText('50 g Anstellgut und 285 g Wasser (ca. 50 °C) in eine Schüssel geben und verrühren.')
	).toBeVisible();

	// 1000 g instead of 605 g of flour, and everything else follows
	await press(page, /Roggenvollkornmehl, 605/);
	await field(page, 'Amount').fill('1000');
	await press(page, 'Convert');
	await amount(page, 'Roggenvollkornmehl', '1000 g');
	await amount(page, 'Wasser', '884 g');
	await expect(page.getByText('83 g Anstellgut und 471 g Wasser')).toBeVisible();

	const firstStep = page.getByRole('checkbox', { name: /Vorteig ansetzen/ });
	await firstStep.check();
	await press(page, 'Clear ticks');
	await expect(firstStep).not.toBeChecked();
	await firstStep.check();

	await copied(page);
	await context.setOffline(true);
	await page.reload();

	await expect(page.getByText('No connection')).toBeVisible();
	await expect(firstStep).toBeChecked();
	await press(page, 'Reset');
	await amount(page, 'Roggenvollkornmehl', '605 g');

	// A recipe that was never opened is there as well
	await follow(page, 'Recipes');
	await page.getByRole('searchbox').fill('quark');
	await page.getByRole('link', { name: /Roggenquarkbrot/ }).click();
	await expect(page.getByRole('heading', { name: 'Brühstück ansetzen' })).toBeVisible();
});

test('cooking another amount, and making it the standard', async ({ page }) => {
	const original = load('Pfannkuchen');
	await signIn(page, '/recipe/Pfannkuchen');

	for (const count of ['5', '6']) {
		await press(page, /^More$/);
		await expect(portions(page)).toHaveText(count);
	}
	await press(page, 'Set as standard');
	await expect(page.getByText('Saved as the standard')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Reset' })).toBeHidden();
	expect(load('Pfannkuchen')).toContain('servings: 6');
	expect(load('Pfannkuchen')).toContain('@Milch{375%ml}');

	await press(page, 'Undo');
	await expect(page.getByRole('button', { name: 'Reset' })).toBeVisible();
	expect(load('Pfannkuchen')).toBe(original);

	// Whoever taps beside an amount did not mean it, nor to tick off what is there
	await press(page, /Milch, 375/);
	await field(page, 'Amount').fill('1000');
	await page.getByRole('list', { name: 'Ingredients' }).getByText('Mehl').click();
	await amount(page, 'Milch', '375 ml');
	await expect(page.getByRole('checkbox', { name: 'Mehl' })).not.toBeChecked();

	await press(page, /Milch, 375/);
	await field(page, 'Amount').fill('nothing');
	await expect(page.getByRole('button', { name: 'Convert' })).toBeDisabled();
	await field(page, 'Amount').fill('500');
	await field(page, 'Amount').press('Enter');
	await expect(portions(page)).toHaveText('8');
});

test('one number instead of a range', async ({ page }) => {
	const original = load('Roggenquarkbrot');
	await signIn(page, '/recipe/Roggenquarkbrot');
	const reset = page.getByRole('button', { name: 'Reset' });
	const enter = async (shown: string, typed: string) => {
		await press(page, new RegExp(`Wasser, ${shown}`));
		await expect(field(page, 'Amount')).toHaveValue(shown);
		const button = page.getByRole('button', { name: 'Convert' });
		const before = await button.boundingBox();
		await field(page, 'Amount').fill(typed);
		expect(await button.boundingBox()).toEqual(before);
		await press(page, 'Convert');
	};

	// The recipe allows for that, so nothing else changes
	await enter('580–600', '590');
	await amount(page, 'Wasser', '590 g');
	await expect(page.getByText('50 g Wasser (30 °C) nach Konsistenz')).toBeVisible();
	await amount(page, 'Roggenvollkornmehl', '300 g');
	await press(page, 'Set as standard');
	await expect(page.getByText('Saved as the standard')).toBeVisible();
	await expect(reset).toBeHidden();
	expect(load('Roggenquarkbrot')).toBe(original.replace('{40-60%g}', '{50%g}'));
	await press(page, 'Undo');
	await expect(reset).toBeVisible();
	await amount(page, 'Wasser', '590 g');
	expect(load('Roggenquarkbrot')).toBe(original);

	// More than that takes more of everything
	await enter('590', '700');
	await amount(page, 'Wasser', '700 g');
	await amount(page, 'Roggenvollkornmehl', '350 g');
	await page.reload();
	await amount(page, 'Wasser', '700 g');
	await press(page, 'Reset');
	await amount(page, 'Wasser', '580–600 g');
	await expect(reset).toBeHidden();
});

test('changing single amounts of a recipe, while nothing else follows', async ({ page }) => {
	const original = load('Roggenquarkbrot');
	await signIn(page, '/recipe/Roggenquarkbrot');
	await press(page, /^More$/);
	await follow(page, 'Edit');
	await expect(page.getByText('These are the saved amounts')).toBeVisible();

	// Salt is used in two steps, and the water of the last one is a range
	await expect(field(page, 'Salz').nth(1)).toHaveValue('7');
	await field(page, 'Salz').nth(1).fill('');
	await expect(field(page, 'Wasser').nth(2)).toHaveValue('40–60');
	await field(page, 'Wasser').nth(2).fill('40-80');
	await field(page, 'Makes').fill('2');
	await field(page, 'Makes').blur();

	// The empty field keeps what is saved, and takes nothing away from the others
	const save = page.getByRole('button', { name: 'Save' });
	await expect(save).toBeDisabled();
	await press(page, /^Text$/);
	await expect(save).toBeEnabled();
	await press(page, 'Amounts');
	await expect(field(page, 'Wasser').nth(2)).toHaveValue('40–80');
	await expect(field(page, 'Salz').nth(1)).toHaveValue('7');
	await field(page, 'Salz').nth(1).fill('9');
	await field(page, 'Salz').nth(1).blur();

	const changed = original
		.replace('servings: 1', 'servings: 2')
		.replace('@Salz{7%g}', '@Salz{9%g}')
		.replace('@Wasser{40-60%g}', '@Wasser{40-80%g}');
	await press(page, /^Text$/);
	await expect(text(page)).toHaveValue(changed);
	await press(page, 'Amounts');
	await expect(field(page, 'Salz').nth(1)).toHaveValue('9');
	await press(page, 'Save');
	await expect(page.getByText(/^Saved/)).toBeVisible();
	expect(load('Roggenquarkbrot')).toBe(changed);
	await press(page, 'Undo');
	await expect.poll(() => load('Roggenquarkbrot')).toBe(original);
});

test('a keyboard on the screen covers neither the field nor the button to save', async ({ page }) => {
	const middle = async (part: Locator) => {
		const { x, y, width, height } = (await part.boundingBox())!;
		return { x: x + width / 2, y: y + height / 2 };
	};
	const tap = async (part: Locator) => {
		const { x, y } = await middle(part);
		await page.touchscreen.tap(x, y);
	};
	const half = page.viewportSize()!.height / 2;
	await signIn(page, '/recipe/Roggenquarkbrot');
	const low = page.getByRole('button', { name: /Salz, 12/ });
	const before = await middle(low);
	expect(before.y).toBeGreaterThan(half);
	await tap(low);
	await expect(field(page, 'Amount')).toBeFocused();
	expect((await middle(field(page, 'Amount'))).y).toBeLessThan(half);
	await field(page, 'Amount').press('Escape');
	expect(await middle(low)).toEqual(before);

	const save = page.getByRole('button', { name: 'Save' });
	await follow(page, 'Edit');
	const top = await middle(save);

	// The first one is in the lower half at first, and the next ones only come into sight on the way
	for (const food of ['Roggenschrot', 'Sonnenblumenkerne', 'Magerquark']) {
		await tap(field(page, food));
		await expect(field(page, food)).toBeFocused();
		expect((await middle(field(page, food))).y).toBeLessThan(half);
		expect(await middle(save)).toEqual(top);
		await expect(page.getByRole('toolbar')).toBeHidden();
	}
	await tap(page.getByRole('heading', { name: 'Hauptteig mischen' }));
	await expect(field(page, 'Magerquark')).not.toBeFocused();

	await press(page, /^Text$/);
	await tap(text(page));
	await expect(text(page)).toBeFocused();
	const insert = page.getByRole('button', { name: 'Ingredient' });
	expect((await middle(insert)).y).toBeLessThan(half);
	expect(await middle(save)).toEqual(top);
});

test('only the content of a screen scrolls, and coming back leads to where one was', async ({ page }) => {
	const roll = page.locator('.roll');
	const place = () => roll.evaluate((roll) => Math.round(roll.scrollTop));
	await signIn(page, '/recipe/Roggenquarkbrot');
	const button = page.getByRole('link', { name: 'Recipes' });
	const dock = page.getByRole('toolbar');
	const frame = async () => [await button.boundingBox(), await dock.boundingBox()];
	const before = await frame();

	await roll.evaluate((roll) => roll.scrollTo(0, 700));
	expect(await frame()).toEqual(before);
	expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0);

	for (const screen of ['Edit', 'Pictures', 'Appearance']) {
		await follow(page, screen);
		await expect(button).toBeHidden();
		await page.goBack();
		await expect.poll(place).toBe(700);
	}
	// The step somebody is reading stays where it is when the ones above get shorter
	const step = page.getByRole('heading', { name: 'Hauptteig mischen' });
	const y = page.viewportSize()!.height / 4;
	const { y: now } = (await step.boundingBox())!;
	await roll.evaluate((roll, by) => roll.scrollBy(0, by), now - y);
	await press(page, 'In short');
	expect(Math.abs((await step.boundingBox())!.y - y)).toBeLessThan(2);

	await button.click();
	await follow(page, /Roggenquarkbrot/);
	await expect(button).toBeVisible();
	expect(await place()).toBe(0);
});

test('pictures from the phone, and where they go when the recipe changes', async ({ page, context }) => {
	const pictures = () => readdirSync('.test').filter((name) => /^Erdkruste.*jpg$/.test(name));
	const step = page
		.getByRole('listitem')
		.filter({ has: page.getByRole('heading', { name: 'Gehen lassen' }) });
	/** How wide a picture is, and its colour */
	const look = (picture: Locator) =>
		picture.evaluate((img: HTMLImageElement) => {
			if (!img.naturalWidth) return 'nothing yet';
			const pen = document.createElement('canvas').getContext('2d')!;
			pen.drawImage(img, 0, 0);
			const [red, green] = pen.getImageData(9, 9, 1, 1).data;
			return `${img.naturalWidth} ${red > green ? 'red' : 'green'}`;
		});
	const shown = async () => {
		// Pictures are only fetched when they come into sight
		await step.scrollIntoViewIfNeeded();
		return look(step.getByRole('presentation'));
	};
	const edit = async (change: (text: string) => string) => {
		await follow(page, 'Edit');
		await press(page, /^Text$/);
		await text(page).fill(change(await text(page).inputValue()));
		await press(page, 'Save');
		await expect(page.getByText(/^Saved/)).toBeVisible();
	};
	const photo = async (color: string) => ({
		name: 'photo.png',
		mimeType: 'image/png',
		buffer: Buffer.from(
			await page.evaluate((color) => {
				const canvas = Object.assign(document.createElement('canvas'), { width: 3000, height: 2000 });
				const pen = canvas.getContext('2d')!;
				pen.fillStyle = color;
				pen.fillRect(0, 0, 3000, 2000);
				return canvas.toDataURL().split(',')[1];
			}, color),
			'base64'
		)
	});

	await signIn(page, '/recipe/Erdkruste');
	await copied(page);
	await follow(page, 'Pictures');
	await expect(page.getByRole('heading', { name: 'Pictures' })).toBeVisible();
	const place = page.getByLabel('Gehen lassen');
	const listed = () => look(page.getByRole('listitem').nth(4).getByRole('presentation'));
	await place.setInputFiles({ name: 'photo.heic', mimeType: 'image/heic', buffer: Buffer.from('?') });
	await expect(page.getByRole('status')).toContainText('This picture cannot be read.');
	await place.setInputFiles(await photo('red'));
	await expect(page.getByRole('status')).toContainText('Picture added');
	const first = readFileSync('.test/Erdkruste.4.jpg');

	// Another one replaces it, and undo brings it back
	await place.setInputFiles(await photo('green'));
	await expect.poll(listed).toBe('1200 green');
	await press(page, 'Undo');
	await expect.poll(() => readFileSync('.test/Erdkruste.4.jpg').equals(first)).toBe(true);
	await follow(page, 'Back');
	await expect.poll(shown).toBe('1200 red');

	// A new step in front of it, then without the step itself
	await edit((text) =>
		text.replace('== Gehen lassen ==', '== Warten ==\n\nKurz warten.\n\n== Gehen lassen ==')
	);
	expect(pictures()).toEqual(['Erdkruste.5.jpg', 'Erdkruste.jpg']);
	await expect.poll(shown).toBe('1200 red');
	await press(page, 'Undo');
	await expect.poll(pictures).toEqual(['Erdkruste.4.jpg', 'Erdkruste.jpg']);
	await edit((text) => text.replace(/== Gehen lassen ==[^]*?(?=== Anbacken)/, ''));
	await expect(page.getByText('The pictures of removed steps are gone as well.')).toBeVisible();
	expect(pictures()).toEqual(['Erdkruste.jpg']);
	await press(page, 'Undo');
	await expect.poll(shown).toBe('1200 red');
	expect(readFileSync('.test/Erdkruste.4.jpg').equals(first)).toBe(true);

	// Lekka has a copy of its own, because the one of the browser may be gone any time
	const address = await step.getByRole('presentation').getAttribute('src');
	const kept = () => page.evaluate(async (address) => !!(await caches.match(address)), address!);
	await expect.poll(kept).toBe(true);
	await context.setOffline(true);
	await page.reload();
	await expect(page.getByText('No connection')).toBeVisible();
	await expect.poll(shown).toBe('1200 red');
	await context.setOffline(false);

	// The pictures of a recipe come and go with it
	await remove(page);
	await expect(page.getByText('Erdkruste deleted')).toBeVisible();
	expect(pictures()).toEqual([]);
	await press(page, 'Undo');
	await expect(page.getByRole('link', { name: /Erdkruste/ })).toBeVisible();
	expect(pictures()).toEqual(['Erdkruste.4.jpg', 'Erdkruste.jpg']);
});

test('everybody decides how a recipe looks', async ({ page }) => {
	const choose = (group: string | RegExp, name: string) =>
		page.getByRole('group', { name: group }).getByRole('radio', { name, exact: true }).first().check();
	const theme = (name: string) => page.getByRole('radio', { name, exact: true }).first();
	const sample = page.getByRole('group', { name: 'Preview' });
	const inSample = (words: string) => sample.getByText(words, { exact: true });
	const look = (words: Locator) =>
		words.evaluate((element) => {
			const { color, backgroundColor, fontStyle } = getComputedStyle(element);
			return { color, box: backgroundColor, fontStyle };
		});
	const none = 'rgba(0, 0, 0, 0)';

	await signIn(page, '/settings');
	await expect(theme('Calm')).toBeChecked();
	await expect(sample).toContainText('50 g sourdough (ripe) and 285 g water (about 50 °C) in a bowl');

	// Everything at once, then one kind by itself. A tap on a word leads to what can be changed about it.
	await choose('Form', 'Filled box');
	const [bowl, time] = [await look(inSample('bowl')), await look(inSample('12 h'))];
	expect(bowl.box).not.toBe(none);
	expect(time.box).not.toBe(none);
	await inSample('12 h').click();
	await expect(page.getByRole('radio', { name: 'Time', exact: true })).toBeChecked();
	await choose('Form', 'Only text');
	await choose(/^Colour/, 'Raspberry');
	await page.getByRole('checkbox', { name: 'Italic' }).check();
	expect(await look(inSample('12 h'))).toMatchObject({ box: none, fontStyle: 'italic' });
	expect(await look(inSample('bowl'))).toEqual(bowl);

	// An amount has the two colours of its food the other way round
	await choose('What to change', 'Ingredient');
	await choose('Form', 'Box');
	await choose(/^Colour/, 'Basil');
	await choose('Amount', 'Colours swapped');
	await choose('Addition', 'Colours swapped');
	const [food, amount, addition] = [inSample('water'), inSample('285 g'), inSample('about 50 °C')];
	const box = await look(food);
	expect(await look(amount)).toMatchObject({ color: box.box, box: box.color });
	expect(await look(addition)).toMatchObject({ color: box.box, box: box.color });
	// Without a box, there is nothing to swap
	await choose('Form', 'Dotted line');
	await expect(
		page.getByRole('group', { name: 'Amount' }).getByRole('radio', { name: 'Colours swapped' })
	).toBeDisabled();
	await expect(sample).toContainText('285 g water (about 50 °C)');
	await press(page, 'Undo');
	expect(await look(amount)).toMatchObject({ color: box.box, box: box.color });

	// A recipe looks like that as well. In short, only the colour is left.
	await page.goto('/recipe/Pfannkuchen');
	const step = page.getByRole('main').getByRole('listitem').first();
	const milk = step.getByText('Milch', { exact: true });
	expect(await look(milk)).toEqual(box);
	await press(page, 'In short');
	expect(await look(milk)).toEqual({ ...box, box: none });
	await press(page, 'Full text');

	const lines = () => step.locator('.text').evaluate((text) => getComputedStyle(text).textDecorationLine);
	await step.getByRole('checkbox').check();
	expect(await lines()).toBe('line-through');
	await page.goto('/settings');
	await page.getByRole('switch', { name: 'Strike through finished steps' }).uncheck();
	await page.getByRole('switch', { name: 'Amounts in a list of their own' }).check();
	await page.goto('/recipe/Pfannkuchen');
	expect(await lines()).toBe('none');
	await expect(step.getByRole('list').getByText('250 ml')).toBeVisible();
	await expect(step.locator('.text')).not.toContainText('250');
});

test('a theme changes everything at once, and can bring its own page along', async ({ page }) => {
	const theme = (name: string) => page.getByRole('radio', { name, exact: true }).first();
	const behind = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
	const accent = (name: string) =>
		page.getByRole('group', { name: /^Accent/ }).getByRole('radio', { name, exact: true });

	await signIn(page, '/settings');
	await accent('Teal').check();
	const before = await behind();
	await theme('Berries').check();
	await expect(theme('Calm')).not.toBeChecked();
	expect(await behind()).toBe(before);

	await theme('Tokyo Night').check();
	expect(await behind()).not.toBe(before);
	await expect(accent('Teal')).not.toBeChecked();
	// It is in sight when one comes back
	await page.reload();
	await expect(theme('Tokyo Night')).toBeChecked();
	await expect(page.locator('.card', { hasText: 'Tokyo Night' })).toBeInViewport({ ratio: 0.9 });

	// Its page goes with it, and the accent is what it was
	await theme('Garden').check();
	expect(await behind()).toBe(before);
	await expect(accent('Teal')).toBeChecked();
	await press(page, 'Undo');
	await expect(theme('Tokyo Night')).toBeChecked();
	await accent('Neutral').check();
	await expect(theme('Tokyo Night')).not.toBeChecked();
});

test('what somebody chose in an earlier Lekka still holds', async ({ page }) => {
	await page.addInitScript(() => {
		const time = { font: 'italic', color: 'pink', box: true, brief: true };
		localStorage.settings ??= JSON.stringify({ value: { palette: 'vivid', time }, since: Date.now() });
	});
	await signIn(page, '/recipe/Erdkruste');
	const time = page.getByRole('main').getByText('12 h', { exact: true }).first();
	await expect(time).toHaveCSS('font-style', 'italic');
	await expect(time).toHaveAttribute('data-color', 'pink');
});

test.describe('without a copy on the device', () => {
	test.use({ serviceWorkers: 'block' });

	test('nobody is told to be signed out when that did not work', async ({ page }) => {
		await signIn(page, '/settings');
		// While the page is still on its way, not all it asks for later would be caught
		await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
		await page.route('/sign-out', (route) => route.fulfill({ status: 500 }));
		await press(page, 'Sign out');
		await expect(page.getByText('Not signed out.')).toBeVisible();
		expect((await page.request.get('/api/recipes')).status()).toBe(200);
	});

	test('a recipe stays on the screen when the connection drops', async ({ page, context }) => {
		await signIn(page, '/recipe/Erdkruste');
		const step = page.getByRole('checkbox', { name: /Vorteig ansetzen/ });
		await step.check();
		await context.setOffline(true);
		await expect(page.getByText('No connection')).toBeVisible();
		await expect(step).toBeChecked();

		await context.setOffline(false);
		await expect(page.getByText('No connection')).toBeHidden();
		await expect(step).toBeChecked();

		cut(/^GET .api.recipes /);
		await lookAgain(page);
		await expect(page.getByText('No connection')).toBeVisible();
		await expect(step).toBeChecked();
	});
});

test('half an answer does not count', async ({ page }) => {
	await signIn(page, '/recipe/Erdkruste');
	await copied(page);
	const title = page.getByRole('heading', { name: 'Erdkruste', level: 1 });
	cut(/^GET .api.(recipes|versions) /);
	await lookAgain(page);
	await expect(page.getByText('No connection')).toBeVisible();
	await expect(title).toBeVisible();
	await page.reload();
	await expect(page.getByText('No connection')).toBeVisible();
	await expect(title).toBeVisible();
	await page.goto('/deleted');
	await expect(page.getByText('Lekka cannot be reached right now.')).toBeVisible();
	await page.goBack();

	cut(null);
	await lookAgain(page);
	await expect(page.getByText('No connection')).toBeHidden();
	await expect(title).toBeVisible();
});

test('whoever has to sign in again goes on where they were', async ({ page, context }) => {
	const again = async () => {
		await context.clearCookies({ name: 'person' });
		const [request] = await Promise.all([
			page.waitForRequest((request) => request.url().includes('/sign-in?target=')),
			press(page, /^(Save|Really delete)$/)
		]);
		return new URL(request.url()).searchParams.get('target');
	};
	await signIn(page, '/recipe/Pfannkuchen/edit');
	await field(page, 'Milch').fill('400');
	expect(await again()).toBe('/recipe/Pfannkuchen/edit');
	await expect(field(page, 'Milch')).toHaveValue('400');
	await press(page, 'Save');
	await amount(page, 'Milch', '400 ml');
	expect(load('Pfannkuchen')).toContain('@Milch{400%ml}');

	await press(page, 'Delete recipe');
	expect(await again()).toBe('/recipe/Pfannkuchen');
	await amount(page, 'Milch', '400 ml');
});

test('two people change the same recipe', async ({ page }) => {
	await signIn(page, '/recipe/Kartoffelsuppe/edit');
	await press(page, /^Text$/);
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

	await remove(page);
	await expect(page.getByRole('link', { name: /Erdkruste/ })).toBeVisible();
	expect(existsSync(file('Lentil Curry'))).toBe(false);

	await press(page, 'Undo');
	await expect(page.getByRole('link', { name: /Lentil/ })).toBeVisible();
	expect(load('Lentil Curry')).toContain('@lentils{200%g} cook.');
});

test('earlier versions and deleted recipes come back', async ({ page }) => {
	const original = load('Erdkruste');
	const rows = page.getByRole('main').getByRole('listitem');
	await signIn(page, '/recipe/Erdkruste');
	await expect(page.getByRole('link', { name: 'Earlier versions' })).toBeHidden();
	await follow(page, 'Edit');
	await field(page, 'Anstellgut').fill('60');
	await press(page, 'Save');
	await amount(page, 'Anstellgut', '60 g');
	await follow(page, 'Pictures');
	await press(page, 'Remove');
	await expect(page.getByText('Picture removed')).toBeVisible();
	expect(existsSync('.test/Erdkruste.jpg')).toBe(false);
	await follow(page, 'Back');

	// They are told apart by what is different, and can only be looked at
	await follow(page, 'Earlier versions');
	await expect(page.getByRole('heading', { name: 'Earlier versions' })).toBeVisible();
	await expect(rows).toHaveText([
		/^\s*Today, .*Other pictures$/,
		/^\s*Today, .*50\u00a0g Anstellgut instead of 60\u00a0g, other pictures$/
	]);
	await rows.nth(1).getByRole('link').click();
	await expect(page.getByText('Different from now: 50\u00a0g Anstellgut')).toBeVisible();
	const picture = page.getByRole('presentation').first();
	expect(await picture.evaluate((img: HTMLImageElement) => img.decode().then(() => img.naturalWidth))).toBe(
		1200
	);
	await expect(page.getByRole('checkbox')).toHaveCount(0);
	await expect(page.getByRole('button', { name: /Change amount/ }).first()).toBeDisabled();

	await press(page, 'Restore');
	await expect(page.getByText('Restored')).toBeVisible();
	await amount(page, 'Anstellgut', '50 g');
	expect(load('Erdkruste')).toBe(original);
	expect(existsSync('.test/Erdkruste.jpg')).toBe(true);
	await press(page, 'Undo');
	await amount(page, 'Anstellgut', '60 g');
	expect(existsSync('.test/Erdkruste.jpg')).toBe(false);

	// One tap on the bin deletes nothing, and a tap beside the next button takes the question back
	await press(page, 'Delete recipe');
	await page.getByRole('heading', { name: 'Erdkruste' }).click();
	await expect(page.getByRole('button', { name: 'Really delete' })).toBeHidden();
	await press(page, 'Delete recipe');
	await page.getByText('Anstellgut', { exact: true }).first().click();
	await expect(page.getByRole('button', { name: 'Really delete' })).toBeHidden();
	await expect(page.getByRole('checkbox', { name: 'Anstellgut' })).not.toBeChecked();
	expect(existsSync(file('Erdkruste'))).toBe(true);

	await remove(page);
	await expect(page.getByText('Erdkruste deleted')).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Recipes' })).toBeVisible();
	await page.reload();
	await follow(page, 'Deleted recipes');
	await expect(page.getByRole('heading', { name: 'Deleted recipes' })).toBeVisible();
	await expect(rows).toHaveText(/Erdkruste.*Deleted today, 30 days left/);
	await rows.getByRole('link').click();
	await press(page, 'Restore');
	await expect(page.getByText('Restored')).toBeVisible();
	await amount(page, 'Anstellgut', '60 g');
	await follow(page, 'Recipes');
	await expect(page.getByRole('link', { name: /Erdkruste/ })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Deleted recipes' })).toBeHidden();
});

test('without a connection, what needs the server is grey, and comes back by itself', async ({
	page,
	context
}) => {
	const original = load('Pfannkuchen');
	const bin = page.getByRole('button', { name: 'Delete recipe' });
	await signIn(page, '/recipe/Pfannkuchen');
	await copied(page);
	await press(page, /^More$/);
	await context.setOffline(true);
	await lookAgain(page);
	await expect(page.getByText('No connection')).toBeVisible();
	await expect(bin).toBeDisabled();
	await expect(page.getByRole('button', { name: 'Set as standard' })).toBeDisabled();
	await expect(page.getByLabel('Pictures')).not.toHaveAttribute('href');
	await expect(page.getByRole('button', { name: 'Reset' })).toBeEnabled();
	await context.setOffline(false);
	await lookAgain(page);
	await expect(bin).toBeEnabled();

	// The connection is there, but one answer takes too long. Nothing happens on the phone after that.
	lose(/^GET .api.recipes/);
	await lookAgain(page);
	await expect(bin).toBeDisabled({ timeout: 10_000 });
	lose(null);
	await expect(bin).toBeEnabled({ timeout: 15_000 });

	// The recipe is deleted, but nobody hears of it. The next time, that is not an error.
	lose(/^DELETE/);
	await remove(page);
	await expect.poll(() => existsSync(file('Pfannkuchen'))).toBe(false);
	// A browser may try again by itself, and does not get an answer to that either
	await expect(async () => {
		lose(/^DELETE/);
		await expect(page.getByText('No answer from the server.')).toBeVisible({ timeout: 500 });
	}).toPass();
	lose(null);
	await remove(page);
	await expect(page.getByText('Pfannkuchen deleted')).toBeVisible();
	await press(page, 'Undo');
	await expect(page.getByRole('link', { name: /Pfannkuchen/ })).toBeVisible();
	expect(load('Pfannkuchen')).toBe(original);
});

test('nobody is corrected before having written anything', async ({ page }) => {
	await signIn(page, '/new');
	const hints = page.getByText(/There is no|is for one/);
	await expect(text(page)).toBeFocused();
	await page.keyboard.type('Soup');
	await expect(text(page)).toHaveValue(/^title: Soup$/m);
	await expect(hints).toHaveCount(0);

	await text(page).press('Control+End');
	await page.keyboard.type('Simmer @water{1%l}.');
	// While the keyboard is open, there is no room for hints
	await text(page).blur();
	await expect(page.getByText('1 step, 1 ingredient, 0 tools')).toBeVisible();
	await text(page).fill('Simmer.');
	await expect(hints).toHaveCount(2);
});

test('nothing that was typed gets lost', async ({ page }) => {
	// While somebody writes, somebody else deletes the recipe
	await signIn(page, '/recipe/Kartoffelsuppe/edit');
	await press(page, /^Text$/);
	const mine = (await text(page).inputValue()).replace('Kartoffelsuppe', 'Meine Suppe');
	await text(page).fill(mine);
	rmSync(file('Kartoffelsuppe'));
	await page.reload();
	await press(page, /^Text$/);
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
	await page.reload();
	lose(null);
	await press(page, 'Save');
	await expect(page.getByRole('heading', { name: 'Unfinished' })).toBeVisible();
});

test('dropped changes come back, whatever editor is open by then', async ({ page }) => {
	const other = load('Erdkruste');
	await signIn(page, '/recipe/Pfannkuchen/edit');
	await field(page, 'Milch').fill('400');
	await press(page, 'Cancel');
	await amount(page, 'Milch', '250 ml');
	await follow(page, 'Edit');
	await field(page, 'Milch').fill('');
	await press(page, 'Undo');
	await expect(field(page, 'Milch')).toHaveValue('400');
	await expect(page.getByRole('button', { name: 'Save' })).toBeEnabled();

	await press(page, 'Cancel');
	await follow(page, 'Recipes');
	await follow(page, /Erdkruste/);
	await follow(page, 'Edit');
	await expect(field(page, 'Anstellgut')).toBeVisible();
	await press(page, 'Undo');
	await expect(field(page, 'Milch')).toHaveValue('400');
	await press(page, 'Save');
	await amount(page, 'Milch', '400 ml');
	expect(load('Pfannkuchen')).toContain('@Milch{400%ml}');
	expect(load('Erdkruste')).toBe(other);

	// Nothing is left of it
	await follow(page, 'Edit');
	await press(page, 'Cancel');
	await expect(page.getByText('Changes dropped')).toBeHidden();
});

test('leaving an editor drops what was typed, unless it could not be saved', async ({ page, context }) => {
	const milk = field(page, 'Milch');
	const dropped = page.getByText('Changes dropped');
	await signIn(page);
	await copied(page);
	await follow(page, /Pfannkuchen/);
	await follow(page, 'Edit');
	await milk.fill('400');
	await page.goBack();
	await expect(dropped).toBeVisible();
	await follow(page, 'Edit');
	await expect(milk).toHaveValue('250');
	await press(page, 'Undo');
	await expect(milk).toHaveValue('400');

	// Without a connection it waits, however somebody leaves
	await context.setOffline(true);
	await press(page, 'Save');
	await expect(page.getByText('The text stays on this device.')).toBeVisible();
	await press(page, 'Cancel');
	await amount(page, 'Milch', '250 ml');
	await expect(dropped).toBeHidden();
	await follow(page, 'Edit');
	await expect(milk).toHaveValue('400');
	await page.goBack();
	await follow(page, 'Edit');
	await expect(milk).toHaveValue('400');

	// The cross gives it up in the end
	await press(page, 'Cancel');
	await expect(dropped).toBeVisible();
	await follow(page, 'Edit');
	await expect(milk).toHaveValue('250');
	expect(load('Pfannkuchen')).toContain('@Milch{250%ml}');
});

test('saving leads back to the recipe, but only whoever is still there', async ({ page }) => {
	const title = (name: string) => page.getByRole('heading', { name, level: 1 });
	await signIn(page);
	await follow(page, /Pfannkuchen/);
	await follow(page, 'Edit');
	await field(page, 'Milch').fill('300');
	await press(page, 'Save');
	await amount(page, 'Milch', '300 ml');
	await page.goBack();
	await expect(title('Recipes')).toBeVisible();

	await follow(page, /Pfannkuchen/);
	await follow(page, 'Edit');
	await field(page, 'Milch').fill('400');
	hold(/^PUT /);
	await press(page, 'Save');
	await page.goBack();
	await follow(page, 'Recipes');
	await follow(page, /Erdkruste/);
	await expect(title('Erdkruste')).toBeVisible();
	hold(null);
	await expect(page.getByText('Saved')).toBeVisible();
	await expect(title('Erdkruste')).toBeVisible();
	expect(load('Pfannkuchen')).toContain('@Milch{400%ml}');
	await follow(page, 'Recipes');
	await follow(page, /Pfannkuchen/);
	await follow(page, 'Edit');
	await press(page, 'Cancel');
	await expect(page.getByText('Changes dropped')).toBeHidden();
	await expect(title('Pfannkuchen')).toBeVisible();
});

test('a new recipe from the search has that title, whatever was there before', async ({ page }) => {
	const search = page.getByRole('searchbox');
	await signIn(page, '/new');
	await text(page).fill('---\ntitle: Linsencurry\n---\n\n@Linsen{200%g} kochen.');
	await page.goto('/');
	await search.fill('Nudeln: schnell');
	await follow(page, /New recipe “/);
	await expect(text(page)).toHaveValue(/^---\ntitle: Nudeln schnell\n/);
	await press(page, 'Undo');
	await expect(text(page)).toHaveValue(/Linsencurry/);

	// A colon typed by hand
	await text(page).fill('---\ntitle: Linsen: rot\nservings: 4\n---\n\n@Linsen{200%g} kochen.');
	await text(page).blur();
	await expect(page.getByText('“title: Linsen: rot” cannot be read. There is one colon')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();

	await press(page, 'Cancel');
	await expect(search).toHaveValue('');
	await follow(page, 'New recipe');
	await expect(text(page)).toHaveValue(/^---\ntitle: \n/);
});

test('the search is still there after looking at a recipe', async ({ page }) => {
	const search = page.getByRole('searchbox');
	const recipes = page.getByRole('main').getByRole('listitem');
	writeFileSync(file('Omas Abendtee'), '@Tee{2%TL} ziehen lassen.\n');
	await signIn(page);
	await search.fill('quark');
	await follow(page, /Roggenquarkbrot/);
	await expect(page.getByRole('heading', { name: 'Roggenquarkbrot', level: 1 })).toBeVisible();
	await page.goBack();
	await expect(search).toHaveValue('quark');
	await expect(recipes).toHaveCount(2);
	await search.click();
	await press(page, 'Clear the search');
	await expect(search).toBeFocused();
	await search.fill('abendtee');
	await expect(recipes.first()).toHaveText(/Omas Abendtee/);

	// One tap is enough, although the bar is at the top while somebody types
	const plus = (await page.getByRole('link', { name: 'New recipe', exact: true }).boundingBox())!;
	await page.mouse.click(plus.x + plus.width / 2, plus.y + plus.height / 2);
	await expect(text(page)).toBeVisible();
});

test('small things on the page of a recipe', async ({ page }) => {
	writeFileSync(
		file('Brot'),
		'---\ntitle: Brot\nauthor: Lutz\nsource: Brotbuch, S. 12\n---\n\n@Mehl{1%kg}.\n'
	);
	await signIn(page, '/recipe/Brot');
	await expect(page.getByText('After Lutz, Brotbuch, S. 12')).toBeVisible();
	await press(page, 'In short');
	await page.reload();
	await expect(page.getByRole('button', { name: 'In short' })).toHaveAttribute('aria-pressed', 'true');

	const bars = () =>
		page
			.locator('meta[name=theme-color]')
			.evaluateAll((bars: HTMLMetaElement[]) => bars.map(({ content }) => content).join());
	expect(await bars()).toBe('#ffffff,#191919');
	await follow(page, 'Appearance');
	await page.getByText('Dark', { exact: true }).click();
	expect(await bars()).toBe('#191919,#191919');
	await page.getByText('Automatic', { exact: true }).click();
	expect(await bars()).toBe('#ffffff,#191919');
});

test('an open editor shows what is new, as long as nothing was typed in it', async ({ page, context }) => {
	const change = (from: string, to: string) =>
		writeFileSync(file('Pfannkuchen'), load('Pfannkuchen').replace(from, to));
	const news = async () => {
		const [answer] = await Promise.all([page.waitForResponse('**/api/recipes'), lookAgain(page)]);
		await answer.finished();
	};
	await signIn(page, '/recipe/Pfannkuchen/edit');
	await field(page, 'Milch').focus();
	await news();
	await expect(field(page, 'Milch')).toBeFocused();
	change('250%ml', '300%ml');
	await news();
	await expect(field(page, 'Milch')).toHaveValue('300');

	await field(page, 'Milch').fill('400');
	change('300%ml', '350%ml');
	await news();
	await expect(field(page, 'Milch')).toHaveValue('400');

	const tab = await context.newPage();
	await tab.goto('/recipe/Pfannkuchen/edit');
	await expect(field(tab, 'Milch')).toHaveValue('400');
	await field(page, 'Milch').fill('450');
	await expect(field(tab, 'Milch')).toHaveValue('450');
});

test('a recipe that does not say how much it makes is for one', async ({ page }) => {
	writeFileSync(file('Tee'), '---\ntitle: Tee\n---\n\n@Tee{2%TL} ziehen lassen.\n');
	await signIn(page, '/recipe/Tee');
	await expect(portions(page)).toHaveText('1');
	await follow(page, 'Edit');
	await press(page, /^Text$/);
	await expect(page.getByText('the recipe is for one')).toBeVisible();
	await press(page, 'Save');
	await expect(page.getByText(/^Saved/)).toBeVisible();
	expect(load('Tee')).toBe('---\nservings: 1\ntitle: Tee\n---\n\n@Tee{2%TL} ziehen lassen.\n');
});

test('files from other programs: odd line ends, and a sign that Cooklang reads in its own way', async ({
	page
}) => {
	const written = '---\ntitle: Linsen\nservings: 2\n---\n\n200 g Linsen etwa ~20 min kochen.\n';
	writeFileSync(file('Linsen'), written.replaceAll('\n', '\r\n'));
	await signIn(page, '/recipe/Linsen');
	const hint = page.getByText('“200 g Linsen etwa ~20 min kochen.” cannot be read. After ~ there has to be');
	await expect(hint).toBeVisible();
	await expect(page.getByRole('heading')).toHaveText(['Linsen']);

	await follow(page, 'Edit');
	await expect(hint).toBeVisible();
	await expect(page.getByRole('button', { name: 'Amounts' })).toBeDisabled();
	const select = (words: string) =>
		text(page).evaluate((field: HTMLTextAreaElement, words) => {
			const start = field.value.indexOf(words);
			field.setSelectionRange(start, start + words.length);
		}, words);
	await select('200 g Linsen');
	await press(page, 'Ingredient');
	await select('~20 min');
	await page.keyboard.type('20 min');
	await select('20 min');
	await press(page, 'Time');
	await expect(hint).toBeHidden();
	await press(page, 'Save');
	await amount(page, 'Linsen', '200 g');
	expect(load('Linsen')).toBe(written.replace('200 g Linsen etwa ~20 min', '@Linsen{200%g} etwa ~{20%min}'));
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
	await press(theirs, 'Set as standard');
	await expect(theirs.getByText('Saved as the standard')).toBeVisible();
	await lookAgain(mine);
	await expect(mine.getByRole('button', { name: 'Reset' })).toBeHidden();
	await expect(portions(mine)).toHaveText('6');
	await amount(mine, 'Milch', '375 ml');

	// An amount that has been open for a while does not replace a newer one
	for (const page of [mine, theirs]) await follow(page, 'Edit');
	await field(theirs, 'Milch').fill('400');
	await press(theirs, 'Save');
	await amount(theirs, 'Milch', '400 ml');
	await field(mine, 'Milch').fill('500');
	await press(mine, 'Save');
	await press(mine, 'Take the other version');
	await expect(field(mine, 'Milch')).toHaveValue('400');
	expect(load('Pfannkuchen')).toContain('@Milch{400%ml}');
});

test('what is saved stays on the screen, and a stuck network keeps nobody waiting', async ({ page }) => {
	await signIn(page, '/recipe/Pfannkuchen');
	await copied(page);

	lose(/^GET/);
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Pfannkuchen', level: 1 })).toBeVisible({ timeout: 2000 });
	await follow(page, 'Edit');
	await field(page, 'Milch').fill('300');
	await press(page, 'Save');
	await expect(page.getByText('No connection')).toBeVisible({ timeout: 10_000 });
	await amount(page, 'Milch', '300 ml');
	expect(load('Pfannkuchen')).toContain('@Milch{300%ml}');
});

test('an app that stays open goes on with the new version after an update', async ({ page }) => {
	const sameStart = () => page.evaluate(() => 'sameStart' in window);
	await signIn(page);
	await copied(page);
	await page.evaluate(() => void Object.assign(window, { sameStart: true }));
	await page.getByRole('link', { name: /Pfannkuchen/ }).click();
	await expect(page.getByRole('heading', { name: 'Pfannkuchen', level: 1 })).toBeVisible();
	// Browsers look for a new version themselves, but only shortly after a start
	await page.waitForTimeout(3000);
	expect(await sameStart()).toBe(true);

	const arrived = page.evaluate(
		() =>
			new Promise<void>((done) =>
				navigator.serviceWorker.addEventListener('controllerchange', () => done(), { once: true })
			)
	);
	release(true);
	await lookAgain(page);
	await arrived;

	// It waits as long as there is something to take back
	await remove(page);
	await expect(page.getByRole('link', { name: /Erdkruste/ })).toBeVisible();
	expect(await sameStart()).toBe(true);
	await press(page, 'Undo');
	await page.getByRole('link', { name: /Pfannkuchen/ }).click();
	await page.waitForEvent('load');
	await expect(page.getByRole('heading', { name: 'Pfannkuchen', level: 1 })).toBeVisible();
	expect(await sameStart()).toBe(false);
});

test('a new version starts right away, even if the server takes long', async ({ page }) => {
	await signIn(page);
	await copied(page);
	release(true);
	lose(/^GET .api.recipes /);
	await page.evaluate(async () => {
		const registration = (await navigator.serviceWorker.getRegistration())!;
		await registration.update();
		const worker = registration.installing ?? registration.waiting ?? registration.active!;
		await new Promise<void>((done) => {
			const look = () => worker.state.startsWith('activat') && done();
			worker.addEventListener('statechange', look);
			look();
		});
	});
	await page.goto('/recipe/Pfannkuchen');
	await expect(page.getByRole('heading', { name: 'Pfannkuchen', level: 1 })).toBeVisible({ timeout: 3000 });
});

test('taking something back works as soon as there is a connection', async ({ page, context }) => {
	const original = load('Pfannkuchen');
	await signIn(page, '/recipe/Pfannkuchen');
	await copied(page);
	await remove(page);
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
		await expect(portions(page)).toHaveText('5');
	}
	await after(161);
	await page.goto('/');
	await expect(page.getByRole('link', { name: /Pfannkuchen/ })).not.toContainText('done');
	await page.goto('/recipe/Pfannkuchen');
	await expect(step).not.toBeChecked();
	await expect(portions(page)).toHaveText('4');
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

	// Without a heading, there is nothing shorter than the text
	await press(page, 'In short');
	await expect(page.getByText('backen.')).toBeVisible();
});

test.describe('on a phone that is set to German', () => {
	test.use({ locale: 'de-DE' });

	test('Lekka speaks German', async ({ page }) => {
		await signIn(page, '/recipe/Roggenquarkbrot');
		await expect(page.getByRole('heading', { name: 'Zubereitung' })).toBeVisible();
	});

	test('numbers have a comma, on the screen and in what somebody types', async ({ page }) => {
		writeFileSync(file('Brot'), '---\ntitle: Brot\nservings: 1\n---\n\n@Mehl{1.25%kg} und @Salz{25%g}.\n');
		await signIn(page, '/recipe/Brot');
		await press(page, /Mehl, 1,25/);
		await expect(field(page, 'Menge')).toHaveValue('1,25');
		await field(page, 'Menge').fill('2,5');
		await press(page, 'Umrechnen');
		await expect(portions(page)).toHaveText('2');
		await expect(page.getByText('2,5 kg Mehl und 50 g Salz')).toBeVisible();
		await press(page, 'Als Standard');
		await expect(page.getByRole('button', { name: 'Zurücksetzen' })).toBeHidden();
		expect(load('Brot')).toContain('@Mehl{2.5%kg} und @Salz{50%g}');
	});
});
