# BobbleBot — Agent Guide

Turn-based robot table football. Plain ES modules, zero build step, zero runtime dependencies.

## Commands

- `npm run dev` — starts the local static server at `http://localhost:3000`
- `npm test` — runs deterministic physics tests (`node --test tests/*.test.mjs`)

## Module Layout

- `index.html`, `style.css` — page shell and HUD styles
- `src/rules.js` — pure game rules and deterministic physics (`TUNE`, `Match`). **No DOM, no rendering, no `Math.random()`.**
- `src/bot.js` — AI move search using `Match.clone()`; `think()`/`botUse()` run synchronously (Node tests), `thinkAsync()` uses the worker
- `src/bot-worker.js` — runs `think()` off the main thread
- `src/bots.js` — voxel robot models, pixel helpers, WebAudio synthesizer
- `src/stage.js` — 2D pixel primitives, pitch/goals/bumpers/ball drawing, WebGL2 lighting shader
- `src/debug.js` — debug overlay (`D` key), hitboxes, forecast, live `TUNE` sliders
- `src/game.js` — screens, input/aiming, HUD, main loop

## Invariants

- Keep `src/rules.js` 100% deterministic so forecast, replay, and future multiplayer stay in sync.
- Keep one camera tilt (`K` in `src/bots.js`) shared across all rendering.
- Hitboxes in `src/rules.js` must match what is drawn in `src/stage.js`.
- Run `npm test` after any change to `src/rules.js` or `src/bot.js`.

## Screenshots & Visual Verification (Strict)

- Do not take screenshots for physics, rules, or AI changes (`src/rules.js`, `src/bot.js`) — verify those with `npm test` and logs.
- Only take screenshots when verifying visual or layout changes (`src/stage.js`, `src/bots.js`, `src/game.js`, `style.css`), and only after finishing the change (not after every small edit).
- Keep screenshots small (`~600px` wide max). Never capture or inspect full-resolution full-page screenshots — resize down or crop tightly to the specific region being checked (e.g., one corner bumper or the HUD bar) before inspecting.
- Batch visual checks into 1–2 targeted captures instead of taking multiple redundant shots.
