import { readFileSync } from 'node:fs';
import { building } from '$app/env';
import * as env from '$app/env/private';
import { Cookbook } from './cookbook.ts';
import { Login, type Client } from './login.ts';

export const cookbook = new Cookbook(env.RECIPES);

/** Null if this Lekka lets everybody in. That has to be asked for, it never happens by accident. */
export const login = building || env.OIDC_ISSUER === 'none' ? null : new Login(client());

function client(): Client {
	const { OIDC_ISSUER: issuer, OIDC_CLIENT_ID: id, OIDC_CLIENT_SECRET_FILE: file } = env;
	const secret = file ? readFileSync(file, 'utf8').trim() : env.OIDC_CLIENT_SECRET;
	if (!issuer || !id || !secret) {
		throw new Error(
			'Lekka needs OIDC_ISSUER, OIDC_CLIENT_ID and OIDC_CLIENT_SECRET (or OIDC_CLIENT_SECRET_FILE). ' +
				'Set OIDC_ISSUER=none to let everybody in who can reach it.'
		);
	}
	return { issuer, id, secret };
}
