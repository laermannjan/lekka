import { pictureAddress, removePicture, savePicture, type Pictures } from './api.ts';
import type { Step } from './recipe.ts';

// A picture is a file next to the recipe, named as Cooklang suggests: "Soup.jpg" shows the finished dish,
// "Soup.4.jpg" shows step 4. Here, the finished dish is number 0.

/** Enough for a phone held sideways. What a camera takes is ten times as much. */
const LONGEST = 1200;

/** The number of a picture in a recipe, null if it does not belong to that recipe. */
export function numberOf(file: string, recipe: string): number | null {
	if (!file.startsWith(`${recipe}.`)) return null;
	const rest = file.slice(recipe.length + 1).match(/^(?:([1-9]\d*)\.)?[a-z]+$/i);
	return rest && Number(rest[1] ?? 0);
}

/** The addresses of all pictures of a recipe, by their number */
export function picturesOf(recipe: string, pictures: Pictures): Record<number, string> {
	const found: Record<number, string> = {};
	for (const [file, stamp] of Object.entries(pictures)) {
		const number = numberOf(file, recipe);
		if (number !== null) found[number] = pictureAddress(file, stamp);
	}
	return found;
}

/**
 * Where each step is after a change, null if it is gone, so that its picture can go with it. A step is
 * still the same if all of it is, or its heading, or its words, or if at least its place is.
 */
export function follow(before: Step[], after: Step[]): (number | null)[] {
	const words = ({ parts }: Step) => JSON.stringify(parts);
	const alike: ((a: Step, b: Step) => boolean)[] = [
		(a, b) => a.title === b.title && words(a) === words(b),
		(a, b) => a.key === b.key,
		(a, b) => words(a) === words(b),
		(a, b) => a.number === b.number
	];
	const found = new Map<Step, Step>();
	for (const same of alike) {
		for (const step of before) {
			if (found.has(step)) continue;
			const free = after.filter((other) => ![...found.values()].includes(other));
			const match = free.find((other) => same(step, other));
			if (match) found.set(step, match);
		}
	}
	return before.map((step) => found.get(step)?.number ?? null);
}

/** Fetches pictures that are about to go, and returns what brings them back. */
export async function rescue(addresses: string[]): Promise<() => Promise<void>> {
	const pictures = await Promise.all(
		addresses.map(async (address) => {
			const answer = await fetch(address);
			if (!answer.ok) throw new Error(`no picture at ${address}`);
			return { address, picture: await answer.blob() };
		})
	);
	return async () => {
		for (const { address, picture } of pictures) await savePicture(address, picture);
	};
}

/** Puts a picture in its place, and returns what undoes that. */
export async function setPicture(recipe: string, number: number, picture: Blob, before?: string) {
	const address = pictureAddress(number ? `${recipe}.${number}.jpg` : `${recipe}.jpg`);
	const back = before ? await rescue([before]) : () => removePicture(address);
	await savePicture(address, picture);
	return back;
}

/** Makes a photo as small as a recipe needs it. This also drops where and when it was taken. */
export async function shrink(photo: Blob): Promise<Blob> {
	const image = new Image();
	image.src = URL.createObjectURL(photo);
	try {
		await new Promise((done, failed) => Object.assign(image, { onload: done, onerror: failed }));
	} finally {
		URL.revokeObjectURL(image.src);
	}
	const scale = Math.min(1, LONGEST / Math.max(image.naturalWidth, image.naturalHeight));
	const canvas = document.createElement('canvas');
	canvas.width = Math.round(image.naturalWidth * scale);
	canvas.height = Math.round(image.naturalHeight * scale);
	canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
	return new Promise((done, failed) =>
		canvas.toBlob((small) => (small ? done(small) : failed(new Error('too large'))), 'image/jpeg', 0.8)
	);
}
