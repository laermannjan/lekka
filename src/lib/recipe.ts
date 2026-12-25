import { CooklangParser, type CooklangRecipe, type Item, type Quantity } from '@cooklang/cooklang';
import { add, show, type Amount } from './amount.ts';
import { t } from './language.ts';

/** A .cook file as the screens show it. */
export interface Recipe {
	/** False if the text is so broken that nothing could be read from it */
	readable: boolean;
	title: string;
	servings: number;
	/** What one and what several are called: ["Laib", "Laibe"] */
	portion: [string, string];
	tags: string[];
	author: string;
	source: string;
	image: string;
	/** Notes before the first step */
	intro: string[];
	steps: Step[];
	/** Headings with nothing but notes below them, such as "Tipps" */
	extras: { title: string; notes: string[] }[];
	/** Everything to buy: a food that several steps use is one entry */
	foods: Food[];
	tools: string[];
}

export interface Step {
	/** Survives edits to other steps, so that a tick stays where it was */
	key: string;
	number: number;
	title: string;
	parts: Part[];
	notes: string[];
}

export type Part = { kind: 'text'; text: string } | { kind: 'timer'; text: string } | Mention;

/** A food or tool at the place where a step names it */
export interface Mention {
	kind: 'food' | 'tool';
	name: string;
	/** The name in the form this sentence needs: "schwarzem Pfeffer" */
	shown: string;
	optional: boolean;
	amount?: Amount;
	/** What stands in brackets behind it: "ca. 50 °C" */
	state: string;
}

export interface Food {
	key: string;
	name: string;
	optional: boolean;
	total?: Amount;
	uses: { step: number; amount?: Amount; state: string }[];
}

/** A food whose amount is a number, so that one can reckon with it */
export type MeasuredFood = Food & { total: Amount };

const parser = new CooklangParser();
// Otherwise 1140 g of flour in one step become 1.14 kg and are no longer added to the 950 g of another
parser.units = false;

export function read(text: string, factor = 1): Recipe {
	const recipe: Recipe = {
		readable: true,
		title: '',
		servings: factor,
		portion: [t('serving'), t('servings')],
		tags: [],
		author: '',
		source: '',
		image: '',
		intro: [],
		steps: [],
		extras: [],
		foods: [],
		tools: []
	};
	try {
		// The head comes from the text as written, because the parser would round the servings
		const [written] = parser.parse(text);
		readHead(recipe, written, factor);
		readSteps(recipe, factor === 1 ? written : parser.parse(text, factor)[0]);
	} catch {
		// Some half-written text, such as "@{2}", crashes the parser. The next text works again.
		recipe.readable = false;
	}
	recipe.foods = gather(recipe.steps);
	recipe.tools = [...new Set(mentions(recipe.steps, 'tool').map(({ name }) => name))];
	return recipe;
}

/**
 * The factor at which the whole recipe needs `wanted` of one food, null if that food is a fixed
 * amount. A food can be fixed in one step and grow in another, so this looks at how it really grows.
 */
export function factorFor(
	text: string,
	key: string,
	wanted: number,
	end: 'low' | 'high' = 'low'
): number | null {
	const total = (factor: number) =>
		read(text, factor).foods.find((food) => food.key === key)?.total?.[end] ?? 0;
	const growth = total(2) - total(1);
	const factor = 1 + (wanted - total(1)) / growth;
	return growth > 0 && factor > 0 ? factor : null;
}

function readHead(recipe: Recipe, parsed: CooklangRecipe, factor: number) {
	const entry = (key: string) => String(parsed.rawMetadata.get(key) ?? '').trim();
	const [one, many = one] = entry('portion').split(/,\s*/);
	if (one) recipe.portion = [one, many];
	recipe.servings = (parseFloat(entry('servings')) || 1) * factor;
	recipe.title = entry('title');
	recipe.author = entry('author');
	recipe.source = entry('source');
	recipe.image = entry('image');
	recipe.tags = [...parsed.tags];
}

/** One heading is one step. Without headings, every paragraph is a step. */
function readSteps(recipe: Recipe, parsed: CooklangRecipe) {
	const add = (title: string, parts: Part[], notes: string[]) => {
		const number = recipe.steps.length + 1;
		recipe.steps.push({ key: `${number} ${title}`, number, title, parts, notes });
	};
	for (const { name, content } of parsed.sections) {
		const notes = content.filter((c) => c.type === 'text').map((c) => c.value);
		const paragraphs = content
			.filter((c) => c.type === 'step')
			.map((c) => c.value.items.flatMap((item) => readItem(item, parsed)));

		if (name === null) {
			recipe.intro.push(...notes);
			for (const parts of paragraphs) add('', parts, []);
		} else if (paragraphs.length) {
			add(
				name,
				paragraphs.reduce((all, next) => [...all, { kind: 'text', text: ' ' }, ...next]),
				notes
			);
		} else {
			recipe.extras.push({ title: name, notes });
		}
	}
}

function readItem(item: Item, parsed: CooklangRecipe): Part[] {
	switch (item.type) {
		case 'text':
			return [{ kind: 'text', text: item.value }];
		case 'inlineQuantity':
			return [{ kind: 'text', text: plain(parsed.inlineQuantities[item.index]) }];
		case 'timer':
			return [{ kind: 'timer', text: plain(parsed.timers[item.index].quantity) }];
	}
	const food = item.type === 'ingredient';
	const { name, alias, quantity, note, modifiers } = (food ? parsed.ingredients : parsed.cookware)[
		item.index
	];
	const amount = measured(quantity);
	return [
		{
			kind: food ? 'food' : 'tool',
			name,
			shown: alias ?? name,
			optional: modifiers?.includes('OPT') ?? false,
			amount,
			state: [amount ? '' : plain(quantity), note].filter(Boolean).join(', ')
		}
	];
}

/** Nothing for amounts that are words, such as "etwas" */
function measured(quantity: Quantity | null): Amount | undefined {
	if (!quantity || quantity.value.type === 'text') return undefined;
	const { type, value } = quantity.value;
	const [low, high] = type === 'range' ? [value.start, value.end] : [value, value];
	return { low: Number(low.value), high: Number(high.value), unit: quantity.unit ?? '' };
}

function plain(quantity: Quantity | null): string {
	const amount = measured(quantity);
	if (amount) return show(amount);
	return [quantity?.value.value, quantity?.unit].filter(Boolean).join(' ');
}

function mentions(steps: Step[], kind: Mention['kind']): (Mention & { step: number })[] {
	return steps.flatMap(({ number, parts }) =>
		parts.filter((part): part is Mention => part.kind === kind).map((part) => ({ ...part, step: number }))
	);
}

/** Adds up the same food from all steps. Different units stay apart: 50 g and 1 EL of butter. */
function gather(steps: Step[]): Food[] {
	const foods = new Map<string, Food>();
	for (const { name, optional, amount, state, step } of mentions(steps, 'food')) {
		const key = `${name}|${amount?.unit ?? ''}`;
		const food = foods.get(key) ?? { key, name, optional, uses: [] };
		if (amount) food.total = food.total ? add(food.total, amount) : amount;
		food.optional &&= optional;
		food.uses.push({ step, amount, state });
		foods.set(key, food);
	}
	return [...foods.values()];
}
