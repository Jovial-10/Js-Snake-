# Snakey

The classic snake game, with a twist or two. Pick a mode and play right in your browser.

## The modes

| Mode | What's different |
|------|------------------|
| **Classic** | The original. Eat orbs, grow longer, and don't crash into a wall or your own tail. |
| **Echo** | Every 80 moves, a ghost of you appears and replays your run from the very start. Touch a ghost and you lose. The more ghosts on the board, the more each orb is worth. |
| **Shift** | Every orb you eat turns the whole board a quarter turn. Your arrow keys don't turn with it, so "up" still means the board's top edge, wherever that is now. A glowing bar marks the top. |

## How to play

| | Keyboard | Phone |
|---|---|---|
| Move | Arrow keys or WASD | Swipe |
| Start / pause | Space | Tap the board |
| Switch mode | 1, 2, 3 (or click a mode) | Tap a mode |
| Change speed | [ and ] (or click Slow, Medium, Fast) | Tap a speed |

### Speed

Pick **Slow**, **Medium**, or **Fast** next to the modes. Medium is the classic pace (8 moves a second), Slow is about 6, and Fast is about 12. You can only change speed between games. Your best score is saved separately for every mode and speed.

### Leaderboard

Click the trophy button to see the top 10 players for each mode and speed (so Fast players only compete with other Fast players). When a run is good enough, the game-over screen asks for your name so you can join the board.

To keep it fair, the game doesn't just send your score. It sends the list of turns you made, and the server replays your whole game with the same rules to work out the real score. A made-up score won't match, so it gets turned away.

### Make it yours

Click the palette button (top right) to pick your snake's **color** (Mint, Sky, Violet, Amber, Rose, Frost) and **pattern** (Solid, Fade, Stripes, Scales, Rainbow). A little preview shows the result right away, and your choice is remembered next time.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer.

```sh
npm install      # first time only
npm run dev      # opens a local server, usually http://localhost:5173
```

The leaderboard works locally too. It uses a pretend in-memory store that empties when you stop the server.

Other commands:

```sh
npm test         # run the tests
npm run build    # make the final website in the dist/ folder
npm run preview  # try the final website locally
```

Tip: add `?debug` to the address (like `http://localhost:5173/?debug`) and type `snake.game` in the browser console to inspect the live game.

## Put it online (Netlify)

The settings are already in `netlify.toml`.

1. Push this repo to GitHub.
2. On [Netlify](https://app.netlify.com), choose **Add new site → Import an existing project** and pick the repo.
3. Click **Deploy**. Netlify runs the tests, builds the game, and gives you a link.

The leaderboard runs as a small Netlify Function (`netlify/functions/scores.mjs`) and keeps scores in Netlify Blobs, Netlify's built-in storage. There is no database to set up and nothing extra to configure.

Every time you push to the main branch after that, Netlify updates the site on its own. If a test fails, it won't publish the broken version.

## How it works

The game is split in two parts:

- **The game rules** (`src/game/`) are plain JavaScript. They know nothing about the screen, which makes them easy to test.
- **The interface** (`src/App.jsx`, `src/components/`) is built with React. It shows the menus, score, and buttons.
- **The leaderboard server** (`server/`, `netlify/functions/`) checks and saves scores.

The snake moves one square at a time, 8 times per second. The board is pixel art: it's drawn on a tiny 160×160 picture and blown up with sharp edges, then a soft glow is added on top so the colors shine.

```mermaid
flowchart TD
    Start([Page opens]) --> App[React app loads<br/>App.jsx]
    App --> Hook[useSnakeGame hook<br/>connects React to the game]
    Hook --> Ctl[Game controller<br/>controller.js]

    Player([Player presses a key or swipes]) --> Input[Turn is queued<br/>max 2 waiting]
    Input --> Ctl

    Ctl --> Loop{Every screen frame}
    Loop -->|125 ms have passed| Step[Move the snake one square<br/>engine.js]
    Loop -->|always| Draw[Draw the pixel-art board<br/>and add the glow<br/>render.js]

    Step --> Mode[Mode adds its twist<br/>Classic, Echo or Shift]
    Mode --> Check{What happened?}
    Check -->|Ate an orb| Eat[Grow, add points,<br/>new orb, sparkles and sound]
    Check -->|Hit wall, tail or ghost| Over[Game over<br/>save best score]
    Over --> Name([Player types a name<br/>and submits])
    Name --> API[Netlify Function<br/>/api/scores]
    API --> Replay{Server replays the run<br/>with the same rules.<br/>Does the score match?}
    Replay -->|Yes| Board[(Top 10 per mode<br/>in Netlify Blobs)]
    Replay -->|No| Reject[Rejected]
    Check -->|Nothing special| Loop

    Eat --> UI[Update score and HUD]
    Over --> UI
    UI --> Loop
    Draw --> Loop
```

### Project files

```
src/
  game/              the game itself (no React)
    engine.js          rules: moving, eating, crashing
    modes/             Classic, Echo, Shift, plus the list of modes
    controller.js      the loop that runs the game 8 steps a second
    render.js          draws the pixel-art board, snake, and effects
    skins.js           snake colors and patterns
    speeds.js          Slow, Medium, and Fast
    replay.js          records your turns and replays a run to check its score
    api.js             talks to the leaderboard
    sound.js           little sound effects, made in code
  hooks/useSnakeGame.js  links the game to React (keys, swipes, resizing)
  hooks/useLeaderboard.js  loads and submits leaderboard scores
  components/        the menus, score bar, panels, and buttons
  styles/app.css     the look
server/
  leaderboard.js     the leaderboard rules: check names, replay runs, keep the top 10
  dev-api.js         runs the leaderboard locally during npm run dev
netlify/functions/
  scores.mjs         the leaderboard online (uses Netlify Blobs for storage)
test/                tests for the game rules and the leaderboard
```

### Adding a new mode

1. Make a file in `src/game/modes/` (copy `shift.js`, it's the shortest).
2. Add it to the list in `src/game/modes/index.js`.
3. It now shows up in the mode switcher. The comment at the top of `src/game/engine.js` lists the hooks a mode can use.
