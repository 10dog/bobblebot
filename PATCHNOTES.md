# Patch Notes

## 2026-12-26 — Stadium lighting, two new clubs, hidden enemy power-ups, and mobile polish
- Added two new car clubs: Bypass Saloons (Saloon) and Greenlane 4x4s (4x4).
- Opponent power-ups are now hidden until activated (both in the HUD and on crate pickup).
- Moved your power-up card to the top-left to keep the pitch larger, and added an optional Next Car button (`Left thumb`, `Right thumb`, or `Off`).
- Replaced the always-on yellow pointers over cars with a subtle ring on your selected car and quiet dashed ground rings for your own cars during co-op planning (with softer arrows for teammates).
- Rebalanced night-stadium lighting so the sweeping floodlights show on the pitch again, added subtle grass/dirt flecks while driving, varied car idle rhythms, added launch wheelspin during countdown, and made the crowd react to big hits.
- Compacted mobile landscape menus (title, online, and match lobby) so they fit without scrolling.
- Reason: Restored stadium atmosphere and subtlety, hid opponent power-up info, and made phone play comfortable without scrolling or reaching across the screen.

## 2026-12-26 — Clearer online teams
- Online, your own cars have a yellow ring and pointer.
- Your teammate's arrows show as soon as they place them. Opponents still can't see them.
- Reason: It was hard to tell your cars from your teammate's.

## 2026-12-26 — Ramp, block and repairs
- Ramp is now a plain slope: it never adds speed, and has no lip. Slow cars and balls roll back down.
- Ramp and Block are both about 17% smaller.
- Cars and pitch are repaired after every goal: damage and tyre marks are cleared.
- Reason: Ramp was booting the ball away, and wear carried over between goals.

## 2026-12-25 (0e6e642) — Goal replays
- Goal replays now only show the scoring turn, cut cleanly after the goal board, and play forward at normal speed with brief slow-mo at the goal line.
- Reason: Replays were pulling in footage from the previous turn and snapping backwards without a cut.

## 2026-12-25 (453f806) — Wall bounces & spin
- Spinning ball no longer gains speed when bouncing off a wall.
- Spin angle bend off walls: 0.35 -> 0.22
- Reason: Wall bounces were speeding up unpredictably when the ball had spin.

## Earlier physics pass (54418af) — Speed, friction & spin
- Max launch speed: 520 -> 600
- Car ground friction: 55 -> 170
- Car wall bounce: 0.75 -> 0.50
- Ball ground friction: 26 -> 18
- Added side-spin to the ball on glancing hits (curves rolls and bends wall bounces).
- Reason: Made cars stop crisper, let the ball roll further, and added spin.
