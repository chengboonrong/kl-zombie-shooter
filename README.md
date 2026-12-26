<h1><img src="docs/media/logo.svg" alt="Pasar Malam Zombi!" width="560"></h1>

A comic-book first-person zombie shooter set in a Kuala Lumpur night market. Built with Three.js, TypeScript and Vite.

Built with AI coding agents for about $30–35 of API credit.

![Gameplay](docs/media/gameplay.gif)

| Title | Wave start | Horde |
|---|---|---|
| ![Title screen](docs/media/title.png) | ![Wave 1](docs/media/wave.png) | ![Zombie horde](docs/media/horde.png) |

## Play

```sh
npm install
npm run dev      # http://localhost:5173
```

`npm run build` type-checks and writes a static build to `dist/`.

## Controls

| Key | Action |
|---|---|
| WASD | Move |
| Shift | Sprint |
| Space | Jump |
| Mouse | Aim and shoot |
| R | Reload |
| 1 / 2 | Pistol / shotgun |
| Esc | Pause |
| M | Toggle sound for this session |

On touch screens, hold the start or resume overlay for at least 0.65 seconds to toggle sound as you enter play.
All effects are original, synthesized locally with Web Audio in `src/audio.ts`. No samples or audio downloads are required.

Survive the waves. Clearing a wave drops health and ammo.
Add `?debug` to the URL for an FPS readout (toggle with <kbd>`</kbd>, <kbd>Z</kbd> spawns a horde).

## Tests

| Command | What it runs |
|---|---|
| `npm test` | Unit tests (Node test runner) |
| `npm run e2e` | Browser tests with [e2e](https://github.com/e2e-inc/e2e): start, waves, firing, reload, weapon switch, pause, kills, game over. No AI model needed. |
| `npm run e2e:accept` | Acceptance: an agent drives the game and judges screenshots of the title, gameplay and game-over screens. Runs on your Claude Code login. |

The first run downloads Chromium. Recorded agent actions in `.e2e/cache/` replay without model calls.
