# Project Mender · Phase 4: Chapter 2 — The Whispering Grove

Open `/games/project-mender` on the local TAPPYARD server (`npm run dev` or `npm run start`). Chapter 1 (`The Broken Path`) and Chapter 2 (`The Whispering Grove`) are playable end-to-end on desktop and portrait mobile with local progression saves.

## Chapter 2 Progression (`tappyard:mender:campaign:v1`)

1. **Hollow Roots (`checkpoint 0 → 1`, Chain Swings):** Jump off Hollow Roots Ledge, cast the golden thread onto the first overhead vine ring (`E`), release on the upswing, and chain-attach midair onto the second overhead vine ring to land on **Bramble Terrace**.
2. **Keeper Memory & Living Bough (`milestone: dormant → bridged`):** Optionally approach the glowing **Keeper Memory Stone** and press **Interact** (`Enter` / `Listen`) to hear a Loom fragment. Attach to the rising **Living Bough** tip ring (`E`), hold **Pull** (`F` / `Pull`) to lower the branch across the chasm into the living bark sockets, and press **Tie** (`Q` / `Tie`) to weave a walkable canopy bridge onto **Hollow Heart**.
3. **Seed of Light (`milestone: bridged → carrying`):** Step up to the glowing **Seed Cradle Pedestal** at Hollow Heart and press **Interact** (`Enter` / `Take Seed`) so the Seed of Light orbits beside Milo and Pip.
4. **Canopy Crossing & Heart-Tree Revival (`checkpoint 2 → 3`, `milestone: carrying → revived`):** Chain-swing across both final Canopy vine rings carrying the Seed of Light to **Heart-Tree Sanctuary**, then press **Interact** (`Enter` / `Plant Seed`) to awaken radiant emerald-gold canopies and golden Loom root filaments spanning the entire grove.

## New Architecture & Modules
- `game/mender/grove.ts` — Declarative `whisperingGrove` (`ChapterId = 2`) islands, 4 overhead chain-swing anchors, Keeper Memory Stone, Living Bough hinge/sockets, Seed Cradle, and Heart-Tree Sanctuary.
- `game/mender/audio.ts` — First-gesture procedural Web Audio cues (jump, land, thread attach/release, knot tie, Pip rescue, Keeper memory, Seed bonding, shrine revival) with top-bar mute toggle.
- Multi-chapter save compatibility (`tappyard:mender:checkpoint:v1` preserved verbatim for Chapter 1; `tappyard:mender:campaign:v1` stores active chapter, unlock state, and Chapter 2 milestone progression).

## Remaining Scope (GDD Chapters 3–6)
- Chapters 3 (`The Forgotten Works`), 4 (`The Stormbound Isles`), 5 (`The Sea of Memories`), and 6 (`The Last Thread`) remain future milestones per `PROJECT_MENDER_MASTER_GDD (1).md`.
