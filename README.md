# Tidebound Relics

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/ekowindi24/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/ekowindi24/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

A lane-duel card roguelite for the [make.fun best card game bounty](https://make.fun/bounty/best-card-game-20261218-0000):
eight captains guard a sunken vault, and you duel them one by one across three
enchanted lanes, drafting a stronger deck after every victory.

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). No build step, no network requests, no audio files.

- **Play a card** — click it, then click a glowing lane (spells with no lane fire at once)
- **Clash** — the ⚔️ CLASH! button or `Space`: every lane fights at once
- **Hero power** — Tide Mend button or `H` (heal 2, draw a card, once per round)
- **Keyboard** — `1–8` select a card, `Q W E` choose its lane, `Enter` start, `M` mute

## The game

- **Three lanes, three rules.** Coral Reef 🪸 grants +2 Health, the Swift
  Current 🌊 strikes for +1, and winning The Abyss 🕳️ draws a card — so where
  a creature stands matters as much as what it is.
- **Scouted hands.** Every captain's hand is face-up: you always know what is
  coming, so each duel is a puzzle of timing, lane placement and trades.
- **31 original cards** — tide creatures and sea spells with Guard, Swift,
  Venom, Aegis and Surge effects, from the 1-gem Lantern Minnow to the
  8-gem Leviathan Prime and the board-clearing Tsunami.
- **No stalled duels.** Breakthrough damage spills past a slain creature onto
  its hero, a Guard redirects unopposed lane damage onto itself, discards
  reshuffle, and from round 8 the rising tide wounds both heroes.
- **A roguelite run.** Eight captains with their own decks and hero powers
  (the last summons Kraken Tentacles), a 1-of-3 draft after each victory,
  then a course choice: rest and heal, take sunken treasure, or face an
  elite captain for a relic. **10 relics** bend the rules for the whole run.
- **Three difficulties** (Calm Seas / Storm / The Abyss), a visible score,
  shells, deck count and captain ladder, a battle log that narrates every
  trade, and synthesized WebAudio sound — card slaps, clash thuds, coins,
  a victory shanty. `?seed=` makes a run reproducible; `?selftest=1` plays
  whole runs headlessly and reports that every battle terminates.

## Layout

- `game/src/cards.js` — the 31-card pool, 8 captains, 10 relics, lanes
- `game/src/engine.js` — rules: duels, the Clash, captain AI, draft, self-test
- `game/src/render.js` — DOM rendering of every screen
- `game/src/audio.js` — synthesized sound, no files
- `game/src/shots.js` — staged screenshot scenes (`?shot=title|battle|victory|defeat`)
- `game/src/random.js` — seeded random source
- `game/src/main.js` — boot, mouse and keyboard input
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — real renders of the game's own code

## License

MIT — see [LICENSE](LICENSE).
