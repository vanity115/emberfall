# Emberfall: 99 Nights in the Forest

A browser survival game — a homage to *99 Nights in the Forest*. You are alone
in a dark forest with one campfire. Survive three nights.

## How to play

- **Move** — WASD or arrow keys.
- **E** — gather: chop trees for wood, pick up stone, gather berries, collect
  branches; by the fire with raw meat, cook it.
- **Space** — swing your spear (wolves, the Deer, rabbits). Without a spear it
  is only a shove.
- **F** — feed the fire with 1 wood (stand close). The fire has 5 levels and
  burns down faster at night — faster still in the rain.
- **R** — eat (cooked meat, then berries). **H** — use a poultice. **B** — rest
  by the fire with a bedroll (once a night).
- **1–5** — craft: spear (2 wood + 1 stone), torch (2 wood), bedroll
  (3 wood + 1 pelt), pelt coat (3 pelt), poultice (2 berries).

## Surviving

- **Hunger** falls all the time; **warmth** falls at night away from the fire.
  If either hits zero, your health drains.
- **Wolves** circle the firelight at night and close in to bite. A spear kills
  one in two hits; a pelt is yours to keep.
- **The Deer** watches from the treeline from night two. Come too close and it
  charges — 26 damage. Three spear hits bring it down.
- **Rain** nights drain the fire fast.
- Survive until dawn after the third night to win.

## Run it

```sh
node serve.ts        # http://localhost:8080/
MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

Screenshots are staged scenes: `?shot=menu`, `?shot=day`, `?shot=dusk`,
`?shot=night`. Plain canvas 2D, no libraries, no network. Sound is a tiny
WebAudio synth (`game/js/audio.js`).
