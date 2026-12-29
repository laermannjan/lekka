# How Lekka is built

The server keeps files and checks who is asking. Everything else happens in the browser, so that it works
without a connection.

## Decisions

| Question                            | Decision                                                           | Because                                                                                        |
| ----------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| What is the original?               | One `.cook` file per recipe in a folder                            | It can be read, backed up and used by other programs, even without Lekka                       |
| Whose cookbook is it?               | One for all. Whoever is in may change everything                   | Rights are a lot of code. A folder per person can be added later                               |
| How does one sign in?               | OpenID Connect, or not at all. The name travels in a signed cookie | No passwords, no invitations, nothing to store. At home, no login may be enough                |
| What works offline?                 | Reading, converting, ticking off. Not changing recipes             | Merging two versions of a recipe would be the hardest part of the app                          |
| What if two people change a recipe? | The second one is warned                                           | Nothing is lost silently, and one comparison is enough                                         |
| What if somebody regrets a change?  | The server keeps what was there before, for `KEEP_DAYS` days       | A phone would forget it with the next message, and might not even hear that something changed  |
| What if an answer gets lost?        | One asks again, for the very same thing                            | Every change names the version it starts from, so the server knows what is already done        |
| Who reads Cooklang?                 | The official parser, in the browser                                | It also says where in the text an amount stands, which is all it takes to change one           |
| What does a device remember?        | Ticks and "for 6", until 60 hours after the last look              | It is about one cooking. The recipe itself belongs to everybody                                |
| What does changing an amount do?    | In a recipe, everything follows. In its editor, nothing does       | One place to cook, one to correct. Nobody has to say which of the two they mean                |
| Why are there no dialogs?           | Everything is on the page or a page of its own                     | On a phone, the keyboard and the page behind a dialog move in ways a web page hardly learns of |
| Who owns the files?                 | Lekka runs as the owner of the folder                              | Other programs and people have to get at the files as well                                     |
| Whose picture is it?                | The number of its step is in the file name                         | It is how Cooklang does it. Lekka renames the files when steps move                            |
| Why SvelteKit?                      | Amounts, ticks and settings show everywhere at once                | One project and one language for browser, server and offline copy                              |

## Where things are

|                              |                                                                            |
| ---------------------------- | -------------------------------------------------------------------------- |
| `src/lib/recipe.ts`          | Turns the text of a file into steps and a shopping list, for any amount    |
| `src/lib/write.ts`           | Changes amounts in that text, and nothing else                             |
| `src/lib/amount.ts`          | Adds, converts, shows and reads amounts                                    |
| `src/lib/convert.ts`         | What everything becomes when somebody has more or less of one food         |
| `src/lib/insert.ts`          | Writes the signs of Cooklang for the buttons of the editor                 |
| `src/lib/pictures.ts`        | Which picture belongs to which step, also after a change                   |
| `src/lib/api.ts`             | What browser and server say to each other                                  |
| `src/lib/change.ts`          | Changes and deletes a recipe, and offers to take that back                 |
| `src/lib/compare.ts`         | Says what is different about an earlier version                            |
| `src/lib/device.svelte.ts`   | What a device remembers: ticks, amounts, drafts                            |
| `src/lib/Roll.svelte`        | The part of a screen that scrolls. The page itself never does              |
| `src/lib/marks.ts`           | What stands out in a recipe: the forms, colours and themes there are       |
| `src/lib/settings.svelte.ts` | How recipes look on a device, and how to take a change of that back        |
| `src/colors.css`             | Every colour in light and dark, checked by `src/colors.test.ts`            |
| `src/lib/language.ts`        | What the screens say, in English and German                                |
| `src/lib/*.svelte`           | The parts a screen is made of                                              |
| `src/lib/server/cookbook.ts` | The folder: list, save, remove, and never overwrite somebody else's change |
| `src/lib/server/versions.ts` | What recipes were like before a change, until it is too old                |
| `src/lib/server/login.ts`    | Signing in, and the cookie that remembers it                               |
| `src/lib/server/setup.ts`    | Reads the settings and connects the ones above                             |
| `src/routes/`                | One folder per address. `(cookbook)` holds the pages that need the recipes |
| `src/service-worker/`        | The app and the last seen recipes, for when there is no connection         |

Files are read and written synchronously. They are small, and it means nothing can slip in between comparing
a recipe and overwriting it. This holds as long as only one Lekka writes to a folder. Other programs may
change files at any time, and Lekka will notice.

Taking something back is not the opposite of a change but the same thing once more: the recipe becomes what it
was in a certain version, and what is there now is kept as well. A deleted recipe is one that only has earlier
versions, so there is no mark for it that somebody would have to look after.

An open app starts with what the device saw last and asks the server right after. After an update of Lekka,
a device therefore shows the old version once more. It fetches the new one meanwhile, and starts it as soon as
somebody goes to another screen.

The page is a frame as high as the window, and only the content between its buttons scrolls. So nothing has to
be calculated to keep a bar at the bottom, and it cannot slip when somebody pulls at the edge. An iPhone still
moves the whole page if a field would be below its keyboard. That is why a field is in the upper half of the
screen before it gets the focus.

## What to keep to

- One file, one job. An abstraction comes with its second real use, not before.
- For security and standards, take what exists: the login, Cooklang.
- A test earns its place by catching something that would hurt: a wrong amount, a lost recipe, an open door,
  or a way through the app that no longer works. It uses real recipe files, a real folder, a real login and
  a network that can lose answers.
