# Void Feast — Tuning & Configuration Guide

All numerical gameplay parameters for **Void Feast** live in [`game/voidfeast/config.ts`](./config.ts) under `VOID_FEAST_CONFIG`. Adjusting values there requires no changes inside `logic.ts`, `renderer.ts`, or `VoidFeastClient.tsx`.

---

## World & Movement (`WORLD` & `CONTROLS`)
| Key | Value | Purpose |
| --- | --- | --- |
| `WORLD.width` | `360` | Fixed portrait logical world width (px). |
| `WORLD.height` | `520` | Fixed portrait logical world height (px). |
| `WORLD.startX` | `180` | Initial horizontal center of the sinkhole. |
| `WORLD.startY` | `430` | Initial vertical spawn position near bottom Residential district. |
| `WORLD.startRadius` | `16` | Starting sinkhole radius (can eat all gems & small crates right away). |
| `WORLD.maxRadius` | `112` | Maximum possible sinkhole radius. |
| `WORLD.minRadiusAfterBomb` | `14` | Floor radius after bomb shrink penalties (`evaluateBombHit`). |
| `WORLD.clampMarginRatio` | `0.35` | Keeps hole center inside `[0.35*R .. W - 0.35*R]`. |
| `CONTROLS.baseSpeed` | `150` | Base sinkhole speed (px/s): `maxSpeed = 150 + R * 0.9`. |
| `CONTROLS.radiusSpeedFactor` | `0.9` | Additional speed gained as the sinkhole grows larger. |
| `CONTROLS.easeDistanceGain` | `9` | Deceleration curve near pointer target: `min(maxSpeed, dist * 9)`. |
| `CONTROLS.touchYOffsetPx` | `-46` | Lifts touch target 46px above finger so the sinkhole stays visible. |
| `CONTROLS.arrivalThresholdPx` | `1.5` | Snap distance for pointer target completion. |

---

## Core Loop, Swallowing & Growth (`GAMEPLAY` & `PHYSICS`)
| Key | Value | Purpose |
| --- | --- | --- |
| `GAMEPLAY.runDurationSec` | `60` | Countdown timer length for both Daily City & Free Play. |
| `GAMEPLAY.initialHunger` | `100` | Starting hunger bar percentage (`0..100`). |
| `GAMEPLAY.hungerDrainBasePerSec` | `5.5` | Initial hunger decay rate per second. |
| `GAMEPLAY.hungerDrainRampPerSec` | `0.09` | Linear hunger drain acceleration per elapsed second (`5.5 + 0.09*t`). |
| `GAMEPLAY.hungerDangerThreshold` | `25` | Below 25%, bar turns red, pulses, and plays synthesized heartbeat. |
| `GAMEPLAY.hungerWarnThreshold` | `50` | Between 25–50%, hunger bar switches from green to yellow. |
| `GAMEPLAY.captionMaxRuns` | `3` | Bottom chain hint pill displays only for first 3 completed runs. |
| `GAMEPLAY.swallowDurationSec` | `0.2` | Duration of item shrink-to-10% + pull-to-center animation. |
| `GAMEPLAY.swallowMinScale` | `0.1` | Final shrink scale ratio when item vanishes into center. |
| `GAMEPLAY.gulpDurationSec` | `0.08` | Duration of sinkhole "gulp" bounce on eat (`scale = 1.06`). |
| `GAMEPLAY.bigGrowthThreshold` | `4` | Triggers `"BIGGER!"` floating callout & chime when `targetR` jumps `>= 4`. |
| `GAMEPLAY.clearBonusHungerMult` | `5` | City Cleared bonus multiplier on remaining hunger (`hunger * 5`). |
| `GAMEPLAY.clearBonusSecondMult` | `10` | City Cleared bonus multiplier on remaining seconds (`secondsLeft * 10`). |
| `PHYSICS.edibleRadiusRatio` | `0.95` | Item is edible when `holeR >= item.r * 0.95`. |
| `PHYSICS.swallowCenterDistRatio` | `0.8` | Item swallows when center distance `<= 0.8 * holeR`. |
| `PHYSICS.growthAreaFactor` | `0.3` | Area growth constant: `sqrt(targetR^2 + 0.3 * item.r^2)`. |
| `PHYSICS.radiusEaseRate` | `10` | Smoothing factor interpolating visible radius toward `targetR`. |

---

## Scoring, Chains, Golden Feast & Bombs (`SCORING` & `BOMB`)
| Key | Value | Purpose |
| --- | --- | --- |
| `SCORING.pointsPerRadius` | `2` | Base score formula: `round(item.r * 2) * mult`. |
| `SCORING.maxChainMultiplier` | `5` | Maximum same-color chain multiplier (`x1..x5`). |
| `SCORING.refillBase` | `4` | Base hunger refill: `(4 + r * 0.5) * (1 + 0.12 * (mult - 1))`. |
| `SCORING.refillRadiusFactor` | `0.5` | Larger buildings replenish significantly more hunger. |
| `SCORING.refillChainBonusPerMult` | `0.12` | Each multiplier step adds +12% hunger refill efficiency. |
| `SCORING.goldenFeastMultiplier` | `2` | Golden Feast doubles points and counts as any chain color. |
| `SCORING.goldenFeastHungerRefill` | `40` | Flat hunger refill when swallowing the Golden Feast orb. |
| `SCORING.nearMissDistancePx` | `20` | Passing bomb edge within 20px without touching awards `"CLOSE!"`. |
| `SCORING.nearMissBonusPoints` | `25` | Points awarded per unique bomb near-miss. |
| `SCORING.bombWarnDistancePx` | `70` | Bombs pulse faster + emit rising chirp within 70px of the hole. |
| `BOMB.radius` | `11` | Radius of spiked red-core city bombs. |
| `BOMB.shrinkAreaPenalty` | `450` | Area subtracted from `targetR^2` on bomb hit (clamped >= 14). |
| `BOMB.hungerPenalty` | `18` | Hunger immediately drained on bomb hit. |
| `BOMB.minStartDist` | `120` | Minimum spawn clearance from player starting position `(180, 430)`. |

---

## City Spawning & 3 Horizontal Districts (`SPAWN` & `DISTRICTS`)
- **Starter Guided Gems**: `3` small gems (`r: 6..9`) placed `60..100px` from `(180, 430)`.
- **City Prop Counts & Radii**: `2` towers (`r: 44..50`), `9` houses (`r: 24..36`), `20` crates (`r: 12..20`), `26` gems (`r: 5..10`), `5` bombs (`r: 11`), plus `1` Golden Feast orb (`r: 11`) in an upper risky corner. All props enforce `3px` minimum gap and bounded `180` placement attempts per item so seeded generation always terminates safely.
- **Districts**:
  1. `industrial` (`y: 0..175`) — highest weight on `tower` (`3`) & crates.
  2. `market` (`y: 175..345`) — highest weight on `gem` (`3`).
  3. `residential` (`y: 345..520`) — highest weight on `house` (`3`) & crates (`2.5`).

---

## Manual Verification Checklist
1. **Mobile Safari (iOS)**: Open `/games/void-feast`, verify `100dvh` safe-area padding prevents clipping under URL bar/home indicator, verify touch drag target appears `-46px` above thumb cleanly, verify `Copy Daily Result` clipboard fallback selects textarea if prompt blocked.
2. **Android Chrome**: Play Daily City, confirm 60fps canvas responsiveness (`< 12ms` frame budget), confirm `navigator.vibrate` haptics on swallows/bombs, verify Web Audio chimes start cleanly on first tap.
3. **Desktop Keyboard**: Play using `WASD` and Arrow keys, toggle Pause via `P` and `Escape`, mute via `M`, verify switching tabs auto-pauses active runs.
4. **Reduced Motion**: Enable `prefers-reduced-motion: reduce` in OS/DevTools and verify zero screen shake, zero pulsing Hunger bar animation, shorter pop callouts, and static cyan dashed ring.
5. **Storage Blocked**: Block cookies/localStorage in DevTools/Incognito and confirm runs start, track score/hunger/chains normally, and complete cleanly without throwing runtime errors.
