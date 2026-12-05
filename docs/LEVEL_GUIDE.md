# Patang Level Authoring Guide (`lib/games/patang/levels.ts`)

Patang ships with 3 starter rooftop duels and supports up to **20 levels** (`PATANG_CONFIG.MAX_LEVELS = 20`) simply by appending objects to `LEVELS` in `lib/games/patang/levels.ts`.

## Field Reference

| Field | Type / Range | Meaning & Authoring Guidance |
| --- | --- | --- |
| `id` | Unique positive integer (`1..20`) | Level order shown on the duel select card and saved as key in `pt.v1`. |
| `name` | String | Rival name and local flavour (e.g., `"Kaka, Pol No. 7"`, `"Meena Ben"`). |
| `who` | String | Real Gujarat rooftop/location tag (e.g., `"Pol No. 7 Old City"`, `"Raipur Gate"`, `"a Surat terrace"`). |
| `line` | String (`[HUMAN]`) | Rival's pre-duel speech bubble line in your own voice (Gujarati / Hinglish / warm banter). |
| `win` | String (`[HUMAN]`) | Rival's post-cut reaction printed on the victory result card. |
| `zone` | Number (`0.36` easy -> `0.26` hard) | Width of the green KHEENCH sweet spot inside `[0, 1]`. |
| `speed` | Number (`2.1` easy -> `3.2` hard) | Oscillation speed of the duel gauge needle (`markerAt(clock, speed)`). |
| `rivals[]` | Array (`1..3` rivals) | Opponent kites flying from the right rooftop during the duel. |

### `rivals[]` Object Fields

| Field | Range | Meaning |
| --- | --- | --- |
| `ax` | `180..340` | Horizontal anchor X on the right rooftop (`LOGICAL_WIDTH = 360`, ground line `GY = 392`). |
| `color` | Hex string | Primary kite & kurta accent color (pick distinct festival hues: `#e4572e`, `#7b3f8c`, `#f2a900`, `#3a9d5d`, `#4fb4ee`). |
| `S` | `70..140` | Rival string integrity. Single KHEENCH hit deals `34` damage; passive crossing deals `-5/s * (1 + combo * 0.15)`. |
| `aggr` | `0.7..1.2` | Aggression factor: scales player string passive drain (`-6 * aggr` per second) and how strongly rival tracks your X position. |
| `hx`, `hy` | `150..310`, `90..230` | Rival kite resting home position in the sky. |
| `ampx`, `ampy` | `20..65`, `15..50` | Horizontal & vertical roaming amplitude around `(hx, hy)`. |
| `sp` | `0.5..1.4` | Patrol flight oscillation speed. |
| `ph` | `0..6.28` | Starting phase offset (use distinct phases in multi-kite rounds so rivals sweep asymmetrically). |
| `spriteKey` | Optional `.webp` filename | Optional override inside `public/games/patang/` (e.g. `"kite-kaka.webp"`). |
| `avatarKey` | Optional `.webp` filename | Optional rival flyer override (defaults to `rival-<levelId>.webp`). |

## Recommended 20-Level Progression Ramp
1. **Intro gentle (Levels 1–2):** 1 rival, generous `zone` (`0.36..0.32`), calm speed (`2.1..2.4`) — teaches crossing and patience.
2. **Tough elders (Levels 3–6):** Trade between a single high-strength (`S: 120–140`) stationary sniper and playful 2-to-3-kite rooftop gangs (`S: 65–75`).
3. **Wind-heavy afternoon (Levels 7–12):** Faster gauge (`2.8..3.0`), narrow sweet spots (`0.28..0.30`), wide roaming amplitudes (`ampx: 55`) requiring players to lead target drags ahead of wind gusts.
4. **Duo masters (Levels 13–20):** Two high-aggression (`aggr: 1.1..1.2`, `S: 110–135`) rivals synchronized across left and right lanes (`zone: 0.26..0.28`, `speed: 3.1..3.2`), rewarding outer-lane isolation before cutting inward.

> Keep every level memorable through personality (`name`, `who`, `line`, `win`) and flight rhythm rather than flat stat inflation.
