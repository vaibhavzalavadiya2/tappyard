# PROJECT MENDER: THE LAST THREAD
## Master game design and implementation brief for Cursor AI

**Status:** Proposed design, not a validated production plan. All names are working names. **Owner:** TAPPYARD. **Product:** A premium, original, true-3D browser adventure inside the existing TAPPYARD Next.js project. The current standalone Canvas 2D prototype is a gameplay reference, not the final rendering engine.

## 1. Non-negotiable product vision

Build a third-person adventure where a small creature uses a golden elastic thread to traverse, pull, repair, rescue, redirect machinery and change the world. A broken world gradually becomes a living home. The thread is a versatile tool, not a repetitive connect-the-dots objective. The player should enjoy moving even when no objective is active. Design for desktop landscape and mobile portrait from the beginning; do not assume they can share identical framing or controls without testing. No installation, mandatory account, forced ads during gameplay, pay-to-win or dark patterns. Preserve existing TAPPYARD games and homepage behavior except explicitly approved integration changes.

**Core pillars:** (1) joyful physical movement; (2) meaningful restoration with visible consequences; (3) discovery and emotional companionship; (4) multiple physical solutions where practical; (5) a distinctive, consistent visual identity. Prioritize responsive controls and clarity over visual complexity. Avoid building a giant open world, multiplayer, procedural infinite worlds, combat systems or elaborate cinematics before validation.

## 2. Full story and characters

### Premise

The world of Aeral once held together through the Loom, an ancient network that carried energy, water and memories between communities. The Great Unravelling shattered its islands and left many creatures stranded. Milo, a tiny cream-colored, long-eared Mender wearing a warm amber cape, awakens inside an abandoned workshop with a single living golden thread. A small spirit named Pip emerges from a broken lantern. Together they travel between fragments, restore lifelines, and gradually uncover the truth: the Loom's caretaker, the Keeper, tried to preserve everything permanently. Its rigid network could no longer adapt to change and snapped. The Keeper is not inherently evil; it fears losing the people it once protected.

Milo's journey starts with saving one creature and becomes a lesson in building relationships that can stretch, change and survive loss. In the finale, the old central Loom cannot be restored exactly as it was. Milo and Pip create a flexible network of independent islands, allowing communities to reconnect without making them dependent on one fragile machine. The world's restoration is visible in gameplay. Keep dialogue short, expressive and easy to localize. Use environmental clues, animations and actions rather than lengthy cutscenes. No lore dumps or forced moral speeches.

### Characters

- **Milo:** Playable hero; curious, persistent, expressive, not a fighter by default. Movement and cape convey emotion. Gains physical tools through challenges, not grinding.
- **Pip:** Rescued lantern spirit; a companion who illuminates clues and provides optional hints after repeated failure. No constant chatter.
- **The Keeper:** Ancient caretaker, gradually revealed through broken recordings and machinery. Final encounter involves adapting and repairing its unstable system, not defeating a generic villain.
- **Island inhabitants:** Small families of spirits, birds and mechanical creatures. Each rescue has a visible impact: a light, garden, working machine or reopened path.

### Six-chapter campaign (proposed full release: 18 compact levels, 3 per chapter, target 3–5 hours first completion; validate scope before committing)

| Chapter | Three proposed levels | New experience | Story payoff |
|---|---|---|---|
| 1. The Broken Path | Awakening; The Fallen Bridge; Lantern Shrine | Move, jump, attach/release, swing, pull and tie | Rescue Pip and restore first shrine; discover map |
| 2. The Whispering Grove | Hollow Roots; Canopy Crossing; Seed of Light | Chain swings, pull branches, transport seed | Forest revives; discover that living things depend on the Loom |
| 3. The Forgotten Works | Silent Mill; Gear Garden; Heart of the Mill | Move counterweights, rotate mechanisms, redirect power | Restore water to a village; find the Keeper's first memory |
| 4. The Stormbound Isles | Windward Cliffs; Lightning Relay; Eye of the Storm | Wind, moving anchors, timing and stabilizing structures | Rescue stranded travelers; discover how the old Loom failed |
| 5. The Sea of Memories | Lost Lanterns; Echo Vault; The Keeper's Door | Combine multiple connections, optional exploration, memory fragments | Discover the Keeper's motive and recognize its fear |
| 6. The Last Thread | Fractured Loom; The Keeper's Trial; A World Rewoven | Combine all abilities; repair and release unstable links | Build a resilient network, reunite survivors, return to a restored home |

The chapter hub, a little floating workshop, evolves after every milestone. Players can revisit completed areas and see the results. Optional secrets, skill routes and rescue objectives encourage replay. End credits follow a short playable celebration. No endless filler. Content count and campaign length are planning targets, not promises. If 18 levels are too costly, reduce to fewer excellent levels without padding.

## 3. Gameplay specification

### Core loop

Explore → identify physical opportunity or danger → choose a thread action → execute with timing and momentum → recover from failure or succeed → see environmental change → unlock a route or story moment → continue. Give players the freedom to perform optional stunts and find secrets. Do not reduce all obstacles to filling a progress bar. Introduce one new interaction at a time, then combine it with existing mechanics.

### Player and camera

True 3D scene, meshes, depth, lighting, skeletal character animation, collision and physics in 3D coordinates. Player walks along X/Z, jumps along Y, and swings in 3D. Use compact guided spaces, generous landing platforms and an assisted third-person camera; no free-camera requirement on touch. Begin with a constrained crossing in the prototype, then expand to full directional movement. Use camera-relative input, smooth follow, look-ahead and obstruction avoidance. On portrait, frame destination and nearby anchor above or ahead, pull camera back as appropriate and design narrow traversal corridors. Test mobile rather than just cropping desktop.

### Actions

- Walk/run: WASD or arrows / touch joystick. Jump: Space / Jump button. Give forgiving coyote time and jump buffering.
- Attach/release: E or click selected anchor / contextual Thread button or tap visible anchor. Show valid targets by distance and line of sight; highlight current target. Release preserves momentum. Never attach through walls.
- Swing: steer tangentially while attached. Gravity and elastic tension determine motion. Limit maximum speed and stretch; use visible/audio feedback rather than sudden unexplained failure. Tune stable physics and comfortable arcs.
- Pull: hold F / Pull button. Reel the tether or apply force to a designated movable body such as a bridge panel or counterweight. Use limited range, tuned mass and stops. Clearly distinguish reeling yourself from moving an object.
- Tie: Q / Tie button. Secure aligned sockets or approved endpoints; permanent connection updates physical constraints and world state. Limit active tethers to keep scope and UI readable. Undo/retry allowed when not story-locked.
- Release/cut: contextual action in later chapters. Introduce only after tie is understood. Used in finale to remove overloaded links safely.
- Interact: contextual button/key for shrines and dialogue. Escape pauses. Remap controls later if feasible.

**Physics model:** Start with a single simulated tension-only spring/rope between world anchor and player attachment point. Spring force acts along tether when stretched, with relative velocity damping; no compression push. Apply fixed-step simulation, clamp force/stretch, and tune release momentum and collision. Use physics constraints for movable structures and permanent connections. Render an independently smoothed emissive curve matching endpoints; the rendered rope is not the collision simulation. No complex rope wrapping, cutting anywhere, or multi-rope entanglement in MVP. Evaluate simple obstruction handling, detachment feedback, and edge cases. Do not invent library APIs: inspect installed versions and official documentation before implementing.

### First playable level: The Broken Path

1. Spawn at workshop ledge. Teach movement and jump using a safe step. Show next anchor with golden pulse.
2. Cross a small gap by attaching, swinging and releasing. Provide safe checkpoint. A second optional route rewards precise momentum.
3. Reach a collapsed bridge. Attach to movable panel, pull into alignment, then tie it to a fixed socket. Bridge physically becomes walkable. Show restored path.
4. Rescue Pip by lifting or pulling a cage latch. Pip follows Milo; show a short expressive animation.
5. Use bridge and one final swing to reach the shrine. Restore light, open chapter-complete screen, save progress.

The reference HTML has analogous objectives (cross canyon, restore bridge, rescue spirit, finish), A/D movement, Space jump, E attach/release, F pull and Q tie. Retain its clarity while replacing Canvas 2D presentation with real 3D mechanics. Build the five-step level before adding later chapters.

### Progression and failure

Unlock skills by learning and story, not buying stats. Optional sparks and memory fragments reveal cosmetics or lore, not compulsory grinding. Place checkpoints before high-risk traversal, reset physics and input cleanly on death, preserve already committed repairs where consistent. Quick retry with no ads or arbitrary lives gate. Provide hints after repeated failures. Keep progression and difficulty gradual; let players replay levels. Avoid skill trees and currencies until the core adventure is proven.

## 4. Premium visual and audio direction

Use the supplied concept art as style reference, not a flat gameplay backdrop. Stylized handcrafted miniature world: moss-covered stone blocks, rounded shapes, warm light, blue atmospheric depth, floating islands, tiny plants, glowing golden thread, purple fabric and teal vegetation. Character silhouette should be immediately readable at gameplay scale. Build reusable modular cliff, arch, pillar, bridge, foliage, anchor, shrine and machine assets. Export Blender models as optimized GLB/glTF, consistent scale/pivots and material naming. Rig Milo with idle, run, jump, fall, hang, swing, pull, tie, land, rescue/celebrate states. Prototype can use real 3D primitives before final models; clearly label them as placeholders. AI-generated concept art is not a rigged model or animation. Maintain an asset manifest with license/source and replacement status. Do not copy existing game IP or assets without rights.

Use baked or inexpensive lighting where practical, directional sun, ambient fill, fog and selective emissive glow. Add particles for successful repair and animated water with budget-conscious techniques. Avoid expensive fur, real-time volumetrics and high-resolution shadows on mobile. Sound: subtle ambient wind, soft musical themes that evolve as areas restore, rope stretch, attach, release, landing, knot and rescue cues. Use licensed or original music and effects. Add independent volume controls, mute and reduced-motion settings.

### UI

Start menu: Continue / New Game / Chapter Select / Settings. HUD: concise objective, optional sparks, pause, contextual anchor and tension indicator only when useful. Tutorial prompts disappear after mastery. Pause: resume, restart checkpoint, settings, exit to TAPPYARD. Chapter complete: completion, optional secrets, next chapter, replay, home. Mobile: safe areas, joystick bottom left, context-aware buttons bottom right, no overlapping objectives or canvas; support pointer cancellation and multi-touch, avoid page scrolling during game. Prefer minimal game-first HUD rather than excessive decoration.

## 5. TAPPYARD integration and architecture

First inspect the actual repository, package manager, Next.js routing conventions, dependencies, styling, existing game pages, SEO, analytics, shared UI and test scripts. Do not rewrite or upgrade unrelated code. Use existing conventions when possible. Suggested stack: TypeScript, React Three Fiber + Three.js, Rapier via compatible React integration, Blender GLB models. Verify package compatibility before installation. Use browser-only dynamic import for the game canvas; keep SEO page/hero light and avoid loading the entire 3D bundle until the player enters the game. Feature route e.g. `/games/project-mender`; use actual repo routing conventions. Add a full-width flagship homepage hero using optimized static artwork and a clear Play Now CTA; keep existing catalog below. Do not add login/account infrastructure unless requested. Local versioned saves initially (localStorage, resilient to corruption); explain local-only saves to users. Pause simulation when tab hidden, release keys when focus lost, handle WebGL failure with helpful fallback.

Suggested logical modules (adapt to repo, not mandatory folders):
- GameShell / menus / responsive HUD / accessibility
- GameScene / lighting / camera / renderer quality
- PlayerController / input adapters / animation state machine
- ThreadSystem / anchor targeting / physics constraints / visual tether
- Interactables / bridge, latch, winch, gears, shrine
- LevelRuntime / reusable data-driven scene definitions / checkpoints
- QuestState / story triggers / progression / save versioning
- AssetRegistry / sound manager / telemetry / tests

Keep high-frequency physics/render state outside React component rerenders. Separate game logic from presentation. Define typed level data: id, scene, spawn, anchors, sockets, obstacles, checkpoints, goals, events, exits, unlocks. Design reusable components and prefabs rather than hardcoding all levels into one file. Store source assets and exported runtime assets consistently. Make failure states, resets, restart and save/load deterministic where feasible. Track anonymous events with existing privacy-conscious analytics only if available; do not invent backend endpoints or send personal information.

## 6. Performance and test acceptance

Targets, not measured achievements: stable 60 FPS on capable desktops and at least 30 FPS on representative mid-range mobile; start with DPR cap and mobile quality preset. Initial playable payload aim 8 MB or less compressed, with later chapters lazy-loaded; measure and adjust based on asset needs. Use instancing, LOD, compressed textures, texture atlases, culling, simplified colliders and limited lights. Avoid excessive dynamic shadows and post-processing. Test desktop Chrome, Firefox, Safari where available, Android Chrome and iOS Safari on actual devices before launch. Test portrait/landscape resizing, browser focus loss, touch cancellation, checkpoints, repeated attach/release, fast collisions, blocked anchors, out-of-bounds, bridge tie validation, rescue, save corruption and completed level reload. Check existing site pages and production build. Report exactly which tests ran; do not claim real-device or FPS validation without evidence.

## 7. Production gates — do not implement all chapters in one response

**Phase 0: Audit and design.** Inspect repo and references, record constraints in `docs/project-mender/`. Create implementation plan, asset manifest, architecture and acceptance checklist. Identify conflicts, no destructive changes.

**Phase 1: Physics playground.** Real 3D scene, player controller, keyboard/touch input, camera, one anchor, swing/release, collision, checkpoint, simple HUD. Success: a player can move and cross the gap repeatedly without confusing input or unstable physics. Do not add final art yet.

**Phase 2: Complete playable Chapter 1 vertical slice.** Extend playground to the bridge, tie sockets, rescue Pip and shrine. Add save, restart, responsive menu and polished first environment. Integrate game route and hero (hero only when demo is ready to be tested). Test all interactions and browser production build. This is the first milestone, not full release.

**Phase 3: Human validation.** Recruit 15–30 external players across desktop/mobile. Observe rather than coach. Proposed thresholds: at least 70% cross the first gap unaided within two minutes, at least 60% finish the slice, at least 50% choose an optional replay/continuation or express clear desire to play another chapter, stable gameplay without critical bugs on tested devices. These are early heuristic targets, not market proof. Measure actual voluntary continuation and repeat sessions where possible. If controls fail, simplify; if fun fails after two meaningful iterations, reconsider mechanic before art/content spending.

**Phase 4: Content pipeline and Chapter 2.** Build one reusable new mechanic and level kit. Measure time and effort per level, improve editor/data workflow, validate visual style and performance. Lock scope only after this.

**Phase 5: Remaining chapters, polish and release.** Implement one chapter at a time, reuse mechanics, playtest, then accessibility/localization/audio and launch. Proposed scope: six chapters, 18 levels; can be reduced if testing, time or budget demand. Avoid placeholder levels presented as finished content. Publish updates only once the actual build is stable.

## 8. Instructions to the coding AI

Treat this document as the single evolving specification. Read the entire document, the provided HTML prototype and the supplied concept images. Distinguish validated behavior, creative proposals and unimplemented features. First audit the repo. Explain relevant architecture decisions and assumptions. Then implement Phase 1 in small reviewable changes; do not attempt the complete campaign in one generation. Use actual working 3D rendering and physical interaction, not static screenshot backgrounds or CSS perspective tricks. Do not import unlicensed assets, invent APIs, overwrite unrelated games, disable tests, or claim a feature is working without testing. Keep docs and a progress checklist in sync with implementation. After each milestone, report changed files, test commands and results, limitations, remaining work and instructions to run locally. Stop at the end of the approved milestone and request founder review before advancing. Preserve a playable build at each milestone.

**Inputs to supply to Cursor:** This document, `project-mender-prototype.html`, `project_mender_the_broken_path.png`, `project_mender_shrinebound_swing.png`, `how_project_mender_works.png`, `tappyard_project_mender_hero.png` and access to the actual TAPPYARD repository. The generated images are visual references only. Actual models, textures, sounds, and rigged animations must be created or acquired separately. The art, story, scope, engine choices, timings and metrics in this document are proposals requiring validation; no promise of commercial success.
