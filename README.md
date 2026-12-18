# EMBERFALL — a duelling card game

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/2iic3an/make-fun-emberfall-card-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/2iic3an/make-fun-emberfall-card-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**EMBERFALL** is a complete, original duelling card game for the browser. You are the
Emberknight, last of the Lantern Order, facing the Cinder Warden at the Ashen Gate.
He always telegraphs his next move — so every turn is a wager: strike now, block the
telegraphed hit, or stack Burn and Venom and let time do the killing.

## How it plays

- **Your turn:** 5 cards, 3 energy. Click a card (or press `1`–`7`) to play it.
  Unspent cards are discarded; the discard pile reshuffles into your deck.
- **Read the intent:** the Warden shows his next move — Smash, Cinder Jab, Raise
  Shield, Gather Wrath, Ash Flurry, Rekindle, and below 35% HP, Final Judgement.
- **Status warfare:** Block absorbs damage and expires next turn. Burn ticks for its
  full stack and ignores Block; Venom ticks then fades. Strength adds to every hit,
  his and yours — so a Rallying Cry early pays for itself, and his Gather Wrath is a
  clock you must race.
- **The deck:** 20 cards across Attacks, Skills and a Power — Ember Strike, Falling
  Anvil, Twin Sparks, Mirror of Coals (damage equal to your Block), Ember Siphon
  (lifesteal), Cinder Cyclone, Kindle, Grave Venom, Surge, Ash Reading and more.
- **Score:** damage, cards played, a victory bonus, surviving HP and a speed bonus.
  Best score persists locally. Win and loss screens, instant restart (`R`).

Presentation is all hand-built: a rising-ember particle field, painted gradient card
art, lunging portraits, floating damage numbers, and a fully synthesized WebAudio
sound bank (no audio files, no network, no dependencies). Keyboard and mouse both
play the whole game: `1`–`7` play, `Space` ends the turn, `R` restarts, `M` mutes.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` through any static file server. The entry program hands
the game in for judging:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to the output and writes `dossier.json`
with the vendored make.fun library in `vendor/makefun-game.ts`.

## Layout

- `game/index.html` — the table: fighters, intent banner, hand, overlays, styling
- `game/src/cards.js` — every card and Warden move as data; balance lives here
- `game/src/main.js` — the duel engine: turns, status ticks, intent AI, rendering
- `game/src/audio.js` — generated sound effects (WebAudio, no assets)
- `screenshots/` — title, mid-duel and victory frames rendered by the game itself
  (`?shot=start|play|end&seed=1`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=9bwdhkc7&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
