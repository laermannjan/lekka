import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasLogin } from './login.ts';

test('only a login that is not there at all leaves the door open', () => {
	const client = { issuer: 'https://idp.example', id: 'lekka', secret: 'secret' };
	assert.equal(hasLogin(client), true);
	assert.equal(hasLogin({ issuer: '', id: '', secret: '' }), false);
	assert.throws(() => hasLogin({ ...client, issuer: '' }), /Missing: OIDC_ISSUER$/);
	assert.throws(() => hasLogin({ ...client, id: '', secret: '' }), /OIDC_CLIENT_ID, OIDC_CLIENT_SECRET/);
});
