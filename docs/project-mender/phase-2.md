# Project Mender · Phase 2: The Broken Path (Vertical Slice)

Open `/games/project-mender` on the local TAPPYARD server (`npm run dev` or `npm run start`). The unlisted review route preserves `noindex` metadata and leaves the TAPPYARD homepage unchanged for founder review.

## Chapter 1 Vertical Slice Flow

1. **The Crossing (`checkpoint 0 → 1`):** Walk to the workshop ledge, jump, cast the golden thread (`E` / Thread / click highlighted ring), steer forward, and release onto **Lantern Terrace**.
2. **The Fallen Bridge (`milestone: broken → tied`):** Attach to the raised bridge ring, hold **Pull** (`F` / Pull) to lower the span into the terrace sockets, then press **Tie** (`Q` / Tie) to knot it permanently. Releasing early lets the counterweight lift the span back up; tying before alignment is rejected cleanly. Once tied, `ruins.deck` joins solid collision geometry so Milo can walk across to **Lantern House** (`checkpoint 2`).
3. **Rescue Pip (`milestone: tied → rescued`):** At Lantern House, attach to the cage latch ring (`E`) and hold **Pull** (`F` / Pull) to raise the latch. Pip emerges with a brief callout and follows Milo smoothly while full player control remains active.
4. **The Lantern Shrine (`milestone: rescued → restored`):** Swing across the final anchor (`ruins.finalAnchor`) to **Shrine Island** (`checkpoint 3`) and press **Interact** (`Enter` / Restore) at the shrine to ignite the golden shrine core and restoration beacons, opening the Chapter 1 Complete overlay with **Explore restored shrine**, **Replay Chapter 1**, and **Return to TAPPYARD**.

## Controls

| Action | Desktop | Touch (Portrait) |
| --- | --- | --- |
| Move / Steer | `WASD` or Arrow keys | Left thumbstick |
| Orbit / Tilt camera | Drag scenery with left mouse | Drag scenery with a free finger |
| Jump | `Space` | Jump button |
| Attach / Release thread | `E` or click highlighted ring | Thread / Release or tap highlighted ring |
| Pull bridge or cage latch | Hold `F` | Hold contextual `Pull` button |
| Tie aligned bridge | `Q` | Contextual `Tie` button |
| Activate Lantern Shrine | `Enter` | Contextual `Restore` button |
| Pause | `Escape` or Pause icon | Pause icon |

## Progress & Save Recovery

- `tappyard:mender:checkpoint:v1` stores `{ version: 2, level, checkpoint, milestone }`.
- Legacy Phase 1 saves (`version: 1`) migrate automatically: a saved `terrace` player resumes directly at **The Fallen Bridge** without replaying the opening swing.
- Corrupt or unavailable `localStorage` falls back safely to the start of the chapter without throwing.
