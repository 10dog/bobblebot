# Patch Notes

Rolling log of gameplay and balance changes. Bullets only, grouped by change, with `old -> new` values.

## 2026-12-25 (453f806) — Wall spin cap
- Reason: Side-spin was adding free speed on wall bounces and making rebounds unpredictable.
- Post-spin wall bounce speed: uncapped -> capped at pre-bounce speed
- Spin wall bend (`spin.wall`): 0.35 -> 0.22

## Earlier physics pass (54418af) — Launch, friction, and spin
- Reason: Made cars stop crisper, kept the ball rolling further, and added glancing side-spin.
- Top launch speed (`launch`): 520 -> 600
- Car ground friction (`bobble.rub`): 55 -> 170
- Car wall bounce (`bobble.bounce`): 0.75 -> 0.50
- Ball ground friction (`ball.rub`): 26 -> 18
- Ball side-spin: added (`grip` 0.7, `top` 24, `curve` 0.015, `wall` 0.35)
