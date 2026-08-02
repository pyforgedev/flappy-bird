# AGENTS.md

Vanilla JS/HTML5 canvas Flappy Bird clone (tutorial project, no framework, no build tooling).

## Run

No build step. Serve the repo root and open `index.html` — do NOT open via `file://` (audio and images are loaded by relative path and fail or behave inconsistently):

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Test

Zero-dependency `node:test` suite (stubs the DOM with `vm.runInThisContext`; does not need a browser):

```bash
node --test "test/**/*.test.js"
```

## Structure

- `index.html` — fixed 288x512 canvas; only wiring is `<script src="flappyBird.js">`
- `flappyBird.js` — entire game: images/audio loaded via relative paths (`images/`, `sounds/`), game loop with `requestAnimationFrame(draw)`
- `images/`, `sounds/` — must stay relative to `index.html`; paths are hardcoded in `flappyBird.js`

## Gotchas

- Collision sets `gameOver`: the rAF loop stops, the bird falls to the ground, and a "Game Over / Press any key to restart" overlay shows. Score is in-memory only — nothing persists across sessions.
- Input is keyboard-only (`keydown` → `moveUp`, auto-repeat keydowns ignored via `e.repeat`); `fly.play()` may be blocked until the first user gesture (browser autoplay policy).
- Movement is delta-time scaled (`speed = 60` px/s pipes, `gravity * 60` px/s²) so gameplay is identical across refresh rates; any new motion must scale by `dt` (clamped to 0.05 s).
- The loop is single-scheduled via the `loopPending` flag: `restart()` only calls `draw()` when no rAF callback is pending. Never call `draw()` directly while a callback is queued — real `requestAnimationFrame` queues callbacks, and a second pending callback would double the game speed (regression-tested).
- Code is ES5-style global `var` + function declarations in one file — no modules, no strict mode. Match that style for small edits; a full rewrite can modernize.
- Canvas dimensions (288x512) are hardcoded in both `index.html` and logic in `flappyBird.js`; keep them in sync.
- `README.md` is the original tutorial reference (LearnWD YouTube tutorial); don't treat it as authoritative project docs.
