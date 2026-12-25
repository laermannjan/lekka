import { createHash } from 'node:crypto';
import { jwtVerify, SignJWT, type JWTPayload } from 'jose';
import * as oidc from 'openid-client';

export interface Client {
	issuer: string;
	id: string;
	secret: string;
}

/** False if no login is set up at all. Half a login is a mistake, and must not leave the door open. */
export function hasLogin({ issuer, id, secret }: Client): boolean {
	const values = { OIDC_ISSUER: issuer, OIDC_CLIENT_ID: id, OIDC_CLIENT_SECRET: secret };
	const missing = Object.entries(values).flatMap(([name, value]) => (value ? [] : name));
	if (missing.length === 3) return false;
	if (missing.length) throw new Error(`The login is only half set up. Missing: ${missing.join(', ')}`);
	return true;
}

/**
 * Signing in through an OpenID Connect provider, such as tsidp, Pocket ID or Authelia.
 *
 * Nothing is stored here: who somebody is travels in a signed cookie. A new client secret
 * therefore signs everybody out.
 */
export class Login {
	readonly #client: Client;
	readonly #key: Uint8Array;
	#provider?: oidc.Configuration;

	constructor(client: Client) {
		this.#client = client;
		this.#key = createHash('sha256').update(`lekka cookies ${client.secret}`).digest();
	}

	/** Where to send somebody to sign in, and a note to hand to `finish` once they are back. */
	async start(callback: string, target: string): Promise<{ url: URL; note: string }> {
		const verifier = oidc.randomPKCECodeVerifier();
		const state = oidc.randomState();
		const url = oidc.buildAuthorizationUrl(await this.#discover(), {
			redirect_uri: callback,
			scope: 'openid profile email',
			state,
			code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
			code_challenge_method: 'S256'
		});
		return { url, note: await this.#sign({ verifier, state, target }, '10 minutes') };
	}

	/** Who came back from the provider, as a cookie, and where they wanted to go. */
	async finish(url: URL, note: string): Promise<{ cookie: string; target: string }> {
		const { verifier, state, target } = await this.#verify(note);
		const tokens = await oidc.authorizationCodeGrant(await this.#discover(), url, {
			pkceCodeVerifier: String(verifier),
			expectedState: String(state),
			idTokenExpected: true
		});
		const claims = tokens.claims()!;
		const person = claims.name ?? claims.preferred_username ?? claims.email ?? claims.sub;
		return { cookie: await this.#sign({ person }, '90 days'), target: String(target) };
	}

	/** The name of the person a cookie belongs to, null if it is not valid (any more). */
	async person(cookie: string | undefined): Promise<string | null> {
		if (!cookie) return null;
		const { person } = await this.#verify(cookie).catch((): JWTPayload => ({}));
		return typeof person === 'string' ? person : null;
	}

	/** Asks the provider for its addresses once, and again only if that failed. */
	async #discover(): Promise<oidc.Configuration> {
		const { issuer, id, secret } = this.#client;
		const url = new URL(issuer);
		const local = url.hostname === 'localhost';
		return (this.#provider ??= await oidc.discovery(url, id, secret, undefined, {
			execute: local ? [oidc.allowInsecureRequests] : []
		}));
	}

	#sign(content: JWTPayload, lifetime: string): Promise<string> {
		return new SignJWT(content)
			.setProtectedHeader({ alg: 'HS256' })
			.setExpirationTime(lifetime)
			.sign(this.#key);
	}

	async #verify(token: string): Promise<JWTPayload> {
		return (await jwtVerify(token, this.#key, { algorithms: ['HS256'] })).payload;
	}
}
