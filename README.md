# Ember & Tide — elemental card duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Idnafaa/ember-and-tide-card-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Idnafaa/ember-and-tide-card-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A complete card duel in the browser: you against Captain Vesk, 30 HP each,
five cards in hand, energy that grows 3 → 6 across rounds. Four suits are
told apart by colour and shape — Ember ◆, Tide ●, Thorn ▲, Star ★ — in a
counter cycle (Ember > Thorn > Tide > Ember, Star wild). Answer Vesk's last
suit for +3 power, chain one suit for Resonance +2 a link, and land a
three-link FLARE for +4 more. Strikes damage, Guards shield, Mends heal,
Surges draw and refuel; breaking a shield shatters it and costs the victim
energy next round. Three difficulties, procedural WebAudio, particle
bursts, floating damage — all art is CSS, all sound is synthesized, and the
game runs from static files with no network.

## Play it

Serve the `game/` folder with any static server and open `index.html`:

```sh
python3 -m http.server --directory game 8000
# then open http://localhost:8000
```

Click a card (or press 1–5) to play it, Enter ends the turn, H is help,
M mutes, R starts a new duel.

## Layout

- `game/index.html` + `game/styles.css` — table, cards, overlays
- `game/src/cards.js` — suits, counter cycle, card catalogue, deck
- `game/src/ai.js` — Captain Vesk's card scoring and difficulties
- `game/src/audio.js` — procedural sound effects
- `game/src/render.js` — DOM cards/panels, banners, particles
- `game/src/main.js` — turn loop: energy, resonance, flare, shatter, win/lose
- `main.ts` — hand-in entrypoint that writes `dossier.json`
- `screenshots/` — title, mid-duel, victory and defeat

---

<sub>Entered on [make.fun](https://make.fun/?ref=01tnmm85&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
