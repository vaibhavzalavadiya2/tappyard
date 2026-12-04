# TENSION — Human Contribution Checklist

All core mechanics, procedural Web Audio synthesis, Canvas 2D rendering, and OG artwork work out of the box with zero external dependencies. Optional human-crafted upgrades:

- [ ] **Custom Ball Expressions / Artwork:** Replace or layer hand-drawn faces or textures onto the four ball variants (`Standard`, `Heavy`, `Light`, `Bouncy`) in `lib/games/tension/renderer.ts`.
- [ ] **Custom Elastic Ribbon Texture:** Add subtle woven/rubber grain artwork along the quadratic ribbon curve.
- [ ] **Recorded Acoustic Foley:** Swap procedural Web Audio synthesis in `lib/games/tension/audio.ts` for real recorded rubber-band stretches, snaps, and marimba/wood target hits if desired.
- [ ] **Handcrafted Trick-Shot Challenges:** Author curated obstacle/target presets for a future Trick-Shot mode after validating the Classic 60s loop.
- [ ] **Custom Game Thumbnail & Social Card:** Optionally replace `public/og/tension-og.png` (`scripts/generate-tension-og.mjs`) and `GameThumbnail.tsx` (`id === 'tension'`) with bespoke key art.
- [ ] **Real Player Balancing:** Tune `TENSION_CONFIG.PHYSICS` and `BALL_SPECS` in `lib/games/tension/config.ts` based on notes logged in `docs/TENSION_PLAYTEST.md`.
