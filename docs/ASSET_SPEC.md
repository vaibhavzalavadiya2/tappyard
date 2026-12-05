# Patang `[HUMAN]` Asset & Audio Replacement Spec

Every procedural kite, rooftop, skyline silhouette, flyer portrait, and Web Audio cue in Patang automatically switches to your hand-drawn artwork and phone-recorded sounds the moment matching files are placed in `public/games/patang/` (rebuilt or refreshed in `next dev` / `next build`). Zero engine code changes are required.

## Hand-Drawn Visual Assets (`public/games/patang/*.webp`)
- **Format:** Transparent WebP (`lossy` q=82–90 or `lossless` with alpha)
- **Budget:** **Under 60 KB per file**, **under 600 KB total** across all images

| File | Logical Render Box | Recommended Export (`2x`) | Notes |
| --- | --- | --- | --- |
| `kite-player.webp` | `36 x 42` | `144 x 168 px` | Center diamond at center; tail below if baked, or omit tail if procedural beads desired (if using sprite, leave generous upper highlight). |
| `kite-rival-1.webp`, `kite-rival-2.webp`, `kite-rival-3.webp` (or custom `spriteKey`) | `36 x 42` | `144 x 168 px` | Diamond kite with cross spar facing left/up-left; `scaleX` yaw squash applies automatically. |
| `roof-left.webp` | `175 x 110` | `525 x 330 px` | Left pol terrace parapet wall + chimney edge aligned at ground line (~48px above bottom). |
| `roof-right.webp` | `195 x 118` | `585 x 354 px` | Right rooftop wall, water tank, and clothesline props. |
| `skyline-1.webp` | `360 x 130` | `720 x 260 px` | Near hazy Ahmedabad old-city rooftop silhouettes & domes. |
| `skyline-2.webp` | `360 x 130` | `720 x 260 px` | Distant pale skyline wash behind `skyline-1.webp`. |
| `rival-1.webp` .. `rival-20.webp` (or `avatarKey`) | `36 x 48` | `144 x 192 px` | Rival flyer character standing at `r.ax` facing left holding their firki spool. |

## Phone-Recorded Sound Effects (`public/games/patang/sfx/*.mp3`)
- **Format:** Mono MP3 (`128 kbps` or `96 kbps`), trimmed tightly to zero leading silence
- **Budget:** **Under 30 KB per clip**

| File | Moment | Target Duration |
| --- | --- | --- |
| `dhol.mp3` | KHEENCH hit in green zone | `0.25s – 0.45s` crisp dhol/hand-drum thump |
| `snap.mp3` | Rival kite cut or player string cut | `0.2s – 0.4s` dry thread/paper snap |
| `cheer-kai-po-che.mp3` | Rival kite cut victory shout | `0.8s – 1.4s` authentic `"Kai Po Che!"` cheer in your own voice |
| `wind.mp3` | Optional subtle background breeze loop during active duels | `2.0s – 4.0s` seamless gentle terrace wind loop |
