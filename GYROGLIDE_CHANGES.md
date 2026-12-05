# GYROGLIDE — Architecture, Gameplay & Integration Summary

## Architecture Summary (Step Zero Findings)
- **Framework:** Next.js `16.4.6` (`cacheComponents: true`, `partialPrefetching: true`, Turbopack), React `19.3.0`, TypeScript `^5`, Tailwind CSS `4.3.3`.
- **Catalogue & Routing:** Games register cleanly in `data/games.ts` (`GAMES_CATALOGUE`), `data/gameMeta.ts` (`GAME_UI_META`), `data/gameContent.ts` (`GAME_CONTENT_DATA`), `lib/highScores.ts` (`GAME_STAT_DEFINITIONS`), `lib/dailyStatus.ts`, and `components/tappyard/AccountModal.tsx`. Dynamic game clients load via `'use client'` wrappers (`next/dynamic(..., { ssr: false })`) inside server `page.tsx` routes flanked by `<GameHeader>` (single SSR `<h1>`) and `<GameContentBelowFold>`.
- **SEO & Trust Enforcement:** `npm run build` automatically executes `scripts/seo-check.mjs` validating route uniqueness, title (`50–60` chars), description (`140–155` chars), Open Graph (`1200x630`, `< 300 KB`), single `H1`, word floors, deduplicated sitemap, and zero fabricated ratings, reviews, leaderboards, or `\bplays\b` tokens.

## Core Mechanics Implemented (`lib/games/gyroglide/`)
- **`config.ts` & `types.ts`:** Centralized visual palette tokens (`#101A39`, `#111A42`, `#FFFFFF`, `#EAF3FF`, `#C8DDF7`, `#32C7F4`, `#9270F2`, `#FF9F1C`, `#FFD13F`, `#101525`), reaction-wheel constants (`rotorInertia: 1.0`, `bodyInertia: 2.65`, `motorTorque: 1380`, `maxRotorOmega: 1080`, `bodyDamping: 0.95`, `rotorDamping: 0.55`, `assistBodyDamping: 3.1`, `invulnDurationSec: 1.05`), gate tolerances (`8°` perfect, `15°` clean, `22°` near miss, `0.72×` narrow scale), scoring weights (`150`/`100`/`50`, `×5` max combo), and storage key `gg.v1`.
- **`physics.ts` & `controls.ts`:**
  - True 120 Hz fixed-step reaction-wheel simulation: applying clockwise torque `+τ` to the internal rotor (`α_r = τ/I_r - d_r ω_r`) imparts opposite reaction torque (`α_b = -τ/I_b - d_b ω_b`) turning the spacecraft counter-clockwise.
  - Rotor saturation limits spin torque smoothly above `82%` RPM capacity while providing `1.45×` braking authority on spin reversals.
  - Optional stabilization assist applies damping only when motor command input settles near zero (`|cmd| < 0.04`).
  - Continuous circular pointer-drag tracker (`wrapAngleDelta` across `-180° / +180°`) eliminates seam discontinuities on touch and mouse wheels.
  - `simulateLevelSolvability` runs automated physics feasibility checks across courses without stabilization assist.
- **`levels.ts`:** 50 handcrafted Campaign levels spanning Tiers 1–6 (`static`, `oscillating`, `rotating`, `narrow`, `reverse`, `double` gate varieties), deterministic seeded Daily Run (`generateDailyLevel`), infinite Endless Wave generator (`generateEndlessWave`), and Practice Mode (`72%` tunnel speed, `99` hull).
- **`audio.ts`, `renderer.ts`, `scoring.ts`, `storage.ts`:** First-gesture Web Audio synthesizer covering 13 discrete/rate-limited cues; Canvas 2D space tunnel renderer (tunnel depth lines, twinkling stars, speed streaks, comic faceted purple asteroids, cyan segmented gate arches with dorsal notches & wing ticks, compact white/blue spacecraft + strictly synchronized 4-blade orange rotor, particle bursts, comic `PERFECT!`/score popups, DPR capped at `2`, reduced-motion support); non-downgrading `localStorage` persistence (`gg.v1`).

## UI & TAPPYARD Site Integration
- **Components (`components/games/Gyroglide/`):**
  - `Gyroglide.css`: Light graph-paper grid (`#EAF3FF` + `#C8DDF7`), dark ink outlines (`#101525`), hard offset shadows, comic starburst banners, and reduced-motion rules.
  - `SpacecraftArt.tsx` & `GyroglideLoader.tsx`: Matching SVG spacecraft/horizon artwork and `ssr: false` loader.
  - `GyroglideClient.tsx`: Menu (`PLAY`, `LEVELS 1–50`, `DAILY RUN`, `ENDLESS`, `HOW TO PLAY`, `PRACTICE MODE`, Sound, Settings), interactive 4-part Tutorial, 50-level tiered Level Select, high-contrast dark space tunnel Canvas + bottom navy rotor dock (circular touch/mouse rotor, optional L/R tap buttons, live `ROTOR %` meter, `ANGLE °` & `Δ` delta readout, `ArrowLeft`/`ArrowRight`/`A`/`D`/`P`/`Escape` keyboard support, auto-pause on tab hidden), Pause, Level Complete (`NEW BEST!`, sequential stars, `SHARE`, `REPLAY`, `NEXT LEVEL`), Game Over / Endless summary, Settings modal, and shared TAPPYARD wallet/recent-games/high-score telemetry.
- **Route & Catalogue Files:**
  - Created `app/games/gyroglide/page.tsx` using local fonts (`ArchivoBlack-Regular.woff2`, `SpaceGrotesk-Variable.woff2`), SEO metadata (`space tunnel game`, `rotation arcade game`, `reaction-wheel`, `browser game`, `zero downloads`), `<GameHeader>`, `<GyroglideLoader>`, and `<GameContentBelowFold>`.
  - Created `scripts/generate-gyroglide-og.mjs` outputting `public/og/gyroglide-og.png` (`47.8 KB`, `1200×630`).
  - Integrated `'gyroglide'` across `data/games.ts`, `data/gameMeta.ts`, `data/gameContent.ts`, `lib/highScores.ts`, `lib/dailyStatus.ts`, `components/tappyard/AccountModal.tsx`, `components/tappyard/GameThumbnail.tsx`, `components/tappyard/GameCard.tsx`, `components/tappyard/HomeClient.tsx`, `components/tappyard/HotGamesRow.tsx`, `components/tappyard/HeroFeatured.tsx`, `components/tappyard/Footer.tsx`, `app/privacy/page.tsx`, `scripts/seo-check.mjs`, and `scripts/verify-og-images.mjs`.
- **Verification & Reference Tests:**
  - `scripts/test-gyroglide.mjs` (`npm run test:gyroglide`) & `lib/games/gyroglide/__tests__/gyroglide.test.ts`
  - `scripts/test-gyroglide-browser.mjs` (`npm run test:gyroglide:browser`) & `tests/e2e/gyroglide.spec.ts`

## Verification Summary (Commands Executed)
- `npm run test:gyroglide`: Passed (`0` failures; verified physics opposition, saturation, reversal, seam-free drag, scoring, storage non-downgrade, deterministic Daily runs, and all `50/50` campaign levels solved via 120 Hz simulation with worst error `2.5 deg`).
- `npx eslint ...`: Passed (`0` errors, `0` warnings).
- `npm run build` (`next build && node scripts/seo-check.mjs`): Passed (`/games/gyroglide`: `TitleChars: 56`, `DescChars: 147`, `H1s: 1`, `Words: 924`, `OgKB: 47.8`).
- `npm run check-og`: Passed (`public/og/gyroglide-og.png` resolved cleanly at `47.8 KB`).
- `npm run test:gyroglide:browser`: Passed in headless Chromium via CDP with `0` runtime/console errors across desktop `1280×800` and mobile `390×844` (Menu, Tutorial, Circular Rotor Drag CW/CCW opposition, Pause/Resume, Level 1 Clear & Replay, Gate Collision Hull Reduction, Levels T1–T6, Settings, Daily Run, Endless Mode, zero horizontal overflow).
