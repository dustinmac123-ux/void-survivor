# Void Survivor

**Playtest online:** https://dustinmac123-ux.github.io/void-survivor/

A neon browser space survivor game. You fly a spaceship, your weapons fire on their own, and you stay alive against a growing swarm of enemies.

It is a plain static site: two core files (`index.html` and `game.js`), no build step, no external libraries, no backend, and no network calls. All visuals are drawn on a 2D canvas and all music and SFX are synthesized live with the Web Audio API.

## Run it

Open `index.html` in a browser, or serve the folder with any static file server:

```sh
python3 -m http.server 3001
```

Then open `http://localhost:3001/`.

## Menu flow

1. **Title** — game name, controls, credits, START (`Space` or `Enter`).
2. **SHIP / LEVEL** — pick or unlock from 16 ships, buy permanent PERKS and one-run TRINKETS, then LAUNCH (`Space`).
3. **Game** — the run. When your ship is lost, the game over screen sends you back to SHIP / LEVEL (`Space`, `Enter`, or `R`) or TITLE.

## Controls

| Key | Action |
| --- | --- |
| `W A S D` / arrow keys / touch drag | Move (or use the on-screen virtual thumbstick with Mobile Controls ON) |
| `TOUCH: ON/OFF` / `MOBILE CONTROLS` | Toggle on-screen virtual joystick and touch buttons (`EMP`, `STATS`, `PAUSE`) |
| `Space` | Open SHIP / LEVEL from title or game over. Launch from SHIP / LEVEL. Fire EMP in a run. Skip a level-up card. |
| `P` or `Esc` | Pause. `Esc` also goes back from SHIP / LEVEL to the title. |
| `M` | Toggle music and SFX on or off |
| `1` `2` `3` | Pick a level-up card |
| `R` | Reroll level-up cards. From game over, open SHIP / LEVEL. |
| `Tab` | Show or hide the ship stats list in a run |
| `Enter` | Enter SHIP / LEVEL from the title or game over screen |

## What is in the game

- **16 weapons and 16 matching ships.** Every base weapon has its own ship with a distinct hull shape, color scheme, passive bonus, and starting weapon at Lv 2 (plus starting **VAMPIRISM Lv 1** and **THORNS PLATING Lv 1**). Four ships (**GUNNER**, **HIVE**, **LANCER**, **WARDEN**) are unlocked from the start; 12 more unlock with credits (**VALKYRIE**, **VOLT**, **SAPPER**, **HORNET**, **RAZOR**, **APEX**, **SINGULAR**, **ENGINEER**, **SNIPER**, **BREAKER**, **REAPER**, **PHOENIX**).
- **Weapons, modules, fusions, and synergies.** Hold up to 5 weapons and 5 modules per run across 16 base weapons and 26 base modules (including attack speed, weapon/shot size, bullet speed, damage up, piercing, thorns, crit chance, crit damage, orbiting healing bots, and vampirism). Two linked items at Lv 5 fuse into one stronger item (20 fusions) and free a slot. 24 synergies grant extra bonuses when you own both items of a pair.
- **Level up cards & 7 rarity tiers.** Pick one of 3 large cards. Every card rolls a rarity tier (**COMMON**, **UNCOMMON**, **RARE**, **EPIC**, **LEGENDARY**, **DIVINE**, or **GODLIKE**), boosted by Luck. Weapon cards roll 1–4 weapon-specific stat boosts (damage, projectiles/count, size, attack speed, pierce) that stack on each new copy. Module cards scale their stat bonuses by rarity and stack with each copy. You earn rerolls over time, from bosses, from the `TACTICAL DECK` perk, and from the `SPARE ROLL` trinket. You can skip any card for free.
- **Endless waves and bosses.** A DREADNOUGHT boss arrives at 15:00 and every 15 minutes after that, scaling with each kill. The run does not end on a boss kill; waves return stronger.
- **Round arena and map pickups.** Explore the round arena (bounded by a glowing purple ring) for **credit caches**, **repair pods**, **data stashes**, **magnet beacons** (pulls all XP on the map), **overdrive cells** (12s frenzy), and **nuke cores** (screen-wide blast).
- **Trackers.** 6 per run. Stand inside the teal ring around a tracker for 4.5 seconds to charge it for a free upgrade pick. Leaving drains the charge.
- **Minimap and stats.** See-through minimap at bottom left shows the arena, player, trackers, and pickups. Press `Tab` for the live 20-row ship stats panel.
- **EMP.** Press `Space` in a run to damage, stun, and push nearby enemies while clearing their shots. Upgrade it with the `EMP GENERATOR` perk and `EMP CAPACITOR` trinket.
- **PERKS and TRINKETS.** 14 permanent **PERKS** last across runs. 12 **TRINKETS** stack up to 3x for the next run only and are consumed at launch. Shop prices scale up progressively with each level/stack (`×1.65` per tier).
- **Neon visuals.** Parallax nebulae, 4-layer twinkling starfield, world grid, additive neon glow passes, jagged arc lightning, hit flashes, floating damage/crit numbers, screen shake, thruster trails, and hexagonal energy shields.
- **Mobile touch controls.** Toggle **MOBILE CONTROLS** on the title screen or **TOUCH: ON/OFF** in the HUD for a translucent virtual thumbstick and touch **EMP**, **STATS**, and **PAUSE** buttons. Auto-enables on touch devices and saves your preference.
- **Trance / Drum & Bass soundtrack.** Built-in 172 BPM Web Audio synth with 2-step DnB drums, rolling Reese/sub-bass, dotted-8th trance arpeggios, supersaw pads, dynamic menu/wave/boss intensity, and combat SFX. Toggle anytime with `M` or the HUD button.

## Save data

The game saves to `localStorage` under the key `voidSurvivorSave_v1`.

It stores credits, perk levels, unlocked ships, the selected ship, and pending trinkets. On load, every key is whitelisted against known IDs and every value is clamped to safe bounds so broken or hand-edited saves cannot corrupt the game.

To start over, clear site data for this page in your browser.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | Page structure, styles, and the small load-check script |
| `game.js` | The whole game: rules, 2D canvas renderer, Web Audio synth, input, menu, and shop |
| `README.md` | This file |
| `test-findings-50-rounds.txt` | 50-round simulation report, code audit, and security verification notes |

## Notes

- The build number is shown on the title page under CREDITS (currently `BUILD 2026-12-29.8`). If the page shows a note about an old copy, reload the page.
- There is no third-party code or network traffic. All graphics and audio are generated in code.
- `window.__voidSurvivor` is a debug hook for the browser console and automated testing.
