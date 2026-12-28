# Handoff: Void Survivor -> Google Antigravity

This folder is ready to open in Google Antigravity. `AGENTS.md` is read automatically as workspace rules. This file tells you where the project stands.

## Open it

1. Unzip the packet.
2. In Antigravity, click **New Project**, then **Add Folder**, and pick the `void-survivor` folder.
3. Optionally, for git history: `git clone repo.bundle void-survivor-git` (the bundle has the full commit history).
4. Run it: `python3 -m http.server 3001` in the folder, then open `http://localhost:3001/`.

Build number at handoff: **BUILD 2026-12-28.15**

## What the game is

A survivor-like game (Vampire Survivors style) with a spaceship. You move, your ship fires on its own, you collect XP, pick upgrades, and survive a growing swarm. It is two static files, no dependencies:

- `index.html` — shell, CSS, all overlays, a small load-error script.
- `game.js` — everything else (one IIFE, about 2,200 lines).
- `README.md` — player-facing overview (how to run, controls, features).

## Menu flow

`title` -> `SHIP / LEVEL` -> `game`; game over -> `SHIP / LEVEL` or `TITLE`.

- **Title** (`#title`): name, help, START button, credits, build line. Enter or Space opens SHIP / LEVEL.
- **SHIP / LEVEL** (`#hangar`): top bar (title, credits, LAUNCH [SPACE], BACK). Three columns: ships, PERKS, TRINKETS. Fits one screen at 832×623 and wider. Space launches the run. Escape goes back to title.
- **Game**: HUD + canvas. `Tab` toggles the ship stats list. `P`/Escape pauses.

## Features (all working at handoff)

- 5 weapon slots + 5 module slots. 12 base weapons, 19 base modules.
- Fusion: two linked items at Lv 5 merge into one stronger item (14 fused items) and free a slot.
- 15 synergies when you own both items of a pair.
- Level-up cards: 3 choices, rerolls (2 at start, +1 every 3 minutes, +1 per boss), free skip.
- Endless waves. DREADNOUGHT boss at 15:00, then every 15 minutes. No run end on boss kill.
- 6 ships with different starting stats/items. Free: SCOUT, GUNNER, WARDEN. Credit unlock: LANCER 200, HIVE 350, PHOENIX 500. Each has its own hull colors/shape.
- PERKS (10, permanent, credits) and TRINKETS (8, one run only, used up at launch).
- Round map: radius 3000, purple edge ring, player clamped to it.
- Map items: 16 credit caches, 8 repair pods (+40 hull), 12 data stashes (XP), scattered in the ring 450..2820.
- 6 trackers per run, like Charge Shrines in Megabonk: stand inside the 150-radius teal ring for 4.5 s; leaving drains charge fast; a full charge gives one free upgrade pick. Drawn with bubble, progress ring, pulse.
- Minimap: canvas-drawn, bottom left above the build slots, see-through; shows arena circle, player, trackers (teal, gray when used), items by color.
- Stats list: Tab, top right, 18 rows (ship, attack, fire rate, projectiles, pierce, range, crit chance, crit damage, max hull, armor with damage cut, repair, speed, pickup, XP gain, luck, credits, shield, EMP level).
- EMP on Space: upgradeable via perk and the EMP CAPACITOR trinket.
- Luck: raises can drop chance (`0.0005 + 0.0005 * luck`), golden runner chance, and cache rewards.
- Credits: earned at run end, from credit caches, and from the golden runner.
- Save in `localStorage` key `voidSurvivorSave_v1`, validated on load (bad saves fall back to defaults).

## Recent design decisions (do not undo without a reason)

- The old-page auto-swap was removed on request: no fetch, no document.write. Only the page check + reload note stays.
- Trinkets were added as one-run purchases. PERKS stay permanent.
- The shop was folded into the SHIP / LEVEL page; there is no separate shop window.
- LAUNCH was moved to the top because it sat at the bottom of a long scroll list and was hard to click.
- Menu keys: Space is the main action key (title -> hangar, hangar -> launch, in-run EMP / skip card). `openHangar()` blurs focus so Space cannot re-trigger a hidden button.
- Stats panel and minimap are see-through so the player can still see enemies.

## Known limits and possible next steps (ideas only, not requested)

- No automated tests. Only `node --check game.js` and manual browser checks.
- No sound, no export/import of the save, no high-score list.
- Enemies spawn around the player even when the player is at the map edge (they start outside the ring). Could be clamped or shown on the minimap.
- Ship unlock happens only on the SHIP / LEVEL page; no separate ship info window.
- Trinkets are all consumed at launch; there is no way to remove a pending trinket.
- Map items roll fresh each run with no seed; no biome or map variants.
- Possible future work: more ships/trinkets/items, challenge trackers, elite variants, mobile layout passes, a small test harness, touch buttons.

## How to verify a change quickly

1. `node --check game.js`.
2. Serve the folder and open it in a browser.
3. Check the build line changed (if you edited `index.html`).
4. Flow: title -> Space -> SHIP / LEVEL -> buy perk -> pick ship -> Space -> run for 10 s.
5. In the run: Tab for stats; move to a tracker and hold for 4.5 s; collect a gold cache; check minimap.
6. Console: no errors except the normal `favicon.ico` 404.
7. For save safety: set `localStorage.voidSurvivorSave_v1` to a broken value, reload; the game must still load with zeros.

## Git

- Full history is in `repo.bundle` (branch `freebuff/772743bc81ffc72a27034dc4`, last commit `8856a8a`).
- The plain files in this folder are the same as the last commit.

## Files in this packet

- `index.html`, `game.js` — the game
- `README.md` — overview for players/developers
- `AGENTS.md` — always-on workspace rules for Antigravity
- `HANDOFF.md` — this file
- `repo.bundle` — git history
- `MANIFEST.txt` — file list with SHA-256 checksums
