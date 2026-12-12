# turtle-tide-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/zeetasw8-sketch/turtle-tide-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/zeetasw8-sketch/turtle-tide-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Turtle Tide Maze** — a bright coral-reef maze game. You are Pip the turtle:
collect the **3 glowing tide pearls** hidden in the reef to unlock the golden
lagoon gate, then swim out through the marked **EXIT** before the rising tide
floods the channels. Grumpy brine crabs patrol the maze and pinch away hearts,
flooded cells slow you down, and the side **reef map fills in as you explore**.
Every run is **timed and step-counted**, scored, and each escape opens a bigger,
crabbier reef with a faster tide.

## How to play

- **W A S D / arrow keys** — swim · **Shift** — dash
- **Click** any spot — Pip pathfinds and swims there
- **P** pause · **R** new maze · **M** sound on/off
- Pearls glow pink on the map once charted; the gate shows how many pearls it
  still needs, then opens with sparkles. Best escape time is remembered.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` in a desktop browser — the game is plain static
files with no network requests and no dependencies. Sound effects are
synthesised with WebAudio; there are no audio or image assets at all, every
pixel is drawn on canvas.

## How it is built

- `game/src/maze.js` — seeded recursive-backtracker maze generation with
  braiding (loops), BFS pathfinding, pearl placement in far-apart cells.
- `game/src/render.js` — canvas art: sand channels, coral walls, animated
  turtle and crabs, tide flooding, and the fill-in minimap.
- `game/src/main.js` — game state, timer/steps/score, tide simulation,
  crab AI (wander, chase when near), click-to-swim, levels and hearts.
- `game/src/audio.js` — tiny synthesised WebAudio sound effects.
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to the
  output and writes `dossier.json` with the vendored make.fun library.
- `screenshots/` — real renders of the game (`?shot=start|play|deep|win&seed=7`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
