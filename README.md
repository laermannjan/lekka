# lekka

A box for recipes. A recipe is its steps in the order they are done, each with a heading,
how long it takes, what goes in and what to do:

```
# Pfannkuchen (12 Stück)

## Teig anrühren (30 min)
- Mehl: 250 g
- Milch: 500 ml
- Eier: 2
Glatt verrühren und quellen lassen.

## Butter schmelzen
<
- Butter: 30 g

## Pfannkuchen braten (2 min je Seite)
In der heißen Butter goldgelb braten.
```

From that lekka works out the rest: everything that goes in, added up, at whatever is
being made; a shopping list; a cook mode that walks through the steps with their timers;
and the recipe as a table, after the notation on Cooking for Engineers, where rows are
ingredients and columns are time:

```
250 g  Mehl   ┐
500 ml Milch  ├ Teig anrühren 30 min ┐
2      Eier   ┘                      ├ Pfannkuchen braten 2 min je Seite
30 g   Butter ─ Butter schmelzen     ┘
```

The documents that define it: [FORMAT.md](FORMAT.md) for the file,
[LAYOUT.md](LAYOUT.md) for the table, [STYLE.md](STYLE.md) for how it looks,
[GUIDE.md](GUIDE.md) and [recipe.schema.json](recipe.schema.json) for what a recipe is
made of and how to write one from anything, by hand or by a model, and
[ARCHITECTURE.md](ARCHITECTURE.md) for how the software works.

## Running it

Node 24 or newer, for the built-in SQLite. No dependencies, no build step.

```
npm run serve        # http://localhost:8080, restarted when a server file changes
npm test
npm run check        # drive the editor in a real browser; needs Chrome
npm run show test/cards/erdkruste.lekka 2   # draw a card in the terminal, doubled
```

With [mise](https://mise.jdx.dev), which runs those same scripts under a pinned
Node and the two settings a checkout needs:

```
mise run serve       # http://localhost:8080
mise run serve 8081  # somewhere else, for one run
mise run up          # the container, on http://localhost:8380
```

`serve` watches what the server imports - `server/` and the modules it
shares with the app - and restarts on a change to any of it. The rest of `app/`
is read from disk on every request, so a browser reload is enough there. The
image starts the server directly rather than through npm, because it must not
watch and wants to be PID 1.

## Deploying it

Without cloning anything. Save this as `compose.yaml` and run
`docker compose up -d`:

```yaml
services:
  lekka:
    image: ghcr.io/laermannjan/lekka:latest
    restart: unless-stopped
    read_only: true
    cap_drop: [ALL]
    cap_add: [CHOWN, SETUID, SETGID, DAC_OVERRIDE]
    security_opt: [no-new-privileges:true]
    tmpfs: [/tmp]
    ports: ["8380:8080"]
    volumes: [lekka-data:/data]

volumes:
  lekka-data:
```

From a checkout, `cd deploy && docker compose up -d` does the same, and
uncommenting `build: ..` there builds the image yourself.

One container, no dependencies. Recipes are `.lekka` files you can read with `cat`;
everything around them lives in `data/lekka.db`, which is SQLite built into Node.
**Read [the threat model](ARCHITECTURE.md#threat-model)
first**: this is built for a network you already trust, a LAN or a VPN, and it is
not hardened for the open internet.

| variable | default | |
|---|---|---|
| `PORT` | 8080 | |
| `DATA_DIR` | `./data` | the only thing to back up |
| `ACCESS_CONTROL` | `NONE` | how much of it this instance does - see below. `LOGIN` and `GRANT` print a one-time link on first boot, which is how the first person is made |

| `CREATE_TOKEN` | unset | when set, creating a card needs `Authorization: Bearer <token>` |
| `MAX_CARD_BYTES` | 65536 | largest card accepted |
| `MAX_CREATES_PER_HOUR` | unset | creations one address may make in an hour; unset means no limit |
| `MAX_TRIES_PER_MINUTE` | unset | links one address may follow to nothing in a minute; unset means no limit |
| `TRUST_PROXY` | unset | set to `1` behind a reverse proxy, so the two limits above count the forwarded address rather than the proxy |
| `TTL_DAYS` | unset | delete what nobody has opened for this long; unset means never |

The last five are off by default, and on a network you already trust they should
stay off: the people who can reach the port are the household, and a recipe box
that starts refusing its owner is worse than no limit at all. They exist for an
instance on a public address, which needs all of them - and needs more than them.
`TRUST_PROXY` is opt-in because a forwarded address believed without being asked
for is a limit anyone walks around by typing a different name into a header.

The container has a read-only filesystem and a volume at `/data`. Mounting a
directory of your own instead is one line in `compose.yaml`, and needs no
`chown`:

```yaml
volumes:
  - ./data:/data
```

The entrypoint is root only long enough to hand `/data` to the user the server
runs as, and skips even that when the directory already belongs to them. The
server itself never runs as root. To have the cards owned by you rather than by
uid 1000, put your own ids in `deploy/.env`:

```
printf 'PUID=%s\nPGID=%s\n' "$(id -u)" "$(id -g)" > deploy/.env
```

## Adding a recipe from the phone

A shortcut in the iPhone share sheet turns a recipe page, a link, a PDF or some text
into a card. It reads the recipe into text, fetches lekka's guide from `/api/guide` -
GUIDE.md with the schema - and hands both to Apple's model, which answers with the
recipe as JSON. `POST /api/cards` takes that JSON as readily as .lekka text, writes it out
as text, and holds it to the same rules. What the model gets wrong only in form - a
line around the JSON, an amount repeated in a step's text, a time left in its heading,
a step called by half its name - is put right. Built by hand in Shortcuts, with your lekka's
address where it says `<lekka>`:

1. Turn on **Show in Share Sheet**; receive **Safari web pages, URLs, Text and PDFs**.
2. **Get Type** of *Shortcut Input*.
3. **If** *Type* contains `Safari`, or (**Any**) *Type* contains `URL`:
   **Get URLs from Input** of *Shortcut Input*, **Get Item from List** (first item),
   **Get Contents of URL** of that item, **Get Text from Input** of the contents.
   **Otherwise:** **Get Text from Input** of *Shortcut Input*.
4. **Get Contents of URL** `https://<lekka>/api/guide`.
5. **Use Model**, the Pro model. Request: the guide from step 4, a line `---`, the line
   `Write this as a lekka recipe:`, then *If Result*. Output: **Dictionary**. Anything
   you want of every recipe goes on that line too: a language, metric units.
6. **Get Contents of URL** `https://<lekka>/api/cards`, method **POST**, request body
   **File** set to the model's *Response*.
7. **If** *Contents of URL* contains `"id"`: **Get Dictionary Value** for `id`, then
   **Open URLs** `https://<lekka>/r/` followed by that value. **Otherwise:** **Show Alert**
   with *Contents of URL*. lekka answers a recipe it cannot store with the reason, in
   words, which is not a dictionary; this shows it instead of failing on it.

The page is downloaded again by the phone, so a recipe behind a cookie banner may not
make it through. A shortcut cannot sign in, so this works where `ACCESS_CONTROL` is
`NONE`; with a `CREATE_TOKEN`, step 6 adds the header `Authorization: Bearer <token>`.

## Who may open what

One setting decides, and it names the mechanism rather than how secret it feels.

| `ACCESS_CONTROL` | | |
|---|---|---|
| `NONE` | no door | everyone who reaches the port reads, writes and deletes every recipe. The library is the whole server |
| `LOGIN` | one door | everyone signed in does the same. Nothing behind the door is anybody's in particular |
| `GRANT` | one door, and owners | a recipe answers to a grant. Yours are yours; the rest you were given |

### Getting in, and letting others in

`LOGIN` and `GRANT` print a link on first boot - `Open /join#… to make the first
one` - and whoever opens it becomes the first person and picks their password.
It works once.

Whoever opens that first link **keeps the instance**: they are the one who can see
everybody on it and remove somebody. There is exactly one, which the database
enforces rather than the code remembering to, and they cannot be removed from
inside the app - not by themselves, not by anybody. An instance with nobody keeping
it has nobody who can ever remove anybody again.

Handing that over is a thing you do on the box, in the order the index requires:

```
sqlite3 data/lekka.db \
  "update people set admin = 0 where admin = 1; \
   update people set admin = 1 where name = 'Rita';"
```

After that, everything happens from **your name in the masthead**, which opens the
list of browsers you are signed in on:

- **Invite someone** hands you a link for somebody who is not here yet. They pick
  their own name and password when they open it, and arrive with an empty library.
  It works once and expires in an hour; only its hash is stored, so a lost link is
  reissued rather than recovered.
- **Sign out** on the row for the browser you are holding, **Revoke** on any other -
  the same act, aimed at a different machine. Either stops that browser reading
  anything new; neither reaches the recipes already on it.
- **People**, for whoever keeps the instance, lists everybody and removes somebody.
  Removing them ends their sessions and hands any recipe they owned to you, because
  a recipe left with no owner is one nobody could reach again.

There is nothing for adding a second browser of your own, because signing in is that
already.

Recipes made while `ACCESS_CONTROL` was `NONE` belong to nobody, and under `GRANT` a
recipe nobody owns is one nobody can reach. Whoever keeps the instance takes them, on
every start rather than only the first, so turning the door off for an afternoon and
back on again does not strand what was written in between. The log says how many.

Under `GRANT` a grant is one row saying *this person may do this, until taken back*.
`Share` on a recipe you own lists everyone who holds it, and offers everybody else on
the instance with what they already hold beside their name - so choosing is done with
the answer in front of you. Choosing somebody who already holds something changes what
they hold rather than adding a second row, and taking it back from one of them takes it
back from one of them.

**Sharing is by name, and only inside the instance.** There is no way to hand a recipe
to somebody with no account here. A recipe's address is `/r/<id>` and the id is a name
rather than a secret: it opens for whoever a grant names, and answers 404 to everybody
else, signed in or not.

## The data directory

```
data/cards/dinkelquarkbrot-7kmq2rxvbn.lekka    the recipe, and the only file
data/lekka.db                                  everything else
```

A recipe is a file you can `cat`, `grep`, `diff` and restore by hand. Its id, its
dates, who owns it, who else may open it, and who is signed in are rows in
`lekka.db`, which is the SQLite built into Node - still no dependencies.

Back this directory up. It is the only copy, the database included.
