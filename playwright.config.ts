import { defineConfig, devices } from '@playwright/test';

/** Runs the finished app against a copy of the example recipes and a real login provider. */
export default defineConfig({
	testDir: 'tests',
	workers: 1,
	use: {
		baseURL: 'http://localhost:4180',
		locale: 'en-GB',
		// What Tailscale and other proxies add. Lekka knows its address from nothing else.
		extraHTTPHeaders: { 'x-forwarded-proto': 'http', 'x-forwarded-host': 'localhost:4180' }
	},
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
				PROTOCOL_HEADER: 'x-forwarded-proto',
				HOST_HEADER: 'x-forwarded-host',
				BODY_SIZE_LIMIT: '50M',
				RECIPES: '.test',
				OIDC_ISSUER: 'http://localhost:4181',
				OIDC_CLIENT_ID: 'lekka',
				OIDC_CLIENT_SECRET: 'secret'
			}
		},
		{
			// The same without a login
			command: 'node build',
			url: 'http://localhost:4183',
			env: { PORT: '4183', RECIPES: '.test' }
		}
	]
});
