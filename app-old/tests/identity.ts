import { Provider } from 'oidc-provider';

/** A real OpenID Connect provider for the tests. Any name signs in, any password will do. */
new Provider('http://localhost:4181', {
	clients: [
		{
			client_id: 'lekka',
			client_secret: 'secret',
			redirect_uris: ['http://localhost:4180/sign-in/done']
		}
	],
	claims: { profile: ['name'], email: ['email'] },
	// Puts the name into the ID token, as tsidp and most others do
	conformIdTokenClaims: false,
	findAccount: (_, id) => ({ accountId: id, claims: () => ({ sub: id, name: id }) }),
	cookies: { keys: ['test'] }
}).listen(4181);
