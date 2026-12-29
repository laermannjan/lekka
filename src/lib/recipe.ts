import {
	CooklangParser,
	Parser,
	type CooklangRecipe,
	type Item,
	type Number as Numeral,
	type Quantity
} from '@cooklang/cooklang';
import { add, show, type Amount } from './amount.ts';
import { t } from './language.ts';

/** A .cook file as the screens show it. */
export interface Recipe {
	/** Where the text cannot be read. Everything else is empty then. */
	broken: Broken | null;
	title: string;
	servings: number;
	/** True if the text does not say how much it makes. It then counts as one. */
	uncounted: boolean;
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

export interface Broken {
	/** The sentence with the mistake, empty if nobody knows */
	words: string;
	/** What the parser says about it: "Invalid timer: missing quantity" */
	cause: string;
}

export interface Step {
	/** Made from the heading and not from the number, so that a tick stays where it was */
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
	/** "{=1}" stays the same however much one cooks. */
	fixed: boolean;
	/** The parser took an amount for words although there is a number in it: "200g" */
	unclear: boolean;
	/** What stands in brackets behind it: "ca. 50 °C" */
	state: string;
}

export interface Food {
	key: string;
	name: string;
	optional: boolean;
	total?: Amount;
	/** No step uses an amount of it that grows with the recipe. */
	fixed: boolean;
	uses: { step: number; amount?: Amount; state: string }[];
}

/** A food whose amount is a number, so that one can reckon with it */
export type MeasuredFood = Food & { total: Amount };

/** Cooklang has three names for how much a recipe makes. */
export const SERVINGS = ['servings', 'serves', 'yield'];

const parser = new CooklangParser();
// Otherwise 1140 g of flour in one step become 1.14 kg and are no longer added to the 950 g of another
parser.units = false;
const checker = new Parser();

export function read(text: string, factor = 1): Recipe {
	const recipe: Recipe = {
		broken: null,
		title: '',
		servings: factor,
		uncounted: true,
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
		text = withPoints(text);
		recipe.broken = findBroken(text, complaint(text));
		if (recipe.broken) return recipe;
		// The head comes from the text as written, because the parser would round the servings
		const [written, report] = parser.parse(text);
		// With a mistake in the head, the parser leaves out all of it, and nobody knows for how many the recipe is
		recipe.broken = findBroken(text, report.match(IN_THE_HEAD));
		if (recipe.broken) return recipe;
		readHead(recipe, written, factor);
		readSteps(recipe, factor === 1 ? written : parser.parse(text, factor)[0], factor !== 1);
	} catch {
		recipe.broken = { words: '', cause: '' };
	}
	recipe.foods = gather(recipe.steps);
	recipe.tools = [...new Set(mentions(recipe.steps, 'tool').map(({ name }) => name))];
	return recipe;
}

/** "{1,5%kg}" means the same as "{1.5%kg}", but the parser only knows the latter. All places stay the same. */
export function withPoints(text: string): string {
	return text.replace(/\{[=\d.,/\s–-]+[%}]/g, (amount) => amount.replace(/(\d),(?=\d)/g, '$1.'));
}

/** The parser names the cause and, below it, the number of the line. */
const IN_A_STEP = /Error:<\/span> (.*)\n[^]*?^\s*(\d+) │/m;
const IN_THE_HEAD = /(Invalid YAML.*)\n[^]*?^\s*(\d+) │/m;

/**
 * Reading a step with a mistake, such as "@{2}" or "~10 min", crashes the parser, and after some hundred
 * times it reads nothing any more. So this asks for the mistakes before, which does no harm.
 */
const complaint = (text: string) => checker.parse_ast(text, true).error.match(IN_A_STEP);

function findBroken(text: string, found: RegExpMatchArray | null): Broken | null {
	const [, cause, number] = found ?? [];
	if (!cause) return null;
	const line = text.split('\n')[Number(number) - 1].trim();
	const sentences = line.split(/(?<=[.!?]) /);
	return { words: sentences.find(complaint) ?? line, cause };
}

/**
 * The factor at which the whole recipe needs `wanted` of one food, null if that food is a fixed
 * amount. A food can be fixed in one step and grow in another, so this looks at how it really grows.
 */
export function factorFor(text: string, key: string, wanted: number): number | null {
	const total = (factor: number) =>
		read(text, factor).foods.find((food) => food.key === key)?.total?.low ?? 0;
	const growth = total(2) - total(1);
	const factor = 1 + (wanted - total(1)) / growth;
	return growth > 0 && factor > 0 ? factor : null;
}

function readHead(recipe: Recipe, parsed: CooklangRecipe, factor: number) {
	const entry = (key: string) => String(parsed.rawMetadata.get(key) ?? '').trim();
	const [one, many = one] = entry('portion').split(/,\s*/);
	if (one) recipe.portion = [one, many];
	// "4", but also "für 4 Personen"
	const [count = '0'] =
		SERVINGS.map(entry)
			.join(' ')
			.match(/\d+([.,]\d+)?/) ?? [];
	const servings = Number(count.replace(',', '.'));
	recipe.uncounted = !servings;
	recipe.servings = (servings || 1) * factor;
	recipe.title = entry('title');
	recipe.author = entry('author');
	recipe.source = entry('source');
	recipe.image = entry('image');
	recipe.tags = [...parsed.tags];
}

/** One heading is one step. Without headings, every paragraph is a step. */
function readSteps(recipe: Recipe, parsed: CooklangRecipe, converted: boolean) {
	const add = (title: string, parts: Part[], notes: string[]) => {
		const number = recipe.steps.length + 1;
		const alike = recipe.steps.filter((step) => step.title === title).length;
		recipe.steps.push({ key: `${title}|${alike + 1}`, number, title, parts, notes });
	};
	for (const { name, content } of parsed.sections) {
		const notes = content.filter((c) => c.type === 'text').map((c) => c.value);
		const paragraphs = content
			.filter((c) => c.type === 'step')
			.map((c) => c.value.items.flatMap((item) => readItem(item, parsed, converted)));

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

function readItem(item: Item, parsed: CooklangRecipe, converted: boolean): Part[] {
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
	const words = amount ? '' : plain(quantity);
	const unclear = /[\d¼-¾⅐-⅞]/.test(words);
	return [
		{
			kind: food ? 'food' : 'tool',
			name,
			shown: alias ?? name,
			optional: modifiers?.includes('OPT') ?? false,
			amount,
			fixed: !quantity?.scalable,
			unclear,
			state: [words, converted && unclear && t('not converted'), note].filter(Boolean).join(', ')
		}
	];
}

/** Nothing for amounts that are words, such as "etwas" */
function measured(quantity: Quantity | null): Amount | undefined {
	if (!quantity || quantity.value.type === 'text') return undefined;
	const { type, value } = quantity.value;
	const [low, high] = type === 'range' ? [value.start, value.end] : [value, value];
	return { low: decimal(low), high: decimal(high), unit: quantity.unit ?? '' };
}

function decimal({ type, value }: Numeral): number {
	return type === 'fraction' ? value.whole + value.num / value.den : value;
}

function plain(quantity: Quantity | null): string {
	const amount = measured(quantity);
	if (amount) return show(amount);
	return [quantity?.value.value, quantity?.unit].filter(Boolean).join(' ');
}

/** All foods or tools in the order of the text */
export function mentions(steps: Step[], kind: Mention['kind']): (Mention & { step: number })[] {
	return steps.flatMap(({ number, parts }) =>
		parts.filter((part): part is Mention => part.kind === kind).map((part) => ({ ...part, step: number }))
	);
}

/** Different units of a food stay apart: 50 g and 1 EL of butter. */
export function keyOf({ name, amount }: Mention): string {
	return `${name}|${amount?.unit ?? ''}`;
}

/** Adds up the same food from all steps. */
function gather(steps: Step[]): Food[] {
	const foods = new Map<string, Food>();
	for (const mention of mentions(steps, 'food')) {
		const { name, optional, amount, fixed, state, step } = mention;
		const key = keyOf(mention);
		const food = foods.get(key) ?? { key, name, optional, fixed, uses: [] };
		if (amount) food.total = food.total ? add(food.total, amount) : amount;
		food.optional &&= optional;
		food.fixed &&= fixed;
		food.uses.push({ step, amount, state });
		foods.set(key, food);
	}
	return [...foods.values()];
}
