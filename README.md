# Void Survivor

A small browser survivor game. You fly a spaceship, your guns fire on their own, and you try to stay alive in a growing swarm of enemies.

It is a plain static site: two files, no build step, no libraries, no backend, no network calls.

## Run it

Open `index.html` in a browser, or serve the folder with any static file server:

```sh
python3 -m http.server 3001
```

Then open `http://localhost:3001/`.

## Menu flow

1. **Title** — game name, help text, credits, START.
2. **SHIP / LEVEL** — pick or unlock a ship, buy PERKS and TRINKETS, then LAUNCH.
3. **Game** — the run. When the ship is lost, the game over screen sends you back to SHIP / LEVEL or TITLE.

## Controls

| Key | Action |
| --- | --- |
| `W A S D` / arrow keys / touch drag | Move |
| `Space` | Fire the EMP in a run. Skip a card on level up. Open SHIP / LEVEL from the title. Launch from SHIP / LEVEL. |
| `P` or `Esc` | Pause. `Esc` also goes back from SHIP / LEVEL to the title. |
| `1` `2` `3` | Pick a level-up card |
| `R` | Reroll level-up cards. From the game over screen, open SHIP / LEVEL. |
| `Tab` | Show or hide the ship stats list in a run |
| `Enter` | Enter the menu from the title or the game over screen |

## What is in the game

- **Weapons and modules.** Up to 5 of each per run. Each level adds more power. Two linked items at Lv 5 fuse into one stronger item and free a slot.
- **Synergies.** Some weapons and modules give a bonus when you own both.
- **Level up.** Pick one of 3 cards. You get rerolls over time, from bosses, and from the SPARE ROLL trinket. You can skip a card.
- **Endless waves.** A DREADNOUGHT boss arrives at 15:00, then every 15 minutes after that. The run does not end when you win; the waves come back stronger.
- **Map.** A round arena with a purple edge ring. Items lie around the map: credit caches, repair pods, and data stashes. You must move around to find them.
- **Trackers.** 6 per run. Stand in the teal ring around a tracker for 4.5 seconds to charge it. Leaving the ring drains the charge. A full charge gives a free upgrade pick. This works like a Charge Shrine in Megabonk.
- **Minimap.** Bottom left. Shows the map circle, your ship, trackers, and items.
- **Ship stats.** Press `Tab` in a run for a list of attack, fire rate, projectiles, armor, and other stats.
- **Luck.** Raises the chance of a free-level can, better drops, and the golden credit runner.
- **EMP.** Fire with `Space`. It damages, stuns, and pushes nearby enemies and clears their shots. Upgrade it with the EMP GENERATOR perk.
- **Ships.** Six ships with different starting abilities. SCOUT, GUNNER, and WARDEN are open from the start. LANCER, HIVE, and PHOENIX unlock with credits.
- **Credits.** Earned at the end of a run, from credit caches, and from the golden runner.
- **PERKS.** Bought in SHIP / LEVEL with credits. They last forever, across runs.
- **TRINKETS.** Bought in SHIP / LEVEL with credits. They work for the next run only and are used up when you press LAUNCH.

## Save data

The game saves to `localStorage` under the key `voidSurvivorSave_v1`.

It stores: credits, perks, unlocked ships, the selected ship, and trinkets waiting for the next run. The save is read back with checks, so a broken or hand-edited save does not break the game.

To start over, clear the site data for this page in the browser. Clearing it deletes credits, perks, and unlocked ships.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | Page structure, styles, and the small load-check script |
| `game.js` | The whole game: rules, drawing, input, menu, and shop |
| `README.md` | This file |

## Notes

- The build number is shown on the title page under CREDITS (for example `BUILD 2026-12-28.15`). If the page shows a note about an old copy, reload the page.
- The game has no sound and no online features.
- There is no third-party code. All art is drawn on a canvas with code.
- `window.__voidSurvivor` is a small read-only debug hook for the browser console. It exposes the run state, the player, and the save object.
