[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/luckyind2020/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/luckyind2020/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Play the bounty: [make.fun — Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000)

# Sunset Grand Prix

[![make.fun](https://img.shields.io/badge/make.fun-bounty-ff7a1a)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node](https://img.shields.io/badge/Node-%3E%3D22-brightgreen)](https://nodejs.org/)

A three-lap top-down circuit racer for the [make.fun "Make the best racing game" bounty](https://make.fun/bounty/best-racing-game-20261202-2000). Four cars, one sunset loop, boost pads on the straights — and a finish line that means something.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network request: `game/` is plain static files.

## Controls

| Input | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake / reverse |
| ← → / A D | Steer |
| Enter | Start / race again |
| R | Restart |
| M | Mute |
| Touch buttons | On-screen steering, gas and brake on mobile |

## The game

- **The Sunset Loop** — a closed circuit with kerbs, a chequered start/finish line, two boost pads, grass that slows you down, and trees to admire from the wrong side of the kerb.
- **Four cars** — you (orange) against NOVA, VESPER and ORION, each with its own pace and racing line. Bump them and you both lose speed.
- **A real race** — 3 laps, sector checkpoints (no cutting the loop), live position (1st–4th), lap times, best lap, and a results table with confetti when you finish.
- **Juice** — speed lines at full throttle, tyre smoke and skid marks, boost flames, a camera that pulls back with speed, and a synthesised engine hum, skid noise, countdown beeps and finish fanfare (WebAudio, no audio files).
- **Persistence** — your best lap and best race time are kept in `localStorage` and shown on the title screen.
- **Screenshots** — deterministic scenes at `?shot=start|play|action|end&seed=1`, driven by the same autopilot that plays the player's car.

## Layout

- `game/` — the playable game (`index.html` + `src/*.js`)
- `screenshots/` — 4 real renders of the game's own code
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the make.fun dossier library, copied from the kit unchanged
- `serve.ts` — a tiny static server for local play-testing

## License

MIT — see [LICENSE](LICENSE).
