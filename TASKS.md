# Parallel Agent Tasks (T3 Code / Claude)

Each track below owns a distinct set of files so multiple agents can run in parallel worktrees with minimal merge conflicts.

## Track 1 — Physics, Bumpers & Feel
**Files:** `src/rules.js`, `tests/rules.test.mjs`

1. Fix corner bumpers (`walls` and `pad` in `src/rules.js`):
   - Remove the side-hit teleport branch (`if (deep > b.r && ...)`) that shoves bodies sideways up to ~60 units when penetrating or when Big Bumpers activates near a corner.
   - Replace the extreme minimum exit speeds (`least: 230`, `big: 540`) and `1.05x` speed-up with a controlled spring pop (a slow touch pops out ~15–25% of pitch width; Big Bumpers pops noticeably harder but stays capped).
   - Add a `b.z` height check so airborne bodies launched by a Ramp clear the bumper.
2. Tune weight and friction:
   - Make robots feel heavier: slightly punchier launch, firmer floor friction (`bobble.rub`) so full-power robots stop cleanly in ~1.5–1.8s, and lower robot wall bounce (`bobble.bounce`).
   - Keep the ball gliding longer than robots (lower `ball.rub`) so soft taps roll smoothly.
3. Stabilize collisions:
   - Run 2–3 positional/impulse solver sub-iterations per step in `Match.step()` so 3-way pile-ups and wall pinches resolve cleanly without overlap.
   - Push overlapping bodies apart gently when Big Head or Beach Ball resizes a body in place.
4. Power-up edge cases:
   - Allow `moveplayer` to target **any** bobble on the pitch (including opponents), matching Bobble League.
   - Make `freeSpot` avoid `this.fields` so Move Ball / Move Player cannot drop onto Sticky Goo or a Block.
   - Make `PIECE.block` a compact square obstacle instead of a long narrow plank (optional: coordinate with `src/stage.js` visual).
5. Optional: add deterministic ball side-spin (`ball.spin`) imparted by off-center robot hits, affecting wall rebound angle ("English") and subtle curve while rolling.
6. Add unit tests in `tests/rules.test.mjs` covering bumper exit speed bounds, no side-hit teleport, and `moveplayer` on opponent bobbles.

## Track 2 — Rendering, Bumpers Visuals & Bot Pit Cleanup
**Files:** `src/bots.js`, `src/stage.js`

1. Fix corner bumper rendering (`paintBumper` in `src/stage.js`):
   - Scale the drawn bumper disc down so it sits tucked into the corner rim instead of towering above the goalposts (`53`–`88` units tall).
   - Add a short spring-pop visual animation when a bumper is hit.
2. Remove dead Bot Pit code in `src/bots.js`:
   - Remove the 5 unused spinning-top models (`comet`, `boulder`, `dodger`, `leech`, `magnet`), unused `TOPLOOK` / `REPAINT` entries, the 16 unused `ups.*` attachment branches, `boxCanvas`, and unused `Noise.bed`.
3. Rendering performance:
   - Stop re-uploading the full `ground` canvas texture every frame for tire marks (draw tire marks on a lightweight decal layer or throttle uploads).
   - Cache Spinner (`spin`) poses by quantized blade angle (e.g., 16–24 frames) instead of re-rendering the full 3D voxel model on the CPU every frame.

## Track 3 — Async AI (Non-Blocking Hard Bot)
**Files:** `src/bot.js`, `src/bot-worker.js` (new)

1. Move `think()` execution into a Web Worker (`src/bot-worker.js`) so Hard difficulty (260 physics rollouts) never freezes the browser UI thread.
2. Keep `think()` and `botUse()` importable synchronously for Node tests and fallback.
3. Update `botUse()` so the AI can use `moveplayer` defensively on an opponent's bobble near its goal.

## Track 4 — Aiming, Depth Sorting & Game Feel
**Files:** `src/game.js`, `src/debug.js`, `style.css`

1. Fix corner bumper depth sorting in `src/game.js` (`draw()`): pass actual corner world coordinates (`x * AX, y * AY`) to `depth()` instead of `(-1, -1)`..`(1, 1)` so top bumpers draw behind robots and bottom bumpers draw in front.
2. Fix direct-aim pointer offset in `src/game.js`: remove the `m.ball.r * KZ` vertical shift (or only snap when hovering near the ball) so the aim arrow tip aligns cleanly with the cursor on open grass.
3. Add subtle robot lean/tilt into launch acceleration and stronger wobble on impacts using the existing `lean` parameter in `looks`.
4. Update `moveplayer` UI targeting in `src/game.js` so clicking any bobble (not just `b.team === who`) works when Move Player is active.
