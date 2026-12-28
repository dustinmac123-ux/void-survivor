# Void Survivor — workspace rules

These rules apply to every change in this project.

## The project

Void Survivor is a small browser survivor game (Vampire Survivors style, with a spaceship).
It is a plain static site: **two files only**, `index.html` and `game.js`.
No build step, no dependencies, no package manager, no backend, no network calls.
All art is drawn in code on one 2D canvas.

## How to run and check

- Run locally: `python3 -m http.server 3001`, then open `http://localhost:3001/`.
- Syntax check: `node --check game.js`.
- There are no automated tests. To check a change, load the page in a browser:
  - title page shows `BUILD <date>`
  - press Space (title -> SHIP / LEVEL), press Space again (launch)
  - buy a perk or trinket, pick a ship, press Tab for stats
  - console has no errors (a missing `favicon.ico` 404 is normal)
- Test the SHIP / LEVEL page at **832×623** and at a wide size (1920×1080). The page must fit on one screen with no scrolling at those sizes.
- After an edit, bump the build number in **both** places in `index.html`:
  - `#buildTag` text (`BUILD YYYY-MM-DD.N`)
  - the script tag (`game.js?v=YYYY-MM-DD.N`)

## Rules that must not be broken

1. **Simple English for the player.** All UI text is short, common words, active voice. Keep it that way.
2. **No old-page swap.** `game.js` starts with a page check. If any id in `NEED_IDS` is missing, it sets `window.__voidStale`, shows `#staleMsg` ("This page is an old copy. Reload...") and stops. Do **not** add `fetch`, `document.write`, or page replacement. The inline script in `index.html` shows `#loadErr` if `window.__voidSurvivor` is missing after load and `window.__voidStale` is not set.
3. **Keep `NEED_IDS` in sync.** When you add or remove an element id that the game reads, update `NEED_IDS` at the top of `game.js` (and the `document.getElementById` lines).
4. **Menu flow is fixed: title -> SHIP / LEVEL -> game.**
   - `#title` (title page), `#hangar` (SHIP / LEVEL page), `#gameover` (buttons go to SHIP / LEVEL or TITLE).
   - Space on title opens SHIP / LEVEL. Space on SHIP / LEVEL launches the run. Space in a run fires EMP / skips a card.
   - `openHangar()` blurs the focused element so Space can never re-trigger a hidden button.
   - LAUNCH and BACK must stay at the **top** of the SHIP / LEVEL page. They were once at the very bottom of a long list and users could not click them. Do not put them back there.
5. **SHIP / LEVEL page fits one page.** Three columns at 760 px and wider: ships (2×3 cards + next-run trinkets), PERKS list, TRINKETS list. Under 760 px it stacks to one column and may scroll. The top bar holds title, credits, LAUNCH [SPACE], BACK.
6. **Trinkets are one-run only.** Bought in SHIP / LEVEL, stored in `save.trinkets`. `startRun()` moves them into `resetRun(trinkets)` and clears `save.trinkets`, so they are used up at launch. Do not make them permanent.
7. **Save data is validated.** `localStorage` key `voidSurvivorSave_v1` holds `{ credits, perks, ships, ship, trinkets }`. On load, numbers are floored and clamped to >= 0, flags must be `true`/`1` in plain objects (arrays rejected), and `ship` must be a string. Keep this validation. Never put save strings into `innerHTML`.
8. **No new dependencies and no network.** No CDN, no analytics, no external fonts, no images. If you add HTML, build it with `textContent`/DOM calls or from constant data only.
9. **No sound unless asked.** No backend, no deploy, no git push unless the user asks.

## Code map (`game.js`, one IIFE, all in one file)

- Top: `NEED_IDS` page check.
- Setup: canvas resize, small math helpers.
- DOM refs, then `SHIPS`, `TRINKETS`, `PERKS`, save load + validation, `SHIP_BY_ID`.
- Ship/shop UI: `shipUsable`, `currentShip`, `renderShips`, `pickShip`, `renderTrinketLine`, `updateCreditsUI`, `makeRow`, `renderShop`, `buyPerk`, `buyTrinket`.
- Menu: `openHangar`, `showTitle`, `startRun`.
- Stats list (Tab): `STAT_DEFS`, `statEls`, `updateStats`, `toggleStats`.
- Input: key set, pointer (touch drag), keydown handler (menu and game keys).
- Constants: `BOSS_TIME = 900`, `BOSS_INTERVAL = 900`, `MAX_ENEMIES = 260`, `MAX_SLOTS = 5`, `FUSE_LVL = 5`, `DRONE_R = 78`, `MAP_R = 3000`, `TRACKER_N = 6`, `TRACKER_RADIUS = 150`, `TRACKER_TIME = 4.5`, `PICKUP_DEFS`.
- `state` object, module-level arrays (`bullets`, `enemies`, `gems`, `trackers`, `pickups`, ...).
- Data tables: `BASE_UPGRADES` (12 weapons + 19 modules), `FUSED_UPGRADES` (14), `SYNERGIES` (15), `ENEMY_TYPES` (8).
- Run setup: `baseStats` (perks + ship `apply` + trinket `apply`), `recompute`, `scatterMap` (6 trackers, 16 credit caches, 8 repair pods, 12 data stashes, all in ring 450..MAP_R-180), `collectPickup`, `resetRun(trinkets)`, `startRun`.
- Build HUD, level-up cards (`rollChoices`, `showChoices`, `pickUpgrade`, `tryFuse`), reroll, skip.
- Helpers: `addParticles`, `damageEnemy`, `hurtPlayer`, `die`, `endRun`, weapons (`fireBullets`, `fireChain`, `pulseNova`, `fireLaser`, `orbitalStrike`, `empCooldown`, `empLevel`, `useEmp`, `spawnVortex`).
- `update(dt)`: movement + arena clamp, camera, spawning/waves/boss, weapons, enemies, bullets, pickups, trackers, canvas effects.
- `render()`: stars, arena edge ring, pickups, trackers, cans, gems, enemies, bullets, player ship (per-ship hull shape/colors via `shipHull`), boss bar, `drawMinimap()` (bottom left, above the build slots), banner, damage flash.
- Loop: `frame(now)`; `resetRun()` once at load; `window.__voidSurvivor` debug hook at the end.

## UI layout inside a run (keep clear of each other)

- Top bar: hull bar (left), timer (center), kills/level/luck (right).
- Boss health bar: centered at y=56..68.
- Stats list (`#statPanel`): right side, top 76 px, 184 px wide, see-through, toggled by Tab.
- Minimap: drawn in canvas, bottom left, above WPN/MOD slots, see-through.
- Build slots: bottom left; EMP bar: bottom right; XP bar: bottom edge.

## Known quirks (not bugs, do not "fix" without asking)

- Ship id `hive` and fused item id `hive` share a name, but they live in separate maps (`SHIP_BY_ID` and `ITEM_BY_ID`).
- Enemies can spawn outside the arena ring and fly in. Only the player is clamped to `MAP_R`.
- `window.__voidSurvivor` is a console debug hook and is left in on purpose for testing.

## Reply style to the user

- Use simple English: short sentences, active voice, common words, one idea per sentence.
- Say what you changed first. Then say what you checked and what you could not check.
- Do not claim something works unless you ran it or saw it.
