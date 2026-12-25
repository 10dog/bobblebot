# Bobble Cars — Overhaul Plan

## Guardrails (strict)

- Do **not** change core gameplay, physics, or AI in `src/rules.js`, `src/bot.js`, `src/bot-worker.js`, or `tests/rules.test.mjs`. All 18 tests (`npm test`) must stay green.
- Keep zero build step and plain ES modules so both `npm run dev` and GitHub Pages (`10dog.github.io/bobblebot`) work directly.
- Follow `AGENTS.md` screenshot and token rules strictly: zero screenshots during code edits; at most 1–2 small (`~600px` wide max) cropped screenshots at the very end of visual tracks.
- Keep momentum: do not get stuck over-testing or micro-polishing small visual details; get each phase clean, working, and integrated, then move on.
- Keep effects restrained and purposeful — no particle spam or bloated menus.

## Visual & Tone Direction

- Title: **Bobble Cars**
- Reference vibe: late-80s / 90s Sunday-league motoring club. Think *Project Zomboid* everyday cars + chunky cel-shaded PS1/DS silhouettes + an old British golf/cricket clubhouse scoreboard.
- Cars & world: matte, slightly scuffed painted cars with bold dark ink outlines (`#090a14`) under warm floodlights over worn grassy/muddy turf. Give each of the 5 car clubs its own distinct colour palette and visual trim (primarily muted classic club colours, with optional brighter accent details where it fits a team's identity).
- UI: printed matchday cards and enamel/brass clubhouse scoreboards — warm cream (`#efe8d5`), deep clubhouse green (`#1b3324`), weathered brass (`#cfa34a`), dark ink borders (`#14181c`), crisp hard drop-shadows, and readable pixel type.

## Execution Order

Run **Phase 1** first so the Three.js scene and factory hooks exist, then run **Phases 2A, 2B, and 2C** in parallel (non-overlapping files).

---

### Phase 1 — 3D Cel-Shaded Stage Foundation (`index.html`, `src/stage.js`, stub `src/cars.js` & `src/props.js`, wire `src/game.js`)

- Load Three.js via `<script type="importmap">` in `index.html` (`https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js`).
- Build shared cel-shaded helpers: 3-step nearest-filtered `MeshToonMaterial` + crisp dark inverted-hull outlines (`#090a14`).
- Render at a slightly low internal resolution scaled cleanly (`image-rendering: pixelated`) so the 3D scene keeps its chunky retro feel.
- Perspective camera angled across the pitch, with 90-degree mobile portrait rotation (`turned()`) and accurate raycasted pointer-to-pitch coordinates (`stage.world(e)`).
- Pitch & stadium:
  - 55-unit grass stripes, worn mud patches near goals and centre circle, chalk lines, dark surround, floodlight pools.
  - Persistent tire tracks on grass/mud and subtle dirt/turf kick-up clumps on hard launches and skids (restrained, not noisy).
  - Crowd: keep the simple blocky spectators in tiered rows around the pitch (dimmed toward the back) — do not replace them with detailed human meshes. Scatter ~10–15 tiny plain white rectangular hand-held matchday signs with simple blocky lettering/stripes that bob up and down more on goals and close shots.
  - Goals (posts, crossbar, net), soccer ball / beach ball rolling with `ball.spin`, and `D`-key debug hitboxes/forecast still working cleanly.
  - Zero console errors in desktop (`1280x800`) and portrait mobile layouts, and keep `<title>` updated to `Bobble Cars` without breaking existing `localStorage` keys.
- Clean hooks for parallel tracks:
  - `src/cars.js`: `makeCar(kind, color, darkColor)`, `updateCar(group, state, dt)`, `damageCar(group, level)`, `carThumb(kind, color, darkColor)`.
  - `src/props.js`: `makePiece(kind)`, `makeCrate()`, `makeBumper(big)`, `updateBumper(group, hitAge)`.
- Keep existing WebAudio (`Noise` in `src/bots.js`) working; optionally warm up the launch sound into a brief low engine-rev thrum instead of a harsh synth buzz.

---

### Phase 2A — 3D Everyday Cars, Juice & Cosmetic Wear (`src/cars.js`)

- Build 5 chunky everyday cel-shaded cars (same team colours, looks only, each with a short club name/badge identity):
  1. `beetle` — classic rounded Beetle
  2. `hatch` — boxy 80s/90s hatchback
  3. `van` — boxy tradesman/panel van
  4. `pickup` — old utility pickup with open bed
  5. `estate` — classic station wagon / estate car
- Fit every car cleanly within `bobble.r` (17.5), scaling cleanly for Big Head (`b.big`) and going translucent for Ghosted (`b.ghost`).
- Clear facing direction: warm headlights + windshield in front, red taillights + bumper + small exhaust pipe in back, chunky dark wheels.
- Restrained juice in `updateCar`: subtle idle engine rumble, wheel spin, launch lean, impact wobble, and small cel-shaded exhaust smoke puffs when idling and launching.
- Cosmetic damage across rounds (strictly visual, never affects physics/hitboxes):
  - Heavy knocks incrementally bend/loosen a bumper or trim piece; at higher wear, a small bumper/hubcap can drop off and settle flat on the turf (fading out quickly so it never looks like a collidable obstacle).
  - Damage resets on a new match.
- Provide `carThumb()` for crisp club/car thumbnails on the team select screen and scoreboard.

---

### Phase 2B — 3D Pitch Items, Crate & Corner Bumpers (`src/props.js`)

- Replace all flat 2D pitch items and bumpers with matching cel-shaded, dark-outlined 3D models scaled 1-to-1 to `src/rules.js` hitboxes (`PIECE`, `padOf`):
  - `boost`: weathered metal/brass chevron plate with animated glowing chevrons.
  - `goo`: raised bubbling oil-green puddle with 3D blobs.
  - `ramp`: chunky steel stunt ramp with painted hazard chevrons.
  - `block`: solid timber-and-iron square barrier/crate.
  - `crate`: wooden/brass supply box with bolt emblem that drops in and bobs gently.
  - `bumper` (normal & Big Bumpers): solid 3D corner target drum tucked into each corner with smooth outward pop animation via `updateBumper(group, hitAge)`.

---

### Phase 2C — Bobble Cars UI Overhaul, Game Flow, Formation Picker & Aiming (`index.html`, `style.css`, `src/game.js`)

- Complete UI overhaul in the vintage motoring-club / clubhouse-scoreboard theme (cream/chalk, turf green, weathered brass, dark slate borders, crisp pixel typography):
  - Prioritise usability: place turn clock, Ready button, power-up cards, and team scores where the player naturally looks and clicks — no cramped or hidden corner clutter.
- Snappy game flow (minimal clicks):
  - **Main Menu:** clean **Bobble Cars** title screen with club crest/emblem feel, Play button, and collapsible rules/power-ups drawer.
  - **Team & Match Select:** pick your car club (showing the 5 cars with thumbnails and brief club identity), match length, and opponent/2P — then straight into kickoff.
  - **Formation Picker:** compact edge/bottom strip so the entire pitch stays visible while picking.
  - **Goal Banner:** animated **GOAL** scoreboard banner (brief, punchy, vintage club style) when a goal is scored.
- Aiming sensitivity & control preset:
  - Keep Bobble League's core drag-aiming as the default.
  - Bump sensitivity and map drag length cleanly to roll distance using the grass stripes (`55` world units per stripe): ~1 stripe of drag = half roll distance, ~2 stripes (`110` units) = full power, with a small minimum launch floor so quick defensive drags move a useful distance.
  - Add an optional control preset toggle (Drag vs Click-to-Aim for trackpads/tablets) in the menu/HUD.
