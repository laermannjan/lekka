import { defineConfig, devices } from '@playwright/test';

/** Runs the finished app against a copy of the example recipes and a real login provider. */
export default defineConfig({
	testDir: 'tests',
	workers: 1,
	use: { baseURL: 'http://localhost:4180', locale: 'en-GB' },
	projects: [
		{
			name: 'android',
			use: { ...devices['Pixel 7'], launchOptions: { executablePath: process.env.CHROME } }
		},
		{ name: 'iphone', use: devices['iPhone 15'] }
	],
	webServer: [
		{ command: 'node tests/identity.ts', url: 'http://localhost:4181/.well-known/openid-configuration' },
		{
			command: 'node build',
			url: 'http://localhost:4182',
			env: {
				PORT: '4182',
				// Where the browser finds it, by way of tests/network.ts
				ORIGIN: 'http://localhost:4180',
				RECIPES: '.test',
				OIDC_ISSUER: 'http://localhost:4181',
				OIDC_CLIENT_ID: 'lekka',
				OIDC_CLIENT_SECRET: 'secret'
			}
		}
	]
});
