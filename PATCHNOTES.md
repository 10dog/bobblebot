# Patch Notes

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
