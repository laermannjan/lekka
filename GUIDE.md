# How a recipe is written

Lekka reads [Cooklang](https://cooklang.org/docs/spec/). These are the few things it expects on top.

```
---
title: Potato soup
servings: 4
portion: bowl, bowls
tags: [soup, vegetarian]
source: https://example.com/potato-soup
---

> Tastes even better the next day.

== Cut the vegetables ==

Peel @potatoes{800%g} and dice them. Slice @leek{1}.

== Boil ==

Bring @stock{1%l} to the boil in a #large pot{}. Add the vegetables and simmer for ~{20%min}.

> Done when a fork goes in without any effort.
```

- **One heading is one step.** If it needs two headings or two timers, it is two steps. Cutting is a step of
  its own.
- **The name says what one buys or fetches**: `@ground almonds{100%g}`, `#loaf tin (30 cm){}`.
- **Braces say how much**: `{200%g}`, `{40-60%g}`, `{=1}` for an amount that stays the same however much one
  cooks. `{1.5%kg}`, `{1,5%kg}` and `{1/2%tsp}` are fine, but `{200g}` is taken for words and not converted.
  Other Cooklang apps only know the point.
- **Brackets say in what state it is used**: `@butter{50%g}(soft)`, `#oven{}(190 °C)`.
- **A timer is for something that has to be done afterwards.** Other durations are plain text.
- **Each food is marked where one first picks it up**, and again only if more of it is added. Everything
  marked is added up.
- **A name can bend for the sentence**: `@schwarzer Pfeffer|schwarzem Pfeffer{}` is `schwarzer Pfeffer` on the
  shopping list.
- **Notes stand with the step that needs them.** A heading with nothing but notes gets no number.

Between the dashes at the top, there is only one colon in a line, after the name. A second one is only fine
inside of a word, as in `https://`. Without `servings`, the recipe is for one.

`portion` is Lekka's own: what one and what several of `servings` are called. Other apps skip what they do
not know.

## Pictures

A picture is a file next to the recipe, named [as other Cooklang apps expect it](https://cooklang.org/docs/conventions/):

- `Potato soup.jpg` shows the finished dish.
- `Potato soup.2.jpg` shows step 2.

They can be added in Lekka with the picture button of a recipe, or put into the folder. When steps move in Lekka's editor,
their pictures move with them. Whoever changes a recipe with another program has to rename them.

`image: https://example.com/soup.jpg` in the head of a recipe is for a picture of the dish that is somewhere
else. An own one comes first.
