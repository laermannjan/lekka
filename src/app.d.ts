declare global {
	namespace App {
		interface Locals {
			/** Who is asking: null if not signed in, empty if this Lekka has no login */
			person: string | null;
		}
	}
}

export {};
