# WILDHATCH — Enemy Powered Evolution
## Master implementation prompt for Codex • TAPPYARD

Build the playable game described below in the current workspace. Act as the lead gameplay programmer, game designer, 2D art director, mobile UX engineer and QA owner. Inspect the repository, read its applicable instructions, inspect the four supplied images, make a short implementation plan and then implement, run, play, refine and test the game. Continue through the milestones in this prompt without waiting for routine approvals. Keep a working build at each milestone. Deliver actual working gameplay, art, interactions and tests. A plan, mockup, landing page or video alone does not complete this task.

**Player-facing title** — WILDHATCH  
**Tagline** — Your enemy creates your next monster.  
**Core promise** — Choose two beasts. Catch one enemy attack. Hatch a permanent ally that can turn this battle around.

The audience is global, including someone opening a game link on a budget Android phone. Use short, natural English in the game. Make the first discovery understandable from motion, icons and a few words. Aim for a player to say, “I let that fireball hit my castle because I wanted the poison. Then my new beast flew past their tank and stopped their healer.”

## 1. What matters most

1. Make the decision to catch, switch lanes or wait interesting in the first ten seconds.
2. Make enemies, lanes, costs, damage, counters and victory legible while the fight is moving.
3. Give the player ownership. The beast they create enters combat immediately and stays in their collection even if they lose.
4. Build depth through deck choices, enemy formations, attack timing, pair selection and replayable discoveries. Keep the journey stage based. Skip cutscene gates, account creation, building timers, stamina limits, loot boxes, paid power and mandatory grinding.
5. Match the supplied art direction in a responsive working game. Gameplay takes priority over decorative detail. Preserve TAPPYARD's existing site conventions.

Use this document as the gameplay authority when old demos, screenshots or notes conflict. Retire the one-lane Guard/Strike prototype, random between-wave mutations and three-owned-parent fusion from this version. Preserve historical project files unless a specific integration change is necessary. Use original designs, branding, characters, art, sounds and code. Use other strategy games only as genre context.

### Visual references in the accompanying folder

Open the files at full size and use each for its stated purpose. If only the text is available, use the descriptions below and proceed. State which references you inspected in your delivery.

| File | What to reproduce | What to adapt |
| --- | --- | --- |
| references/01-Egg-Catch.png | Two moments of the same event. A red dragon fires high, green venom strikes a gold-banded teal egg, the fort takes fire damage and a winged lion pounces on a robed owl. | Play this in real time on the actual battlefield. The two panels are a storyboard. Omit the poster captions and split screen. |
| references/02-Battle.png | Full-bleed valley, teal and red edge castles, three distinct dirt paths, green and red health bars, framed timer, five portraits, energy and one large action button. | Add costs, catch forecasts, lane sockets and an Egg button that becomes the hatchling's command. Use actual stage, timer, cards and HP. |
| references/03-Lab.png | Warm light through stone arches, left ingredient stack, large hero pose, cracked shell, dark navy plaques, gold trim and a decisive gold action. | The third row is an enemy attack. Label it “Poison · Enemy Scorpion” after discovery or “Catch an attack” before discovery. Only two owned parents are required. |
| references/04-Market.png | Sunlit bazaar, blue and teal awnings, lamps, three large beast portraits, Buy/Sell tabs, clear selection and gold action. | Use real balances, ownership, prices, disabled states and mobile layout. Screenshot numbers are illustrative. |

Do not ship these full screenshots as UI, stretch them across the canvas, bake labels into game art, expose the prompt publicly or include the reference folder in production bundles. Rebuild the illustrated world in layers, with independent animated creatures, interactive controls and actual combat state.

## 2. Start in the repository

- Inspect the project structure, package manager, scripts, current game routes, registry, layout, audio conventions, save patterns, analytics consent, tests and working tree. Preserve unrelated changes. Avoid rewriting the platform or replacing other games.
- For an existing TAPPYARD Next.js project, add the game at /games/wildhatch using its normal route, catalogue, thumbnail, metadata and shell conventions. Direct links must work. Reuse the existing game header and its single “All Games” link to / on desktop, tablet and mobile. No dropdown. Keep it outside the playfield. In immersive fullscreen, provide exit and a route home through Pause. Never cover the lanes with site chrome.
- In an empty workspace, create a minimal standalone TypeScript + Canvas 2D project with a local dev server and production build. Include an isolated mount/unmount boundary and explain how to embed it at the route above. If there is only a legacy standalone demo, build alongside it and keep the old demo available.
- Follow the existing dependency and formatting conventions. Prefer native browser APIs. No server, database, paid service, secrets, remote asset hotlinks or required sign-in. Do not publish, deploy, purchase assets, configure real ads or push commits unless separately requested.
- Choose sensible defaults for unspecified details. The numbers in this brief are initial tuning values. Keep them in data, test them and explain any material changes. Preserve the egg rules, ownership guarantee and three-lane tactical identity throughout.

## 3. The first session

Open on a living battlefield preview, the WILDHATCH wordmark and one large “Play Stage 1” button. Show a small sound control. One tap enters a real fight. No onboarding slideshow or forced visit to a shop. A returning player sees “Continue · Stage N” plus access to the campaign and collection. After the last stage, offer replay and missing discoveries.

A fresh profile owns Lion, Turtle and Eagle, has 300 gold and equips those three cards. Leave two squad slots visibly empty. Preselect Lion + Eagle as the free egg pair. The egg occupies a separate socket and costs no deployment energy.

### First minute, controlled by actual inputs

| Battle time | Encounter and feedback |
| --- | --- |
| 0–3 s | A small armored foe advances in the middle lane. Highlight Lion and show “Tap Lion, then a lane.” A successful placement spends energy and the Lion runs out from the left gate. |
| 3–6 s | Show an enemy Dragon preparing Fire above and a Scorpion preparing Poison in the middle. A stone guard shields a healing Owl in the middle. Ensure the Owl has an injured ally to heal. Trace both incoming attacks toward the player's side. |
| 6–10 s | Light the egg sockets. Show “Catch ONE attack” and the outcomes “Fire · Burn a group” and “Poison · Stop healing”. A single tap on a socket moves and arms the egg. Allow a switch before impact. Slow the first decision briefly for newcomers. |
| 10–15 s | Resolve what the player chose. One projectile shatters the shell, the other hits the fort. Give a short name reveal, a visible new ally and a glowing command. With Poison, highlight the Owl and teach “Tap Dive”. With Fire, highlight the clustered targets and teach “Tap Firestorm”. |
| 15–35 s | A new push opens another lane. Let the player decide between a Turtle defense, Lion pressure and an Eagle bypass. Show the consequence of the chosen power. |
| 35–90 s | Build toward a real siege. Defeat the enemy fort or win on remaining fort health at the bell. On results, show what hatched, why the match ended, earned gold and an immediate next action. |

These are encounter targets, not a forced movie. Respect early wins, missed catches, late input and either choice. A player who misses both attacks gets another readable opportunity about 12 seconds later if the egg is still unused. Never choose for them. Do not show a success tutorial for an action that did not happen. Make guidance skippable, contextual and non-repeating once learned. Turn off slow teaching on replays unless requested.

## 4. Real-time battle rules

- Three parallel lanes connect one shared player fort on the left to one enemy fort on the right. Every lane is a route to the same health pool. A unit stays in its lane unless a specifically documented skill says otherwise. Teal crests and orientation distinguish allies from red enemies independently of colour.
- Begin tuning with 1,000 HP per fort, a 90-second countdown, 10 energy maximum, 5 at the start and 1 energy per 1.4 seconds. Fractional energy fills smoothly. Aim for most wins in 60–90 seconds. The first stage may resolve sooner.
- Select a card and tap a lane, or drag the card into a lane. Spawn at the friendly gate. Validate the cost, cooldown, unit cap, stage state and target before spending energy. A failed drop costs nothing. Show the exact problem. Briefly highlight the chosen lane. A tap outside or Escape cancels selection.
- Set sensible deployment cooldowns such as 2 seconds per card. Start with a cap of 6 regular units per side per lane. Reserve additional space for the hatchling and boss. Prevent stacking into unreadable piles. Resolve spacing in simulation coordinates, never by screen pixels.
- Units advance, acquire valid targets, wind up, strike, recover, retarget and siege automatically. Ground melee engages the nearest blocker. Ranged units stop at range. Flying units may cross a ground blocker to attack a support target, remain vulnerable to anti-air and become targetable by melee while diving. A fort can defend itself with a modest short-range bolt against air and ground. A healer needs a valid injured ally. Stop healing promptly when its cast is interrupted.
- Show readable enemy deployment signals, hit timing, fort damage, blocking and status icons. Avoid noisy floating numbers. Give units real attack frames, contact reactions and death exits. Cap crowd control, define resistances and prevent permanent stun or healing loops.
- Use deterministic stage scripts plus a limited enemy deployment budget. Reactive counters may respond to visible units after a delay. Telegraph the next pressure lane. Do not read uncommitted player input, change a projectile's destination after launch or secretly adjust odds.
- A fort at zero ends the battle. On timeout compare remaining HP fractions without rounding. Simultaneous destruction or equal fractions are draws, with a free retry and any discovery preserved. Resolve the full final simulation tick, including catches and damage, before determining the result. Stop combat after resolution. Pause, retry and leaving must never double-award a reward.

## 5. The signature mechanic — one egg, one decision

**Preparation.** In the Evolution Lab choose one compatible pair of owned base beasts. Parents remain owned and deployable. The pair does not need to be in the active squad. Show legal partners first, with a reason and market shortcut for missing ones. Pair order never matters. Confirming “Prepare egg” is instant and free. Remember the pair for the next fight. Give a fresh egg on every attempt, including retries.

**Preview.** Only marked enemy special projectiles can hatch an egg. Give them large element shapes, names, source animations, a lane trail, a clear destination and a shrinking time ring. An ordinary shot, melee hit or damage-over-time tick can never trigger it. A launched special continues even if the caster dies. Specials travel past troops to the fort unless intercepted. Separate the warning from normal attacks visually and audibly. Use a consistent catch line roughly 18% across the playable distance from the left gate. Allow about 2.5–3 seconds from warning to interception on early stages.

**Choice.** Start with the egg docked. Tap a glowing near-gate socket directly, tap Egg then a lane, or drag the egg to a lane. Press Egg again to recall it. While armed, allow moves until the incoming attack crosses the line. Show the selected socket and projected outcome. Deploying troops must remain possible with an armed egg. A selected troop and a selected egg are mutually exclusive input modes. When a troop is selected, its placement takes precedence over the socket. The egg does not block ordinary traffic.

**Resolution.** Check for a crossing between previous and current projectile positions, even at low frame rates. Consume the egg and exactly one valid shot atomically. In the same tick, break exact ties by crossing time then stable projectile ID. Other shots keep moving and deal the forecast damage. An uncaught shot cannot be intercepted after it passes the line. Missing a shot keeps the egg available. The player can deliberately wait for a later boss attack. End the fight normally if they never catch anything.

**Payoff.** Immediately add one allied hybrid at the socket in the chosen lane for zero energy. Show a short shell crack, a flash of the caught element, a readable silhouette opening into motion, the name and a small “Discovered” notice on a first catch. Persist the discovery at that moment. Do not open a modal during combat. Repeat catches still block the shot and spawn the ally, with no duplicate collection credit, new-discovery banner or sale exploit.

**Command.** Replace the Egg control with the living hatchling's signature skill. The first use is ready as soon as there is a valid target. Start with a 12-second cooldown. Highlight the intended target before activation. When there is no valid target, explain why and spend no cooldown. If the hatchling falls, mark the command spent for that match. Regular squad-deployed hybrids keep their passive combat identity and use a weaker automatic version of their skill. Only the free live hatchling owns the manual command.

**The scene to get right.** Offer Fire in the upper lane for 160 forecast fort damage and Poison in the middle for 70. Catching Fire protects more HP and creates Solar Griffin, which can burn a group. Catching Poison creates Venomwing while Fire strikes the player's fort. Tap Dive to fly over the middle stone guard, hit the backline Owl and stop its healing output for 4 seconds. Show a crossed healing icon and the interrupted beam. Diving should have an obvious cost in positioning or vulnerability. If the healer dies before the tap, preview the next valid support or ranged foe, then the closest enemy. Neither route should be mandatory for victory. Set up later cases where the best choice changes with fort health, the next enemy wave or a missing discovery.

## 6. Creature roster and discovery

Use stable IDs separate from translated labels. Define unit role, energy cost, HP, damage, armor, movement, attack range, attack timing, targeting, traits, animation keys, sound and unlock source in data. Tune units against actual stages. Gold purchases unlock permanent cards. Blue energy is only for deploying them in combat.

| Base beast | Energy | First source | Tactical role |
| --- | ---: | --- | --- |
| Lion | 3 | Starter | Bites a single target, good against exposed damage dealers |
| Turtle | 3 | Starter | Braces to block frontal hits, weak siege |
| Eagle | 3 | Starter | Bypasses a front guard to harass support, fragile to ranged fire |
| Scorpion | 3 | 120 gold | Poison stinger suppresses healing received by its target |
| Wolf | 2 | 150 gold | Fast pressure, gains a capped bonus beside another Wolf |
| Rhino | 4 | 180 gold | Charges and pushes a blocker once, vulnerable after impact |
| Spider | 2 | 120 gold | Web snares fast ground targets and briefly grounds flyers |
| Tiger | 4 | 180 gold | Leaps against isolated enemies, weak into a braced line |
| Owl | 3 | 150 gold | Heals an injured ally in its lane, vulnerable to dives |
| Gorilla | 5 | 210 gold | Slow siege, heavy close-range slam |
| Stag | 3 | 150 gold | Briefly shields a nearby ally, shields do not stack |
| Dragon | 5 | 240 gold | Airborne splash attacker with a long, visible wind-up |

Use six curated pairs with six possible external powers each. This yields exactly 12 base beasts and 36 discoverable hybrids. Only the table's pairs are valid. Do not imply arbitrary combinations work. Each row supplies anatomy, movement and tactical role. Each column supplies a signature effect and a visible anatomical feature. Build all 36 from the same tested data model and make each obtainable in normal play.

| Parents | Fire | Ice | Lightning | Poison | Stone | Shadow Flame |
| --- | --- | --- | --- | --- | --- | --- |
| Lion + Eagle | Solar Griffin | Frostwing | Thunderclaw | Venomwing | Titan Griffin | Eclipse Griffin |
| Turtle + Rhino | Magma Ram | Glacierback | Stormhorn | Blightback | Bastion | Dusk Ram |
| Wolf + Scorpion | Cinderfang | Rimefang | Voltstalker | Plaguefang | Flintfang | Nightstalker |
| Tiger + Spider | Emberweb | Frostweaver | Sparkpounce | Viperstripe | Cragspinner | Gloomweaver |
| Gorilla + Owl | Sunwarden | Snowwarden | Stormsage | Thornsage | Granite Sage | Voidwarden |
| Dragon + Stag | Pyrecrest | Wintercrown | Skybreaker | Briarwyrm | Mountain Crown | Starless Wyrm |

- Family identities in row order are flying diver, armored charger, fast skirmisher, trap ambusher, heavy support and ranged aerial guardian. Start hybrid deployment costs at 4–6 energy by role. Preserve useful low-cost reasons to take base units.
- Fire bursts and burns groups. Ice briefly freezes or slows. Lightning arcs through up to three targets. Poison interrupts support or suppresses healing. Stone grants temporary protection. Shadow Flame hits a marked target and briefly weakens outgoing damage. Give each power a distinct shape and sound. Shadow Flame is a special option with a tradeoff, never an automatic upgrade.
- Derive one signature move per cell from family and element. For example, a Stone charger shields allies on impact while a Stone diver gains armor on landing. A Poison diver stops a healer's outgoing cast. A Poison trap prevents trapped enemies from receiving healing. Keep descriptions truthful to the mechanics. A new hue alone is insufficient differentiation.
- The Discovery Book shows a 12-base and 36-hybrid collection count, owned portraits, undiscovered silhouettes and a helpful clue for each unowned entry. Reveal a found recipe, role, ability, counters and an “Add to squad” action. Let a player jump to a cleared stage containing a desired element. A locked stage gives its unlock condition. Hide the secret power's name until the first relevant boss forecast.
- After a first hatch, use the Lab reveal style on results or via “View discovery”. Show two parents, the actual captured power and its source, then the beast on the pedestal. Never require purchasing an enemy species to catch its attack. A full squad opens a clear replacement picker. No silent replacement.

## 7. Campaign, economy and replay

The world map has five illustrated regions, six numbered stages per region, a visible route and one boss at each region's end. A victory opens the next stage immediately. Each cleared stage can be replayed freely with another pair. Each stage preview shows the main threat, forecast elements, boss if present, squad and egg pair. Put “Battle” in thumb reach.

### First playable checkpoint — Emerald Forest

| Stage | Encounter | Guaranteed powers and learning goal |
| --- | --- | --- |
| 1 · First Hatch | Guard, Owl, Scorpion and Dragon | Fire vs Poison. Learn deployment, interception and a command. |
| 2 · Split Trail | Runners in outer lanes and a slow center push | Ice vs Fire. Slow a rush or burn a group. |
| 3 · Stone Gate | Armored lead with ranged backup | Stone vs Poison. Protect a push or disable sustain. |
| 4 · Storm Crossing | Tight swarms followed by a flyer | Lightning vs Ice. Choose chain damage or control. |
| 5 · False Opening | Light first volley followed by a stronger healing formation | Fire early, then Poison vs Stone. Teach holding the egg. |
| 6 · Ancient Gorilla | A giant announces its slam lane, then exposes its guard during recovery | Fire vs Poison opening, Stone during the boss wind-up. Give the player time to respond, and a real reward for exploiting recovery. |

Keep the first six stages winnable with starters, good timing and no purchases. The special attacks can come from clearly illustrated enemy casters or stage hazards. Define the source of every forecast. Guarantee catch opportunities independently of a killable ordinary caster so one quick kill cannot erase the stage's advertised discovery. For example, use a visible enemy battlement caster for a scheduled volley.

### Full campaign after the checkpoint

| Region | Stages | New tactical pressure | Boss and response |
| --- | --- | --- | --- |
| Golden Desert | 7–12 | Fast packs, staggered attacks, a readable burrow marker | Sand Scorpion surfaces behind blockers. First Shadow Flame is guaranteed in the opening boss sequence of stage 12. |
| Frozen Kingdom | 13–18 | Temporary ice patches and shielded pushes | Frost Mammoth telegraphs a charge. Brace or send a flyer while it recovers. |
| Lava Mountains | 19–24 | Brief marked hot lanes and aerial escorts | Volcanic Dragon switches breath lanes with advance warning. Time the catch or move pressure to a safe lane. |
| Shadow Empire | 25–30 | Staggered mixed formations, healer escorts and competing catch windows | Shadow Chimera cycles through three clearly signaled attacks including a guaranteed Shadow Flame. |

Author each stage's deployment timings, lane patterns, power schedule, counterplay, AI budget and first-clear reward. Vary pressure, formation and timing as well as stats. Include a distinctive visual and behavior for each boss. On boss stages bring the boss in early enough to matter, with its own readable health and a link to the fort. While it lives, the enemy fort may be reduced to 1 HP but cannot fall. Show its shield and “Defeat the boss” in the preview and fight. Defeating the boss breaks the shield and deals a visible finishing siege hit to the enemy fort. If the boss still lives at timeout, the player loses. Explain this exception before battle. Simultaneous fort destruction still draws. No purchased unit or specific hybrid may be required. A missed secret attack is always available on replay.

### Between fights

- Use a compact campaign hub. Make Squad, Lab, Market, Book and Fort easy to reach without presenting six equally prominent calls to action. Keep the current stage as the primary action. Remember scroll and selected stage when returning.
- Equip one to five distinct owned cards. Prevent an empty squad. Show cost, role and attack type. Allow tap-to-swap, remove, inspect and undo before confirming. Support the original three-card opening. Never reserve the fifth card for the egg.
- The Beast Market offers permanent base unlocks only. Show all non-starters from the beginning, in browsable groups. Keep the three illustrative portraits from the reference as the opening selection. Turtle is already owned and marked accordingly. Its 90-gold base value may be displayed in details. Never charge for an owned species. Use the selected beast's actual price, current balance and balance after purchase. Buying Scorpion from 300 leaves 180. Buying Wolf next leaves 30.
- Award an extra copy of an already-owned base beast on selected first clears, starting with a spare Turtle at stage 2. Sell only these surplus copies for half base value, rounded down. Show the inventory count, exact proceeds and explicit confirmation. Retain a permanent original. Prevent selling unique creatures, hybrid discoveries, prepared parents' originals and the final owned copy. Keep Sell meaningful without encouraging a buy/sell loop.
- Start with 100 gold on first clear, 180 on first boss clear instead of 100, 30 on victorious replays, zero on loss or draw. Display the breakdown. No real currency, timed shop rotation, repeated first-clear payouts or ad requirements. No daily streak penalties.
- Fort improvements are immediate and optional. Start with two ranks each for walls (+5% base HP per rank), tower (+5% base bolt damage per rank) and production (+0.25 starting energy per rank). Start at 100 and 180 gold for the two ranks per branch. Show before/after effects and a visible fort detail per branch. Apply upgrades to the next battle only. Balance to keep lane and egg decisions important.
- Results offer Next Stage on a win, Retry on a loss or draw, plus change squad and view discovery. Explain one actionable cause using genuine battle events, such as “Two Wolves reached your bottom gate.” Make retry immediate with the same pair, squad and a new free egg. End the campaign on stage 30 with collection progress, region replay and a shortcut to a missing recipe. Never offer stage 31.

## 8. Art, interaction and sound

### Build a world that looks like the references

Aim for polished, hand-illustrated, dimensional 2D fantasy. Use clean tapered outlines, readable silhouettes, warm sunlight from the upper left, strong value separation, painted forms with crisp cel-shaded highlights, expressive faces, detailed armor and soft contact shadows. Keep the palette joyful. Give the foreground richer contrast than the landscape. The action should read even at phone size.

In Emerald Forest, layer a blue sky, snowy peaks, a sparkling waterfall, distant aqueduct, clustered pines, sunny grass, little wildflowers and three open earthen lanes. Put tall ivory stone towers with teal roofs, gold trim and a faceted crystal at the left edge. Mirror the opposing allegiance in ruby red on the right. Animate banners, water and subtle foliage economically. Show battle damage through chips, cracks and smoke. Keep the playable centre calm, with no oversized foreground leaves covering units.

Treat Venomwing as the signature character. Use a golden lion body, orange mane, ivory feathers with dark teal tips, a turquoise forehead gem and a segmented purple tail with a luminous green venom barb. Show wings folding, claws extending and the tail striking. The egg has a deep turquoise shell, bright gold ribs and a large diamond. Its seam lights up in the captured element just before it shatters. Add distinct silhouettes for a jade armored Turtle, white Eagle, silver Wolf, purple Scorpion, red Dragon, staff-bearing Owl and stone guard.

Use a confident, readable fantasy serif for prominent titles, a clear rounded sans for smaller labels, tabular timer digits, ivory text on navy, beveled gold rims, teal active states and warm gold primary buttons. Use restrained depth and reflection. Leave space around important controls. Avoid dashboard styling, generic gradient cards, emoji substitutes, geometric placeholder soldiers and unreadable ornate body fonts.

Create real, reusable production assets. If original image-generation tools are available, use the references to guide clean isolated sprites, portraits, modular body parts and background layers. Prepare consistent pivots, proportions, lighting and transparent edges. If such tools are unavailable, author polished layered vector illustrations with articulated parts and cache them as game sprites. Never depend on a remote generation call at runtime. Use owned or appropriately licensed fonts and sounds with attribution where required. Keep an asset inventory. Report any gap in art quality honestly.

### Motion and audio

- Give beasts idle breathing, anticipation, locomotion with planted feet or a wing cycle, wind-up, contact, hurt and defeat. Use separate bones or frames for limbs, tail, jaw and wings. Projectiles originate at the caster. Shadows track the ground. Make a wing passing over a guard legible.
- At impact use a brief recoil, dust and a directional burst. At hatch use a short crack, element trail, two or three large shell shards, a fast pose and the command lighting up. Keep all three lanes visible. Any brief hit stop must freeze gameplay time consistently. No long unskippable reveal.
- Give the egg a glassy chime, incoming Fire a rising rush, Poison a hiss, Dive a wing sweep and a successful anti-heal a crisp cut as the healing tone stops. Music should sit behind combat. Unlock audio on a user gesture, persist mute and volume, cap simultaneous voices and stop sound on pause, hidden tab and route exit.
- Respect reduced motion, support disabling shake and flashing, retain meaningful warning shapes and provide the same information visually with sound off.

### Responsive controls

- Desktop and wide tablet — place fort bars high left and right, stage and timer centered, pause at the outer edge. Reserve the bottom for energy, five cards and one larger Egg/command control. Let the game fill available space without stretching the art. Mouse and touch must both work.
- Phone landscape — reclaim vertical space with a shallow HUD and compact portraits. Account for the notch, browser bar and home indicator. Avoid global page scrolling while interacting with the battlefield. Keep the game usable without requesting fullscreen or locking orientation.
- Phone portrait — recompose into a compact top status row, tall three-lane field with edge forts, energy strip and a reachable bottom deck. Anchor the three catch sockets clearly inside their lanes. Use cropped decorative scenery and simplified fort edges. Maintain the same simulation distances and timings. Avoid shrinking the entire wide layout or forcing rotation. Stack Lab ingredients below the hero on narrow screens. Use a swipeable market with visible next/previous buttons and a fixed reachable purchase action.
- Target at least 44 × 44 CSS px per actionable control. At 320 px width move the Egg/command beside energy if needed. Keep lane targets large and separate. No mandatory precision dragging or hover-only information. Implement pointer capture and cancellation correctly. A cancelled drag never spends resources. Block accidental double actions and synthetic duplicate clicks.
- Keyboard — 1–5 selects cards, E selects the egg, Up/Down chooses a lane, Enter commits, Space uses the available command, Escape cancels or pauses, M toggles audio. Scope shortcuts to the active game and avoid stealing text entry. Provide visible focus, named DOM buttons, accessible modals, meaningful announcements for discoveries and keyboard alternatives for all canvas choices.
- Pause offers Resume, Restart, Sound, Reduced Motion and All Games. Pause automatically when hidden and require deliberate resume. Resizing or rotating keeps the current match intact. On returning from a hidden tab, never fast-forward through a catch window.

## 9. Engineering and persistence

- Use strict TypeScript and Canvas 2D for the battlefield. Use semantic DOM and the project's UI framework for menus, buttons, cards and accessible HUD. Keep frame-by-frame entity movement outside React state. Make game initialization safe under repeated mounting and development Strict Mode.
- Separate typed content, seeded simulation, commands, rendering, audio, UI, persistence and optional platform bridges. Keep the simulation runnable headlessly. Use a fixed step such as 1/30 second, requestAnimationFrame interpolation, bounded catch-up and stable IDs. Never let device speed alter damage, cooldowns or interception. Convert screen coordinates through the current viewport transform.
- Keep clear states for loading, home, map, preparation, battle, pause, results and collection. Use one authoritative battle clock, one place to resolve combat events and one place to grant rewards. Prevent input leaking through overlays. Tear down all timers, animation frames, listeners and audio when leaving.
- Use a versioned per-game save such as tappyard.wildhatch.v1 in localStorage, respecting existing platform conventions. Validate IDs and ranges. Save gold, owned units, spare counts, discoveries with source and first stage, pair, squad, cleared stages, best results, fort ranks, tutorial flags and preferences. Save immediately on hatch, purchase, sale, upgrade and result. Keep one-time rewards idempotent under repeated callbacks and reloads. Skip live battle resume for v1. Explain that an interrupted fight restarts while saved discoveries remain.
- Handle unavailable storage, invalid JSON, old versions and write failure gracefully. Keep a safe recoverable backup when possible. Fall back to memory with a clear “Progress will only last this session” notice. Never clear other game keys. Confirm any explicit reset.
- Keep the first playable download small. Target at most 3 MB compressed for game-specific initial assets and code, excluding the existing site shell. Lazy-load other regions and large portraits. Cache static scenery, atlas frames and vector rasterizations. Cap render resolution and particles on weaker devices. Aim for 60 fps on ordinary desktops and stable 30 fps on a budget phone. Measure and report actual results where possible. Do not equate desktop emulation with real Android performance.
- Keep the core embeddable with relative asset paths, a clean resize/pause/resume/destroy interface and no required host services. Leave optional platform hooks for game start, stop and results. Preserve existing approved integrations where applicable. Keep the default build ad-free. Future ads can run only at natural breaks outside play and cannot gate retries or discoveries. No claims of portal approval.

## 10. Build order and definition of done

### Milestone A — prove the decision

Build a complete, playable Stage 1 with the actual three lanes, two forts, starter cards, simultaneous Fire and Poison, both hatches, command targeting, healer behavior, victory, loss, retry and saved ownership. Prioritize the polished field, the egg and Venomwing. Play both routes. Confirm that catching Fire visibly saves more fort health and that catching Poison can break the healer formation. Fix the cause if one option always dominates. Record the exact input sequence for both routes.

### Milestone B — validate the first region

Finish stages 1–6, the first boss, all core screens, usable economy, save/load and mobile controls. Play through a clean profile. Resolve any broken counterplay, unreadable UI or inaccessible controls before expanding. This is an internal quality checkpoint. Continue directly into the full campaign after fixing issues. No separate approval is needed.

### Milestone C — complete and refine

Implement all 30 stages, 12 base beasts, 36 recipes, 5 bosses and all region art. Test a full route and replay to catch missing elements. Reduce any repetitive encounter by changing the threat, lane pattern or timing. Complete audio, accessibility, error states, integration and performance checks. Verify the production build. Do not mark partial work complete.

### Required tests

Use the project's test stack. Add lightweight deterministic tests where coverage is missing. Run actual browser interactions with available tools alongside simulation tests.

| Area | Required evidence |
| --- | --- |
| Egg | Test docked, armed, recall, lane switch just before impact, late tap, miss and recatch, normal-shot immunity, same-tick arrivals, low frame rate, one hatch per battle, and a catch on the final tick. |
| Signature fight | With equal initial HP and no other damage, catching Fire leaves 930 HP, catching Poison leaves 840 HP, catching neither leaves 770 HP. Verify the corresponding beast, shell removal, one consumed shot and actual healing interrupted for 4 seconds by Dive. Update expected values only if deliberately retuned. |
| Ownership | Hatch, lose, reload and equip the beast. Repeat the recipe. Check a single discovery entry, no duplicate payment, free fresh egg on retry and no lost parent. |
| Economy | Verify purchase arithmetic, blocked insufficient funds, rapid double clicks, sale of one spare Turtle for 45, protected original, capped upgrades and one first-clear reward per stage. |
| Combat | Verify targeting, cooldowns, energy, blocked spawns, wave timing, air counters, healer recovery, fort targeting, boss shield, timeout, draw and a clean restart. |
| Content | Programmatically validate 30 reachable stages, 5 bosses, 12 distinct base IDs, 36 distinct hybrid IDs, pair symmetry, valid assets, all six catch sources, reachable recipes, valid hints and a final stage with no invalid next link. |
| Browser | From a clean profile play Stage 1 both ways, test a missed catch, buy a beast, alter the squad, prepare another pair, play the first boss and reload. Test touch, keyboard and mouse, pause, tab switching, rotation, drag cancellation and repeated route changes. Check for runtime errors and audio leaks. |
| Layout | Capture and inspect the actual rendered game at 360×800, 390×844, 844×390, 768×1024 and 1366×768. Include a narrow 320 px check. Review active forecasts, a hatch, crowded combat, Lab, Market and results. Fix cropped units, tiny targets, covered controls, clipped labels, unreadable warnings and overlap. |
| Delivery | Run relevant lint, type checks, automated tests and the production build. Record exact commands and results. Separate unrelated pre-existing failures from regressions. |

Use representative deterministic play strategies to check for unwinnable stages, forced purchases and dominant tactics. Never give the test player extra energy, invulnerability or unlocked weapons to demonstrate a normal win. Keep debug shortcuts out of the production player experience. Automated results cannot establish player enjoyment.

### Deliver to me

Finish with a concise handoff covering the runnable project location, exact local start command and route, controls, implementation summary, major files, tests and results, screenshots of real gameplay, measured performance where available, tuning decisions and unresolved limitations. Clearly distinguish device tests from simulations. If an external dependency blocks a check, finish all independent work and state the exact remaining check. Leave a brief README with controls, save behavior, content editing instructions and the fastest way to reproduce both opening choices.

Include a small human playtest checklist for five first-time players. Observe without coaching. Can they deploy a unit, explain which attack they let through, use the hatchling, find it again after a loss and voluntarily try the other outcome? Record actual observations only when a real test occurs. Prioritize fixing a confusing catch or weak tactical payoff before adding optional features.

**Start now. Inspect the repository and reference images, then build the playable first encounter and continue through the complete game.**
