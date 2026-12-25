# How a recipe is written

Lekka reads [Cooklang](https://cooklang.org/docs/spec/). These are the few things it expects on top.

```
---
title: Potato soup
servings: 4
portion: bowl, bowls
tags: [soup, vegetarian]
source: https://example.com/potato-soup
image: Potato soup.jpg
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
  cooks. `{1.5%kg}` and `{1/2%tsp}` are fine, `{1,5%kg}` and `{200g}` are taken for words and not converted.
- **Brackets say in what state it is used**: `@butter{50%g}(soft)`, `#oven{}(190 °C)`.
- **A timer is for something that has to be done afterwards.** Other durations are plain text.
- **Each food is marked where one first picks it up**, and again only if more of it is added. Everything
  marked is added up.
- **A name can bend for the sentence**: `@schwarzer Pfeffer|schwarzem Pfeffer{}` is `schwarzer Pfeffer` on the
  shopping list.
- **Notes stand with the step that needs them.** A heading with nothing but notes gets no number.

`portion` is Lekka's own: what one and what several of `servings` are called. `image` is an address, or a
picture in the same folder. Other apps skip what they do not know.
