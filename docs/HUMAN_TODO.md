# Human Contribution Checklists

---

## PATANG — `[HUMAN]` Content, Audio, Art & Launch Checklist

All mechanics, procedural paper-and-ink Canvas 2D visuals, synthesized foley, SEO metadata, seasonal banner dates, and `pt.v1` persistence work out of the box with clearly marked placeholders. Replace these items with authentic human content before launch (**target publish before Mon 5 Jan 2027** ahead of **Uttarayan on Fri 15 Jan 2027**):

- [ ] **Rival Dialogue & Level Expansion (`lib/games/patang/levels.ts`):** Rewrite placeholder `name`, `who`, `line`, and `win` copy for Levels 1–3 in your own Gujarati/Hinglish voice, and author up to 20 total duels following `docs/LEVEL_GUIDE.md`.
- [ ] **Hand-Drawn Visual Assets (`public/games/patang/*.webp`):** Drop `kite-player.webp`, `kite-rival-*.webp` (or per-level `spriteKey`), `roof-left.webp`, `roof-right.webp`, `skyline-1.webp`, `skyline-2.webp`, and `rival-*.webp` following `docs/ASSET_SPEC.md` (< 60 KB each, < 600 KB total). Fallback stays procedural for any missing file.
- [ ] **Phone-Recorded Sound Clips (`public/games/patang/sfx/*.mp3`):** Drop tight mono clips (< 30 KB each): `dhol.mp3`, `snap.mp3`, `cheer-kai-po-che.mp3` (your own `"Kai Po Che!"` shout), and optional looping `wind.mp3`. Engine plays each file if present and falls back to Web Audio synthesis otherwise.
- [ ] **"Why I made this" Creator Story (`data/gameContent.ts`):** Replace the clearly tagged `[PLACEHOLDER FOR OWNER]` copy inside `GAME_CONTENT_DATA.patang.creatorNote.body`.
- [ ] **Guide Voice & Local Flavor (`app/guides/patang-kite-fighting-tips/page.tsx` & `app/guides/uttarayan-kite-festival-guide/page.tsx`):** Replace the `[PLACEHOLDER FOR OWNER]` paragraph in each guide with real rooftop memories, neighborhood tips, or snack stories while preserving the 500+ word count and **Fri 15 Jan 2027 / Vasi Uttarayan Sat 16 Jan 2027** dates.
- [ ] **Post-Publish Launch Promotion (Manual Steps):**
  1. Ship to production by **5 Jan 2027** and submit `/games/patang`, `/guides/patang-kite-fighting-tips`, and `/guides/uttarayan-kite-festival-guide` for indexing in Google Search Console.
  2. Post a punchy 10-second vertical Reel / YouTube Short showing a clean crossing + `"Kai Po Che!"` cut around **8–12 Jan 2027**.
  3. Share the game link in Gujarati community groups / family chats ahead of **Fri 15 Jan 2027** (when the `"Uttarayan special"` card badge activates automatically from `2027-01-01` through `2027-01-20`).

---

# TENSION — Human Contribution Checklist

All core mechanics, procedural Web Audio synthesis, Canvas 2D rendering, and OG artwork work out of the box with zero external dependencies. Optional human-crafted upgrades:

- [ ] **Custom Ball Expressions / Artwork:** Replace or layer hand-drawn faces or textures onto the four ball variants (`Standard`, `Heavy`, `Light`, `Bouncy`) in `lib/games/tension/renderer.ts`.
- [ ] **Custom Elastic Ribbon Texture:** Add subtle woven/rubber grain artwork along the quadratic ribbon curve.
- [ ] **Recorded Acoustic Foley:** Swap procedural Web Audio synthesis in `lib/games/tension/audio.ts` for real recorded rubber-band stretches, snaps, and marimba/wood target hits if desired.
- [ ] **Handcrafted Trick-Shot Challenges:** Author curated obstacle/target presets for a future Trick-Shot mode after validating the Classic 60s loop.
- [ ] **Custom Game Thumbnail & Social Card:** Optionally replace `public/og/tension-og.png` (`scripts/generate-tension-og.mjs`) and `GameThumbnail.tsx` (`id === 'tension'`) with bespoke key art.
- [ ] **Real Player Balancing:** Tune `TENSION_CONFIG.PHYSICS` and `BALL_SPECS` in `lib/games/tension/config.ts` based on notes logged in `docs/TENSION_PLAYTEST.md`.
