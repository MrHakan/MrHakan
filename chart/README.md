# How the chart is drawn

```mermaid
flowchart LR
    A[survey.mjs] -->|asks GitHub| B[survey.json]
    B --> C[draw.mjs]
    L[lights.json] --> C
    C --> D[four charts]
    P[plans.mjs] --> C
    C --> F[a card per plan]
    S[cargo.json] --> C
    C --> G[the ship]
    C --> E[numbers in README.md]
```

`survey.mjs` asks GitHub for a year of contributions and every public repository, and saves the answer. `draw.mjs` works from that file alone, so the same survey always gives the same chart. Plain Node, no packages.

```bash
node chart/draw.mjs
```

```bash
node --test chart/chart.test.mjs
```

The [Chart workflow](../.github/workflows/chart.yml) does both every Thursday and commits the result as that week's correction. It also runs when these files change on `main`.

## Changing things

| To change | Edit |
| :-- | :-- |
| Which projects have a light, their names, texts and order | [`lights.json`](lights.json) |
| The picture on a card | that project in [`plans.mjs`](plans.mjs) |
| What the ship carries | [`cargo.json`](cargo.json) |
| The rest of the profile's words | [`../README.md`](../README.md), outside the `chart:` marks |
| Colours, day and night | [`palette.mjs`](palette.mjs) |
| What a characteristic such as `Fl G 3s 2m` says | [`lights.mjs`](lights.mjs) |

A light with a `plan` in `lights.json` gets a card, and one without gets a line under the cards. A new plan needs a picture of the same name in `plans.mjs`.

## The ship

She carries the badges. [`cargo.json`](cargo.json) lists the containers, four to a tier with the top tier first; followers, downloads and profile views on them come from the survey.

A picture in a README carries one link, so the ship is not one picture. [`ship.mjs`](ship.mjs) draws the bridge, every container, the accommodation tier by tier, the foremast and the hull as separate files, and `README.md` sets them edge to edge. That is why the line in the `chart:ship` marks has no spaces in it, and must stay that way.

She is restowed to suit the screen, never more than five high: 5 tiers of 5 on a phone, 4 of 6 on a small tablet, 3 of 8 on a desktop. The layouts are `LAYOUTS` in `ship.mjs`. Each piece has a width per layout, nothing at all where a layout has no use for it, and the line breaks where a tier is full.

Theme and screen are never asked for in one media query. GitHub rewrites such a query for readers who have fixed their theme, and they would get the wrong size. [`markup.mjs`](markup.mjs) has the way round it.

The sea bed under her is data: contributions by week over the same year. Logos are from [Simple Icons](https://simpleicons.org) (CC0), and belong to their owners.

## What is measured and what is made up

Every sounding, light, contour value and date is data. A light stands on the day its repository was created.

Between two soundings the sea floor is a guess. It is interpolated on a log scale, so 2 against 5 counts as much as 100 against 250, and bent slightly so the coast looks like a coast. The track is a real passage plan: the shortest way through that field when shoal water is expensive and every light gets a berth.

Names are placed by simulated annealing. When the last of the land scrolls off the chart, the title moves to a plate of its own.

## Type

Lettering is outlines, because an SVG in a README cannot load a font. The faces are Old Standard and Barlow Semi Condensed, both under the [SIL Open Font License](type/OFL.txt), converted by [`type/extract.py`](type/extract.py).
