# Bobble Cars — Agent Guide

Turn-based car football. Plain ES modules, zero build step. The only runtime dependency is Three.js, loaded from a CDN by the import map in `index.html`.

## Commands

- `npm run dev` — starts the local static server at `http://localhost:3000`
- `npm test` — runs deterministic physics tests (`node --test tests/*.test.mjs`)

## Module Layout

- `index.html`, `style.css` — page shell and HUD styles
- `src/rules.js` — pure game rules and deterministic physics (`TUNE`, `Match`). **No DOM, no rendering, no `Math.random()`.**
- `src/bot.js` — AI move search using `Match.clone()`; `think()`/`botUse()` run synchronously (Node tests), `thinkAsync()` uses the worker
- `src/bot-worker.js` — runs `think()` off the main thread
- `src/bots.js` — small maths helpers and the WebAudio synthesizer
- `src/toon.js` — cel-shading kit: toon materials, ink outlines, `bake()` for merging parts, `fade()`, thumbnails
- `src/cars.js` — the five car clubs: models, juice, cosmetic wear, thumbnails
- `src/props.js` — power-up pieces, supply crate, corner bumpers
- `src/stage.js` — Three.js scene: camera, pitch, crowd, goals, ball, decals, particles, pointer-to-pitch picking
- `src/debug.js` — debug overlay (`D` key), hitboxes, forecast, live `TUNE` sliders
- `src/game.js` — screens, input/aiming, HUD, main loop

## Invariants

- Keep `src/rules.js` 100% deterministic so forecast, replay, and future multiplayer stay in sync.
- One camera, in `src/stage.js`. Pitch `(x, y, height)` is world `(x, height, z)`; models face +X.
- Keep cars, props, and wear cosmetic: they read the match state and never change it.
- Hitboxes in `src/rules.js` must match what is drawn in `src/stage.js`, `src/cars.js`, and `src/props.js`.
- Run `npm test` after any change to `src/rules.js` or `src/bot.js`.
- Update `PATCHNOTES.md` for player-facing gameplay, balance, or behaviour changes (including replays/modes): plain-English bullets, no internal variable names, no paragraphs. For numeric changes use `Name: old -> new` without extra words like "increased"/"reduced". Group related changes with a short `Reason:` bullet; skip purely cosmetic/UI styling tweaks.

## Screenshots & Visual Verification (Strict)

- Do not take screenshots for physics, rules, or AI changes (`src/rules.js`, `src/bot.js`) — verify those with `npm test` and logs.
- Only take screenshots when verifying visual or layout changes (`src/stage.js`, `src/cars.js`, `src/props.js`, `src/game.js`, `style.css`), and only after finishing the change (not after every small edit).
- Keep screenshots small (`~600px` wide max). Never capture or inspect full-resolution full-page screenshots — resize down or crop tightly to the specific region being checked (e.g., one corner bumper or the HUD bar) before inspecting.
- Batch visual checks into 1–2 targeted captures instead of taking multiple redundant shots.
