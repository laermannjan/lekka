# Lekka

A shared cookbook for a household. Every recipe is a plain [Cooklang](https://cooklang.org) file in a
folder. Lekka shows them on a phone in the kitchen: with a shopping list that adds itself up, amounts that
follow each other, steps to tick off, and all of it without a connection if need be. New recipes are written
or pasted right there. The screens are in English and German.

There is no database. Whoever is signed in may change everything.

- [GUIDE.md](GUIDE.md): how a recipe is written
- [ARCHITECTURE.md](ARCHITECTURE.md): how Lekka is built, and why

## Running it

Lekka is one container, `ghcr.io/laermannjan/lekka:latest`. It listens on port 8080, keeps the recipes in
`/recipes`, and needs to know where people sign in:

| Variable             |                                                                                                          |
| -------------------- | -------------------------------------------------------------------------------------------------------- |
| `OIDC_ISSUER`        | The address of the login provider. `none` lets everybody in who can reach Lekka                          |
| `OIDC_CLIENT_ID`     | From the login provider                                                                                  |
| `OIDC_CLIENT_SECRET` | From the login provider. Or `OIDC_CLIENT_SECRET_FILE`, the path of a file in the container that holds it |

```
docker run -d --name lekka -p 8380:8080 -v /path/to/recipes:/recipes \
  -e OIDC_ISSUER=https://idp.example.ts.net -e OIDC_CLIENT_ID=… -e OIDC_CLIENT_SECRET=… \
  ghcr.io/laermannjan/lekka:latest
```

`deploy/compose.yaml` does the same for Docker Compose.

### The login

Any OpenID Connect provider will do, such as [tsidp](https://github.com/tailscale/tsidp), Pocket ID or
Authelia. Add Lekka there, with `https://<address of Lekka>/sign-in/done` as the redirect address, and it
gives you the ID and the secret. Everybody who can sign in there may change every recipe, so it has to be a
provider of your own and not one that is open to all.

### The address

Lekka needs an https address, because browsers offer neither the offline copy nor a lasting sign-in without
one. `tailscale serve` or any other proxy in front of it is enough. Lekka learns its address from the
`X-Forwarded-Proto` and `X-Forwarded-Host` headers of that proxy. If yours does not send them, set `ORIGIN` to
the address.

### The folder

Lekka runs as whoever owns the recipe folder, or as `PUID` and `PGID` if they are set. If the folder belongs to
root, as it does when Docker has just created it, it is handed to user 1000. Files that are already there keep
their owner, unless Lekka may not write to one: that one is replaced when somebody saves it. Folders inside the
folder are not read.

### On Unraid

Docker → Add Container, with the image as the repository. Add these with "Add another Path, Port, Variable":

|          | In the container | On Unraid                    |
| -------- | ---------------- | ---------------------------- |
| Path     | `/recipes`       | your folder with the recipes |
| Path     | `/config`        | `/mnt/user/appdata/lekka`    |
| Port     | `8080`           | any free one, such as `8380` |
| Variable | the three above  |                              |

With Unraid's own Tailscale integration, the container gets its https address as well:

- **Use Tailscale**: on, with a hostname such as `lekka`
- **Tailscale Serve**: Serve, and **Tailscale Serve Port**: `8080`
- **Tailscale Userspace Networking**: Disabled. Otherwise Lekka cannot reach a provider in the tailnet, such
  as tsidp.

Lekka itself does not use `/config`. Unraid keeps there who the container is in the tailnet, and does not start
it without such a folder. It is also a good place for the secret: put it into a file `/mnt/user/appdata/lekka/secret`
and set `OIDC_CLIENT_SECRET_FILE` to `/config/secret`. The owner of the recipe folder has to be able to read it.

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
