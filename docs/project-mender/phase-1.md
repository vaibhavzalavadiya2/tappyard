# Project Mender · Physics playground

Enter `/games/project-mender` on the local TAPPYARD server (`npm run dev`). The unlisted review route uses noindex metadata. Anyone with the URL can open it on a running server.

## The crossing

Walk from the workshop ledge to the open edge. Jump, cast toward the gold ring, keep steering forward through the low point of the swing, and release on the upswing. Landing on Lantern Terrace completes the Phase 1 playground and activates a local checkpoint. Explore the terrace or choose **Replay the crossing** to start again at the workshop. Falling returns Milo to the most recent checkpoint.

| Action | Desktop | Touch |
| --- | --- | --- |
| Move or steer in the swing plane | WASD or arrow keys | Left thumbstick |
| Orbit Milo through 360° or tilt the view | Drag the scenery with the left mouse button | Drag the scenery with a free finger, including while using the joystick |
| Jump | Space | Jump |
| Attach or release | E or click the highlighted ring | Thread / Release or tap the highlighted ring |
| Pause | Escape or pause icon | Pause icon |

## Implementation

- **Level and persistence.** `game/mender/level.ts` describes solids, one anchor and ordered checkpoints in metres. Y points up. The versioned save records a level ID and checkpoint ID. Unrecognized or damaged saves start at the ledge. If browser storage is unavailable, the current session still retains its checkpoint.
- **Simulation.** `simulation.ts` owns the player's body, input grace periods, solid contacts and thread. Fixed 120 Hz steps sweep a player-sized box against each axis. A finite segment test filters occluded anchors. The spring pulls only under stretch, dampens radial velocity, and limits force and outward speed. Attached steering projects onto the tangent plane. Releasing removes the constraint while retaining velocity.
- **Presentation.** `geometry.ts`, `renderer.ts` and `art.ts` produce instanced, depth-tested WebGL 2 meshes. Static scenery uploads once. Milo uses articulated procedural poses. The visual thread follows the simulation endpoints with extra sag when slack. The camera follows the player with a shortened boom near colliders and a separate portrait framing.
- **Input and lifecycle.** `input.ts` combines camera-relative movement with one-shot actions. `runtime.ts` owns the browser frame loop, resize handling, input reset, checkpoints and graphics cleanup. `components/games/Mender/Playground.tsx` owns the entry, HUD, joystick, pause and recovery UI. React receives changes to HUD values. Rendering and physics run independently of React.
- **Integration.** The dedicated App Router page loads the runtime only on the Mender route. The existing portal catalogue, wallet, cloud sync, and other games use their existing code paths.

## Asset manifest

| Runtime asset | Source | Production status |
| --- | --- | --- |
| Milo, ears, cape, satchel, foot shadow and movement poses | Original programmatic mesh assembly in `art.ts` | Gameplay-scale stand-in for a production rig |
| Mossy islands, ruins, mills, cloud banks, terrace and anchor beam | Original reusable geometry and deterministic placement | Playground kit for scale, sightline and collision review |
| Gold ring, thread and tension feedback | Original lit meshes, shader and HUD | Functional tether visualization |
| Menu and control icons | Existing TAPPYARD Lucide dependency | Interface |

The seven supplied reference images guide the long-eared silhouette, warm hood and cape, brass anchor, airborne ruins and cool atmospheric depth. The prototype HTML was skipped at the owner's request.

## Reproduce the checks

1. `npm run test:mender` exercises ground and aerial motion, jump grace periods, collision, clear and obstructed anchors, spring behavior, steering, momentum, three gap crossings at different release timings, respawn and save decoding.
2. `npm run build` creates the production route and runs TAPPYARD's existing SEO suite.
3. `npm run test:mender:browser` opens installed Chromium against a temporary loopback Next server on port 3128. Set `CHROME_BIN` for a custom browser path. To use an existing server, append `-- http://localhost:3000`. Append `-- --capture` to save test frames in a temporary directory. The test drives the actual game with keyboard and touch events and a controlled frame clock.

## Founder playtest

### Recorded checks

- Production build, TypeScript and the repository SEO gate passed. The existing seven game test commands and Open Graph asset check passed.
- Mender physics checks passed at the fixed timestep, including three release windows. Chrome 158 rendered the production route at 1080 × 660 with keyboard input and 390 × 844 with emulated multi-touch input. Both reached the terrace and loaded its checkpoint in a new page session.
- Rotating the emulated mobile viewport resized the drawing buffer. Pausing, focus loss and the WebGL-unavailable message were checked in the browser. The graphics tests used software WebGL and a controlled clock.
- Desktop mouse and emulated touch drags turned the camera through 360° and tilted it vertically. On touch, a second contact stayed on the joystick during the orbit. The desktop replay button at the terrace restarted the crossing.

### Review in person

Try approaching the ring off-centre, releasing early and late, missing the landing, and replaying after reaching the terrace. On a phone, keep the left thumb moving while the right thumb jumps and casts. Observe whether the player can see Milo, the active anchor and the landing at the decision point. Physical-device frame times, thermal behavior, Safari compatibility and unaided human success rates require hardware and human playtests.

The next milestone in the GDD adds the movable bridge panel, tie sockets, Pip rescue and shrine. The playground establishes the traversal and checkpoint contracts for that work.
