# Veil Reach

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/mohsen2706/veil-reach/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/mohsen2706/veil-reach/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Built for the [best space exploration game bounty on make.fun](https://make.fun/c/best-space-exploration-game-20261204-1200).

make.fun competition `best-space-exploration-game-20261204-1200`
($175 pot, top 50 paid, 1st $35).

Veil Reach is a 2D space exploration game that runs entirely offline in a
desktop browser: plain static files (`game/index.html` and its ES modules, no
libraries, no network requests). Pilot a survey ship across 8 named worlds,
with fuel-limited travel, scanning and surveying, and a discovery log that
records everything you find.

## How to play

Serve it locally with `node serve.ts`, then open http://localhost:8080.

## Files

- `main.ts` -- the entrypoint: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json`, the summary the judge reads
  (Node 22, standard library only).
- `game/` -- the game itself: `index.html` plus ES modules under `src/`.
- `screenshots/` -- 4 gameplay screenshots.
- `serve.ts` -- local dev server.
- `vendor/makefun-game.ts` -- the vendored make.fun game library
  (unchanged from the kit).
- `LICENSE` -- MIT.
