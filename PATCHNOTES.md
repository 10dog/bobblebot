# Patch Notes

## 2026-12-25 (453f806) — Wall bounces & spin
- Spinning ball no longer gains speed when bouncing off a wall.
- Spin angle bend off walls reduced: 0.35 -> 0.22.
- Reason: Wall bounces were speeding up unpredictably when the ball had spin.

## Earlier physics pass (54418af) — Speed, friction & spin
- Max launch speed increased: 520 -> 600.
- Car ground friction increased: 55 -> 170.
- Car wall bounce reduced: 0.75 -> 0.50.
- Ball ground friction reduced: 26 -> 18.
- Added side-spin to the ball on glancing hits (curves rolls and bends wall bounces).
- Reason: Made cars stop crisper, let the ball roll further, and added spin.
