import { readFileSync } from 'node:fs';
import { building } from '$app/env';
import * as env from '$app/env/private';
import { Cookbook } from './cookbook.ts';
import { hasLogin, Login } from './login.ts';

export const cookbook = new Cookbook(env.RECIPES, env.KEEP_DAYS);

const file = env.OIDC_CLIENT_SECRET_FILE;
const client = {
	issuer: env.OIDC_ISSUER,
	id: env.OIDC_CLIENT_ID,
	secret: file && !building ? readFileSync(file, 'utf8').trim() : env.OIDC_CLIENT_SECRET
};

/** Null if there is no login, and everybody who can reach this Lekka is in */
export const login = !building && hasLogin(client) ? new Login(client) : null;

if (!login && !building) {
	console.log('There is no login. Everybody who can reach Lekka can read and change all recipes.');
}
