# CHANGES — Patang & TAPPYARD Updates

## Patang — Files Added
- `public/fonts/YatraOne-Regular.woff2`, `public/fonts/Mukta-{400,600,700}.woff2` — Self-hosted Google Font subsets for offline/sandboxed `next/font/local`.
- `lib/games/patang/types.ts` — Kite, rival, duel, particle, popup, storage (`pt.v1`), and asset manifest interfaces.
- `lib/games/patang/config.ts` — Tested prototype physics, clamping, wind, damage, cooldown, paper-and-ink palette tokens, storage key (`pt.v1`), and seasonal `2027-01-01..2027-01-20` banner window.
- `lib/games/patang/levels.ts` — Starter hand-authored duels (`Kaka, Pol No. 7`, `Dadi's Challenge`, `Pinku and Gang`) with `[HUMAN]` voice slots extensible up to 20 levels.
- `lib/games/patang/logic.ts` — Pure verbatim `segHit`, `markerAt`, `inZone`, `starsFor`, simulation loop (`stepPatangSimulation`, `triggerKheench`), `pt.v1` `try/catch` storage helpers, and `isUttarayanSpecialActive`.
- `lib/games/patang/assets.ts` & `lib/games/patang/audio.ts` — Optional `[HUMAN]` sprite (`.webp`) & recorded SFX (`.mp3`) loaders with automatic procedural canvas & Web Audio synthesis fallbacks (zero 404 console probes).
- `lib/games/patang/renderer.ts` — Back-to-front daylight paper-and-ink Canvas 2D renderer (parallax clouds, distant kites, wind streaks, hazy pol skylines, brick rooftops with chimney/tank/clothesline, flyers, red duel sparks, yaw-squashed hand-inked kites with 6-bead tails, timing gauge, cached paper grain, and `prefers-reduced-motion` gating).
- `components/games/Patang/Patang.css`, `PatangLoader.tsx`, `PatangClient.tsx` — Tactile two-thumb & keyboard/mouse arcade shell (`360x440` `ResizeObserver` DPR<=2 canvas, speech-bubble intro card, Pause `P`/`Esc` + tab-hidden auto-pause, popping 3-star win/lose cards, share copy, level selector).
- `app/games/patang/page.tsx` — Server-rendered `/games/patang` page (`noindex` NOT set) with asset scanner, `Yatra One` + `Mukta`, SEO metadata, `<GameHeader>`, dynamic `PatangLoader`, and below-fold guides/FAQs + `"Why I made this"` placeholder linking `/about`.
- `app/guides/patang-kite-fighting-tips/page.tsx` & `app/guides/uttarayan-kite-festival-guide/page.tsx` — 500+ word strategy and Uttarayan (`Fri 15 Jan 2027` / Vasi Uttarayan `Sat 16 Jan 2027`) festival guides linked bidirectionally with `/games/patang`.
- `scripts/generate-patang-og.mjs` & `public/og/patang-og.png` (`64.5 KB`, `1200x630`).
- `lib/games/patang/__tests__/patang.test.ts`, `tests/e2e/patang.spec.ts`, `scripts/test-patang.mjs`, `scripts/test-patang-browser.mjs`.
- `docs/LEVEL_GUIDE.md` & `docs/ASSET_SPEC.md`.

## Patang — Files Updated
- `data/games.ts`, `data/gameMeta.ts`, `data/gameContent.ts` — Added `patang` (`Arcade` + `Casual`, `NEW` badge, zero fake counts, keyword-researched copy, `"Why I made this"` `[PLACEHOLDER]` block).
- `components/tappyard/GameContentBelowFold.tsx` — Added optional `creatorNote` and `extraGuideLink` support.
- `components/tappyard/GameCard.tsx` — Added `#e4572e` hover accent and date-config `"Uttarayan special"` pill (`2027-01-01..2027-01-20`, hidden outside window).
- `components/tappyard/GameThumbnail.tsx`, `HeroFeatured.tsx`, `HomeClient.tsx`, `HotGamesRow.tsx`, `Footer.tsx` — Added Patang card & avatar SVG artwork and catalogue priority hooks.
- `lib/highScores.ts`, `components/tappyard/AccountModal.tsx`, `app/privacy/page.tsx` — Read/report personal stars exclusively from `pt.v1` and documented `pt.v1` in Privacy Policy.
- `lib/seoRoutes.ts`, `scripts/seo-check.mjs`, `scripts/verify-og-images.mjs`, `package.json`, `docs/HUMAN_TODO.md` — Registered `/games/patang` & both guides, added `test:patang` and `test:patang:browser`, and added Patang `[HUMAN]` checklist.

## How to Verify Patang
1. `npm run test:patang` — Verifies `segHit` (cross, parallel, miss, endpoint), `markerAt` range, `inZone`, `starsFor` thresholds, level schema invariants, seasonal date checks, scripted win across Levels 1–3, and no-stalemate duel resolution.
2. `npm run build` — Runs `next build` and `scripts/seo-check.mjs` across all 37 routes (titles `50–60`, descriptions `140–155`, single H1, 500+ words on guides, unique sitemap URLs, zero `aggregateRating`/`plays` strings).
3. `npm run check-og` — Verifies `public/og/patang-og.png` (`64.5 KB` < `300 KB`) and OG metadata across routes.
4. `npm run test:patang:browser` (unsandboxed Chromium CDP) — Starts production `next start`, beats Duels 1, 2, and 3 on `/games/patang` via real pointer steering + green-zone KHEENCH triggers, checks `pt.v1` persistence, tests portrait touch & pause/resume, visits both guides, and asserts zero console/page errors.

---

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
