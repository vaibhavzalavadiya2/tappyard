# CHANGES — Jam Out & TAPPYARD Updates

## Files Added
- `lib/games/jam-out/types.ts` — Grid, piece, sliding animation, layout, and `jo.v1` storage interfaces.
- `lib/games/jam-out/config.ts` — Centralized timing, combo, scoring, logical canvas (`360x440`), and neo-brutalist color tokens (`#dfe7ff`, `#111`, `#fff`, `#ffd23f`, `#7b6cff`, `#ff5a5f`, `#2ec4b6`, `#4dabf7`).
- `lib/games/jam-out/generator.ts` — Pure deterministic solvable-by-construction puzzle generator (`hashStr`, `mulberry`, `exitCells`, `buildOcc`, `isFree`, `levelParams`, `genLevel`) with exit-length bias and zero `Math.random` / DOM dependencies.
- `lib/games/jam-out/logic.ts` — Layout geometry, 12%-expanded hit testing (exact cell first then expanded margin), 1.3s combo state machine, star rules, 12-per-row Daily share formatter, calendar UTC streak math, and `jo.v1` localStorage persistence wrapped in `try/catch`.
- `lib/games/jam-out/audio.ts` — First-gesture procedural Web Audio API synthesizer (pentatonic combo scaling, unlock tick, milestone & progress arpeggios, bump sawtooth sweep, clear fanfare, mute persistence).
- `lib/games/jam-out/renderer.ts` — Neo-brutalist Canvas 2D renderer (`#dfe7ff` graph paper, `3px` ink outlines, hard offset shadows, `0.08s` pull-back anticipation, `0.42s` slide squash/stretch, unlock white flash & 5 sparkles, confetti rain, comic starbursts, and `prefers-reduced-motion` gating).
- `components/games/JamOut/JamOut.css` — Light neo-brutalist card/button depression and count-up/star pop styles.
- `components/games/JamOut/JamOutClient.tsx` — Interactive client game shell (`Menu`, `Daily Puzzle`, `Quick Play`, `How to Play`, `Stats`, `Paused`, `Result` overlays, keyboard `H`/`P`/`Esc`/`M`).
- `components/games/JamOut/JamOutLoader.tsx` — Client wrapper importing `JamOutClient` with `next/dynamic(..., { ssr: false })`.
- `app/games/jam-out/page.tsx` — Server-rendered `/games/jam-out` route with self-hosted `Archivo Black` + `Space Grotesk` via `next/font/local`, optimized metadata, SSR `<GameHeader>`, dynamic game loader, and below-the-fold FAQ/guide copy.
- `app/guides/jam-out-tips/page.tsx` — 500+ word original Jam Out strategy guide linking `/games/jam-out` and 3 related games (`bendroom`, `2048-puzzle`, `belt-sort`).
- `public/fonts/ArchivoBlack-Regular.woff2` & `scripts/generate-jamout-og.mjs` & `public/og/jam-out-og.png` (`24.8 KB`).
- `lib/games/jam-out/__tests__/jam-out.test.ts`, `tests/e2e/jam-out.spec.ts`, `scripts/test-jamout.mjs`.

## Files Updated
- `data/games.ts`, `data/gameMeta.ts`, `data/gameContent.ts` — Registered `jam-out` (`Puzzle` + `secondaryCategories: ['Arcade']`, `NEW` badge, real `updatedAt`, Semrush-researched `slide puzzle game` / `slide puzzle online` / `block slide` copy); updated SEO copy for `bendroom`, `void-feast`, `neon-ricochet`, and `belt-sort`.
- `lib/highScores.ts`, `lib/dailyStatus.ts`, `components/tappyard/AccountModal.tsx` — Added `'jam-out'` reading/writing `bestQuick` and Daily status from `jo.v1`.
- `components/tappyard/GameThumbnail.tsx`, `HomeClient.tsx`, `HotGamesRow.tsx`, `HeroFeatured.tsx`, `GameCard.tsx`, `Footer.tsx` — Added Jam Out neo-brutalist thumbnail art, priority ordering, secondary category filtering, clipped-edge fix on Hot Games strip, equalized card heights, and `#ffd23f` accent styling.
- `app/privacy/page.tsx` — Documented `jo.v1` localStorage fields (`dailyDate`, `dailyBest`, `bestQuick`, `streak`, `lastPlayed`).
- `lib/seoRoutes.ts`, `scripts/seo-check.mjs`, `scripts/verify-og-images.mjs`, `package.json` — Added `/games/jam-out`, `/guides/jam-out-tips`, and `"test:jamout"`.

## How to Verify
1. `npm run test:jamout` — Runs 3,900 generated boards (300 seeds x Daily 9x12 + Quick Levels 1–12), overlap/bounds/determinism/initial-free checks, combo/stars/share/streak unit assertions.
2. `npm run test:bendroom` — Runs 50-level forward-physics BENDROOM solver + physics invariants.
3. `npm run build` — Runs production Next.js build (`next build`) and `scripts/seo-check.mjs` across all 33 routes, sitemap, `robots.txt`, and JSON-LD policies.
4. `npm run check-og` — Verifies all OG images exist on disk (`< 300 KB`).
5. Live E2E check on `http://localhost:3100/games/jam-out` via Chrome DevTools (`Daily` full solve -> Result screen + `Quick` 3-bump Run Over).
