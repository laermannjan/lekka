# Lekka

A shared cookbook for a household. Every recipe is a plain [Cooklang](https://cooklang.org) file in a
folder. Lekka shows them on a phone in the kitchen: with a shopping list that adds itself up, amounts that
follow each other, steps to tick off, and all of it without a connection if need be. New recipes are written
or pasted right there. The screens are in English and German.

There is no database. Whoever is signed in may change everything.

- [GUIDE.md](GUIDE.md): how a recipe is written
- [ARCHITECTURE.md](ARCHITECTURE.md): how Lekka is built, and why

## Running it

```
cd deploy
docker compose up -d
```

Compose asks for these settings, from the environment or from `deploy/.env`:

| Setting                                |                                                                                 |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| `ORIGIN`                               | The address in the browser, such as `https://lekka.example.ts.net`              |
| `OIDC_ISSUER`                          | The address of the login provider. `none` lets everybody in who can reach Lekka |
| `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` | What the provider gave you                                                      |
| `PUID`, `PGID`                         | Who Lekka runs as, if it should not be the owner of the recipe folder           |

Signing in works with any OpenID Connect provider, such as [tsidp](https://github.com/tailscale/tsidp),
Pocket ID or Authelia. Register `<ORIGIN>/sign-in/done` there as the redirect address. Everybody who can sign
in there may change every recipe, so it has to be a provider of your own and not one that is open to all.
To keep the secret in a file, mount that file and set `OIDC_CLIENT_SECRET_FILE` to its path in
`compose.yaml`.

The recipes are in `deploy/recipes`, and `compose.yaml` is the place to point to another folder. Lekka runs as
whoever owns that folder. If it belongs to root, as a folder does that Docker has just created, it is handed
to user 1000. Files that are already there keep their owner. Folders inside the folder are not read.

Lekka needs an https address, because browsers offer neither the offline copy nor a lasting sign-in without
one. `tailscale serve` is enough.

## Working on it

Node 22.18 or newer.

```
npm install
cp .env.example .env
cp -r tests/recipes recipes
npm run dev          # without a login, on http://localhost:5173
```

```
npm run check        # types
npm test             # amounts, recipes and the folder, in about a second
npm run test:app     # the finished app in a browser, with a real login provider
```

The browser tests need `npx playwright install chromium webkit` once.

## License

[AGPL-3.0-or-later](LICENSE.md)
