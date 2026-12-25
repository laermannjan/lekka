import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	RECIPES: {
		description: 'The folder with the .cook files',
		schema: (value) => value || 'recipes'
	},
	OIDC_ISSUER: {
		description: 'The address of the login provider. Without a login, everybody is let in',
		schema: (value) => value ?? ''
	},
	OIDC_CLIENT_ID: { schema: (value) => value ?? '' },
	OIDC_CLIENT_SECRET: { schema: (value) => value ?? '' },
	OIDC_CLIENT_SECRET_FILE: {
		description: 'A file that holds the secret, instead of OIDC_CLIENT_SECRET',
		schema: (value) => value ?? ''
	}
});
