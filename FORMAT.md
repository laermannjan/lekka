# The .lekka card format

A recipe is its steps, in the order they are done. What goes into a step, how long it
takes and what to do stand under its heading. What the words mean - what an ingredient,
a step, a preparation and a note *are*, and which word goes where - is in
[GUIDE.md](GUIDE.md); this is how they are written down.

## A whole card

```
# Zwiebelkuchen (1 Kuchen)
> source: https://example.com/zwiebelkuchen
* Eine Tarteform von 26 cm einfetten

## Teig kneten
- Mehl: 250 g
- Butter (kalt): 125 g
- Wasser (kalt): 3 EL
Die Butter ins Mehl reiben, das Wasser zugeben und rasch zusammenbringen.

## Teig kühlen (30 min)

## Zwiebeln schneiden
<
- Zwiebeln: 1 kg
Zwiebeln schälen und in dünne Ringe schneiden.

## Zwiebeln braten (20 min)
- Öl: 2 EL
In Öl bei mittlerer Hitze goldbraun braten.

## Form füllen
< Teig kühlen, Zwiebeln braten
Den Teig ausrollen, die Form damit auslegen und die Zwiebeln darauf verteilen.

## Kuchen backen (40 min)
Bei 200 °C auf der untersten Schiene.
```

## Writing it

Before the first step, about the whole recipe:

| Line | Meaning |
|---|---|
| `# Zwiebelkuchen (1 Kuchen)` | title, and in brackets what it yields. Exactly one |
| `> hält sich 5 Tage` | a note: worth knowing, nothing to do. Any number |
| `* Eine Tarteform einfetten` | a preparation: to know or do before the first step |

Two notes have a name in front, `> source: …` for where the recipe came from and
`> aliases: …`, separated by commas, for what else it is called.

Then the steps:

| Line | Meaning |
|---|---|
| `## Teig kühlen (30 min)` | a step: its heading, and in brackets how long all of it takes |
| `< Teig kühlen, Zwiebeln braten` | the earlier steps whose results it takes |
| `<` | it takes nothing from before: something of its own starts here |
| `- Butter (kalt): 125 g` | an ingredient added in it: name, the state it goes in as, amount |
| anything else | its text, each line a paragraph |

Blank lines and indentation mean nothing.

**A step carries on from the one before it.** That is what most steps do, so it is not
written. A `<` line is only for the two places where it is otherwise: where a strand
starts, and where strands meet.

**Everything ends up in the last step.** What no step has taken by then goes into the
last one, without a line saying so.

**A result can go into two steps.** Both name it: eggs separated once, the yolks used in
one step and the whites in another.

**Brackets hold what belongs to the thing before them:** what a recipe yields, how long
a step takes, the state an ingredient goes in as.

**The amount** is everything after the colon: a number and a unit (`250 g`), a range
(`40-60 g`), a count (`2`), or words (`nach Geschmack`). Whatever unit you write is the
unit: `3 Zweige` works like `300 g`. Leave the colon off if there is no amount.

**The text holds no amounts of the step's own ingredients.** They are shown with the
step, at whatever is being made, and one standing in the text would not scale. Times and
temperatures do belong in it, and are found there without being marked.

## Rules a reader follows

1. A line is known by how it starts: `##`, or one of `#`, `>`, `*`, `<`, `-` with a space
   or nothing after it. `-18 °C reichen` is text.
2. Before the first `##`, only `#`, `>` and `*` lines are allowed. After it, only `<`,
   `-` and text.
3. Brackets at the **end** are what the tables above say; anywhere else they are words.
4. An ingredient is split at the **first** colon.
5. After the colon: a leading number or range is the amount, the rest is the unit. No
   leading number means the whole of it is the amount, as words.
6. Numbers are `2`, `2,5` or `2.5`. Ranges are `40-60`. A fraction like `½` is read as
   words, so it does not scale.
7. A `<` line names steps by their headings, separated by commas, exactly as written, and
   only steps that stand before it. Where a heading is used twice, contains a comma or is
   only digits, the step is named by its number, counted from 1.
8. A step that takes nothing from before needs an ingredient; the first step is one.
9. Every line carries text of its own: a title, a heading, a name, something to prepare.

What breaks one of these is an error, and says on which line.

Writing a card gives one form: a blank line before each step, then its `<` line, its
ingredients, its text. A `<` line that says only what would be so without it is dropped.

## Cards from before

Until steps had headings, a card nested them: the last step outermost, and what flows
into a line indented under it.

```
# Pfannkuchen (12 Stück)

- braten 2 min je Seite
  - verrühren (von Hand)
    > {Mehl} und {Milch} glatt verrühren
    - Mehl: 250 g
    - Milch: 500 ml
  - schmelzen
    - Butter: 30 g
```

Such a card - it has `-` lines and no `##` - is still read, and written in the notation
above the next time it is saved. Its steps are listed each after what flows into it; a
verb becomes the heading and the time at its end the step's; the sentence, the remark in
brackets and a preparation indented under a step become its text. Nothing is written this
way any more.
