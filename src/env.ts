import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	RECIPES: {
		description: 'The folder with the .cook files',
		schema: (value) => value || 'recipes'
	},
	KEEP_DAYS: {
		description: 'How long earlier versions and deleted recipes can be brought back',
		schema: (value) => {
			const days = Number(value || 30);
			if (!(days >= 1)) throw new Error('KEEP_DAYS has to be a number of days, at least 1');
			return days;
		}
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
