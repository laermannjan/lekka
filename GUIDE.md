# Writing a lekka recipe

How to turn any recipe - a web page, a photo of a book, a PDF, a few lines of text, an
idea - into a lekka recipe. Written for whoever does it, a person or a model. The result
is one JSON object, valid against `recipe.schema.json`.

## What it is made of

- An **ingredient** is something you can take in your hand without having done any work
  on it. It has a **name**, an **amount**, and now and then a **state** it goes in as:
  water at 35 °C.
- A **step** is one logical group of instructions on a set of things: ingredients added
  now, what earlier steps made, or both. It has a **heading** that names what comes out of
  it, a **time** if it takes one worth knowing, its **ingredients**, and a **text** that
  says what to do.
- A **preparation** is what must be known or done before the first step, and of which
  nothing ends up in the food: when to start, a tin to grease, an oven to heat.
- A **recipe** is a title, what it makes, its preparations, and its steps in the order
  they are done. Everything ends up in the last step.

## What lekka works out

Write each fact once, in its one place. lekka does the rest, so never write any of it:

- the ingredient list and the shopping list: every ingredient of every step, added up by
  name
- the amounts within the steps, scaled to however much is being made: an ingredient's
  amount stands in its `amount` and nowhere else
- the timers, from each step's time
- the table of what flows into what, from the order of the steps

## What goes where, and why

Ask these questions of every word in the source, from the top. The first yes decides.

| Ask | Then it is | Examples |
|---|---|---|
| Would I buy something else without it? | the ingredient's `name` | wheat flour type 550, black pepper, coarse rye meal, brown sugar |
| Does it make work? | a step, or part of a step's `text` | chop the nuts, dice the onions, melt the butter, separate the eggs |
| Is it simply so the moment it goes in? | the ingredient's `state` | 35 °C, boiling, cold, at room temperature |
| Is it how, how hot, or until when? | the step's `text` | over medium heat, until golden, at 220 °C, covered |
| Is it how long all of the step takes? | the step's `time` | 12-16 h, 20 min, 2 min per side |
| Must it happen before the first step, for none of the food? | a preparation | start the evening before, grease a tin |
| Is there nothing to do about it? | a note | keeps 5 days, goes well with soup |

So "2 onions, finely diced" is the ingredient `onions`, amount `2`, and "Dice the onions
finely" in the text of a step. "100 g chopped walnuts" is `walnuts`, `100 g`, and "Chop the
walnuts" - unless the source means the ones that are sold chopped.

## When a new step begins

Only for one of two reasons:

1. **Something new goes in after a state has been reached.** Fry the onions until glassy;
   then the rice goes in. That is two steps.
2. **Waiting begins or ends.** Knead; let it rise for 1 h; shape. That is three steps.

Otherwise it is the same step, however many verbs it takes: "Mix flour and salt, add the
water and knead until smooth" is one step with three ingredients. Because of the second
reason a step never has more than one time.

An ingredient belongs to the step in which it goes in, not to where the source first
mentions it. Used in two steps, it is an ingredient of both, each with its own amount: 300 g
flour in the starter and 60 g in the dough. The same when only part of it goes in now and
the rest later.

## How the steps hang together

List the steps in the order a cook does them. Each one carries on from the one before it,
and nothing needs to be said about that.

`from` is only for the two places where that is not so. It names earlier steps by their
headings, exactly as written:

- **Something starts that has nothing to do with the step before** - a sauce, a filling, a
  second dough. Its first step has `"from": []`.
- **Things come together.** The step that does it names what it takes: `"from": ["Chill
  the dough", "Mix the filling"]`.

A result can go into two steps. After "Separate the eggs", one step takes the yolks and a
later one the whites: both name `"Separate the eggs"` in `from`, and their texts say which
part. A sauce served on the side comes together with the rest at the latest in the last
step, "Serve".

## The fields

**`step`**, the heading: two to four words that name what comes out of the step: "Make the
dough", "Chill the dough", in German "Sauerteig ansetzen", "Teig ruhen lassen". Later texts
call the result by that name: "the dough". No numbers, no time, no temperature.

**`time`**: how long all of the step takes, as a number and `s`, `min` or `h`: `30 min`,
`12-16 h`, `1.5 h`, `2 min per side`. Only when the cook has to wait or watch the clock;
"chop the onions" has none. Shorter times within a step belong in its text.

**`ingredients`**: what goes in during this step, in the order it goes in. Leave it out when
nothing new does.

- `name`: a noun and what tells it from others on the shelf. The same thing has the same
  name in every step, or it is not added up.
- `amount`: the source's: `300 g`, `2 tsp`, `40-60 g`, `2`, `to taste`. Decimals, no
  fractions: `0.5 l`. Leave it out when there is none, and never make one up.
- `state`: almost always how warm it is. Rarely needed.

**`text`**: what to do, in full sentences, as you would tell somebody standing next to you.

- Say only what heading, time and ingredients do not say already. When they say it all, as
  for "Chill the dough", 30 min, leave the text out.
- When everything goes in at once, do not list it again: "Knead until smooth."
- Name an ingredient when something is done to it alone, and never with its amount.
- Say what is done meanwhile in the step it is done during: "Meanwhile heat the oven to
  220 °C."
- Write heat and shorter times as numbers: "15 min at 250 °C, then 190 °C."

**`title`**, and **`yields`**: a number and what of, `12 pancakes`, `1 loaf`.
**`preparations`**: short sentences, in the order they are done. **`source`**: its address.
**`aliases`**: other names somebody might search for it under. **`notes`**: what is worth
knowing and not to be done.

Write in the language of the source and keep its units, unless you are asked for others.
Do not use round brackets in names and headings, nor a colon in an ingredient's name.

## Edge cases

- **Boiling water.** Putting the kettle on is trivial, so it is a state: `water`, `boiling`.
- **Butter at room temperature.** It is simply so when it goes in, so it is a state - but
  somebody has to think of it in time, so there is a preparation as well: "Take the butter
  out of the fridge 1 h before."
- **Melted butter.** That is work: "Melt the butter" in the text of the step that needs it,
  or a step of its own when it has to cool.
- **Beans soaked overnight.** They end up in the food, so it is a step: "Soak the beans",
  `12 h`. "Start the evening before" is the preparation.
- **Heating the oven.** Nothing of it ends up in the food. When baking begins at once it is a
  preparation; otherwise the text of the step before says "Meanwhile heat the oven to 200 °C."
- **A pinch of salt here, more there.** Two ingredients, in two steps, both named `salt`.

## Example

From this source:

> **Onion tart.** For the dough, rub 125 g cold butter into 250 g flour and a pinch of salt,
> add 3 tbsp cold water and chill for 30 minutes. Peel and thinly slice 1 kg onions and fry
> them in 2 tbsp oil over medium heat for 20 minutes until golden. Whisk 3 eggs with 200 ml
> cream and 1 tsp salt and stir in the onions. Heat the oven to 200 °C. Roll out the dough,
> line a greased 26 cm tin, pour in the filling and bake for 40 minutes on the lowest rack.

```json
{
  "title": "Onion tart",
  "yields": "1 tart",
  "source": "https://example.com/onion-tart",
  "aliases": ["Zwiebelkuchen", "quiche"],
  "preparations": ["Grease a 26 cm tart tin"],
  "steps": [
    {
      "step": "Make the dough",
      "ingredients": [
        { "name": "flour", "amount": "250 g" },
        { "name": "salt", "amount": "1 pinch" },
        { "name": "butter", "state": "cold", "amount": "125 g" },
        { "name": "water", "state": "cold", "amount": "3 tbsp" }
      ],
      "text": "Rub the butter into the flour and salt, add the water and bring together quickly."
    },
    { "step": "Chill the dough", "time": "30 min" },
    {
      "step": "Slice the onions",
      "from": [],
      "ingredients": [{ "name": "onions", "amount": "1 kg" }],
      "text": "Peel the onions and slice them thinly."
    },
    {
      "step": "Fry the onions",
      "time": "20 min",
      "ingredients": [{ "name": "oil", "amount": "2 tbsp" }],
      "text": "Fry in oil over medium heat until golden. Meanwhile heat the oven to 200 °C."
    },
    {
      "step": "Mix the filling",
      "ingredients": [
        { "name": "eggs", "amount": "3" },
        { "name": "cream", "amount": "200 ml" },
        { "name": "salt", "amount": "1 tsp" }
      ],
      "text": "Whisk the eggs with cream and salt, then stir in the fried onions."
    },
    {
      "step": "Fill the tin",
      "from": ["Chill the dough", "Mix the filling"],
      "text": "Roll out the dough, line the tin with it and pour in the filling."
    },
    { "step": "Bake the tart", "time": "40 min", "text": "On the lowest rack, until golden." }
  ]
}
```

Why it is so: chilling is waiting, so it is a step of its own, and heading and time say all
there is to say. Slicing the onions is work, so it is a step and not a word behind the
onions; it has nothing to do with the dough, so it starts with `"from": []`. The oil goes in
once the onions are sliced, so frying is a new step. The dough and the filling meet in the
tin, which is the only other place that needs a `from`. No text holds an amount, and
`salt` has one name in both its steps.

## Before you finish

- One JSON object, valid against `recipe.schema.json`, and nothing around it.
- Every ingredient of the source is there, with the source's amount, in the step it goes into.
- No work hides in a `name` or a `state`: nothing chopped, diced, peeled or melted.
- No amount of an ingredient stands in a `text`.
- No step has two waits, and none exists that adds nothing and changes nothing.
- Read from the top, headings and texts are the recipe as a cook would tell it.
