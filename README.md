# Emberfall

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/vanity115/emberfall/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/vanity115/emberfall/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Emberfall: 99 Nights in the Forest** — an original survival game that plays offline in a desktop browser from its own files. One campfire stands at the clearing's heart, and the law of the forest is simple: **the fire must not go out.**

The fire burns day and night. Feed it wood and it grows — five levels of flame, each reaching further into the dark. By day you chop wood, mine stone, pick berries, and hunt rabbits; you craft a **spear**, a **torch**, a **bedroll**, a **pelt coat**, a healing **poultice**. Wolves drop meat and pelts; meat is cooked at the fire, never eaten raw twice. At night the wolves prowl the firelight's edge and will not cross it, the cold hunts anyone who strays, and rain nights burn the fire twice as fast. And from the second night, something tall with antlers stands in the trees and watches. Linger in the dark too long and **the Deer** charges. The light is the only law. Survive 99 nights.

## Play it

Open `game/index.html` in a desktop browser — no server, no network, no build step.

- **Move** — WASD / arrow keys
- **E** — gather at trees, rocks and bushes · feed the fire beside it · sleep at your bedroll
- **SPACE / J** — swing (a spear, once crafted, hits twice as hard)
- **F** — eat your best food · **R** — cook raw meat at the fire
- **1–5** (or click) — craft: Spear · Torch · Bedroll · Pelt coat · Poultice
- **P** pause · **M** mute

## How it is made

Plain HTML, CSS and JavaScript in `game/` — no framework, no assets, everything drawn and sounded in code:

- `game/js/main.js` — state, the day/dusk/night cycle, the ever-burning campfire and its levels, crafting, combat, needs (health, hunger, warmth), rabbits, wolves, the Deer, rain nights, the HUD, crafting panel and minimap.
- `game/js/world.js` — the forest itself: layered grass and wildflowers, pines and mossy oaks, the growing campfire, the hooded survivor, rabbits, wolves, and the tall silhouette with the unblinking eyes.
- `game/js/audio.js` — every sound synthesized with WebAudio: chops, feeds, growls, thunder, a shriek.

`main.ts` builds the hand-in dossier with the vendored make.fun library; `serve.ts` is a tiny local server for development. Screenshots are staged from the game itself (`game/index.html?shot=menu|day|dusk|night`).

## License

MIT — see `LICENSE`.
