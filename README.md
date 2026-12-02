# Echo Snake

Classic snake, plus twist modes. Plain JavaScript, no build step, no dependencies.

| Mode | Twist |
|------|-------|
| **Classic** | Eat, grow, don't hit the walls or yourself. |
| **Echo** | Every 10 seconds a ghost spawns at your start and replays your run. Touching an active ghost kills you. Each active ghost adds +1 to every food you eat. |
| **Shift** | Every food turns the board 90°. Arrow keys stay tied to the board, not the screen. The green edge marks the board's true top. |

Controls: arrows / WASD (or swipe), Space to start/pause, `1` `2` `3` to switch modes.

## Run locally

ES modules need a server (opening the file directly won't work):

```sh
npm start        # serves on http://localhost:8080
```

Add `?debug` to the URL to expose the live game as `window.snake.game`.

## Test

```sh
npm test         # Node's built-in test runner, no install needed
```

## Deploy

It's a static site: push to GitHub and enable **Settings → Pages → Deploy from branch (main, /root)**.

## Adding a mode

A mode is a plain object with optional hooks (`init`, `onEat`, `afterMove`, `blockedCells`, `foodValue`); see the comment at the top of `src/engine.js`. Write one in `src/modes/`, add it to `MODES` in `src/modes/index.js`, and it appears in the toggle.

```
src/engine.js        game rules (pure, tested)
src/modes/*.js       Classic, Echo, Shift + registry
src/render.js        canvas drawing
src/main.js          loop, input, UI
test/*.test.js       unit tests
```
