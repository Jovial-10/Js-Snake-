# CLAUDE.md

Snakey: classic snake plus twist modes (Echo, Shift), built for a public portfolio/hackathon showcase. React + Vite front end, deployed on Netlify.

## Commands

- `npm run dev`: dev server
- `npm test`: Node's built-in test runner (`node --test`) over `test/**/*.test.js`. No test framework installed; keep it that way unless there's a reason.
- `npm run build`: production build to `dist/`
- `npm run preview`: serve the build

Netlify runs `npm test && npm run build` (see `netlify.toml`), so a failing test blocks a deploy.

## Architecture

Two layers. Keep them separate.

1. **`src/game/`: framework-free game logic.** No React imports here.
   - `engine.js`: pure, deterministic rules. `createGame`, `step`, `queueTurn`, `spawnFood`. Mutates the state object passed in. Seeded RNG (`rng.js`) makes games reproducible in tests.
   - `modes/*.js`: a mode is a plain object with optional hooks: `init`, `onEat`, `afterMove` (return a death cause string to end the game), `blockedCells`, `foodValue`, plus UI metadata `name`, `tagline`, `accent`, `rules`. Register in `modes/index.js`.
   - `controller.js`: owns the fixed-step loop (`TICK_MS = 125`, so 8 ticks/s), phases (`ready | playing | paused | over`), effects, sound, best scores. Emits a small `ui` snapshot via `onChange`, only on ticks and phase changes, never every frame.
   - `render.js`: pixel-art drawing at 60fps. Draws on a low-res canvas (`CELL_PX = 8` pixels per square), scales it up with smoothing off, and adds a blurred glow layer. Movement snaps a whole square per tick (the user chose this over gliding). Draws only; never mutates game state.
   - `skins.js`: snake colors and patterns (pure functions, unit tested).
   - `speeds.js`: Slow/Medium/Fast tick lengths. Speed is presentation only: the controller uses `speed.tickMs` for its loop, the rules stay tick-based, so replays don't need it. Speed can only change between games. Best scores are per mode + speed.
2. **React (`src/App.jsx`, `src/components/`, `src/hooks/`)**: menus, HUD, overlay, panels (customize, leaderboard), input. `useSnakeGame` creates one controller for the page's lifetime and forwards keyboard/touch input to it; it ignores keys while a panel is open or an input has focus. `useLeaderboard` loads boards and submits runs.
3. **Leaderboard server (`server/`, `netlify/functions/scores.mjs`)**: `GET/POST /api/scores`. `server/leaderboard.js` holds all logic and takes the store as a parameter: Netlify Blobs in production (one JSON top-10 list per mode, written with `onlyIfMatch` etag compare-and-set plus retry), `createMemoryStore()` in tests and in the Vite dev/preview plugin (`server/dev-api.js`).

### Anti-cheat: runs are replayed

The client never submits a bare score. `controller.js` records `[tick, dir]` on every heading change (`replay.js#recordTurn`), and the server re-runs the game from `{ mode, seed, turns, ticks }` with `replayRun()` and only accepts the run if it ends in a crash at exactly `ticks` with the claimed score. Consequences:
- **The engine and modes must stay deterministic.** Use `state.rng`, never `Math.random`, in anything that affects game state (`Math.random` is fine in the renderer).
- Changing rules (board size, tick-based timings like Echo's `interval`, food values) means new runs replay under the new rules. Stored entries are unaffected.
- Leaderboards are per mode + speed (blob key `mode:speed`, user's choice). The server can't verify wall-clock speed, so the speed label is trusted. Accepted trade-off. A run (seed) can only appear once across a mode's speed boards (409).

Mode-specific behavior worth knowing:
- **Echo**: `modeState.history[t]` is the snake at tick t. A ghost born at tick B shows `history[now - B]`. Ghosts are harmless for `grace` ticks. Only the player's head colliding with an active ghost kills.
- **Shift**: rotation is purely visual (CSS transform on `.board` from `modeState.turns`). Input stays board-relative by design.

## Conventions

- **Commit after every feature or change** with a short, plain-English subject (e.g. "Add Netlify deploy config"). Optional short bullet body. Work on a branch, not `main`.
- **Update `README.md` for user-facing changes**, in simple, non-technical language. Keep the mermaid flowchart in the README accurate when the flow changes.
- Add or update tests in `test/` for any change to `src/game/`. Write the test first when fixing a bug.
- UI should look polished and feel smooth: respect `prefers-reduced-motion`, support touch, and avoid layout shift.
- Original game only: classic snake mechanics are fine, but don't copy any specific commercial snake game's look, name, or assets.

## Checking UI changes

Unit tests don't cover the UI. After UI changes, run the build in a browser. With `?debug` in the URL, `window.snake` exposes the controller (`snake.game` is the live state; `snake.pause()`, `snake.turn('up')`, etc.), which is handy for scripted checks.
