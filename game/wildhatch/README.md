# WILDHATCH

Run `npm.cmd run dev` in the TAPPYARD root and open [the game](http://localhost:3000/games/wildhatch). On macOS or Linux use `npm run dev`. The route, header and below-fold guide live in `app/games/wildhatch/page.tsx`. No game backend or extra dependency is required.

## Reproduce both opening choices

A new profile has Lion, Turtle, Eagle, two empty slots, 300 gold and a free Lion + Eagle egg. Use a fresh browser profile to see beginner guidance, or enable it on the Stage 1 preview.

1. Play Stage 1. Tap Lion, then the middle path. On keyboard press 1, then Enter. The enemy Guard starts injured and the Owl will begin healing it.
2. At 1:24 on the clock, tap the top socket before impact. Solar Griffin catches Fire. The Poison shot leaves 930 HP. Tap Firestorm or press Space when the group is highlighted.
3. Pause and Restart. Repeat step 1 and tap the middle socket instead. Venomwing catches Poison. Fire leaves 840 HP. Tap Dive or press Space to cross the guard and interrupt the Owl. Healing is blocked for up to four seconds, ending sooner on death.
4. For a control, leave the egg docked. Both attacks leave 770 HP before other damage. Watch for another volley at 1:12.

Select a card and tap a lane, or drag it there. Tap a socket directly, or use Egg and a lane. Press Recall to dock an armed egg. Number keys 1–5 select cards, E selects or recalls the egg, Up and Down choose the lane, Enter commits, Space commands the hatchling, M toggles audio and Escape cancels or pauses. The shared game header also offers fullscreen. Leave through Pause or All Games.

## Progress

Only the current browser profile stores the collection. `tappyard.wildhatch.v1` contains ownership, discoveries, squad, egg, spare copies, preferences, upgrades, first clears and best surviving HP. A validated backup lives at the same key with `.backup`. Damaged data is preserved with `.damaged` where possible. Blocked storage limits progress to the session. No live fight is restored. Leaving restarts the stage and keeps discoveries. TAPPYARD records cleared stages as stars under `tappyard.wildhatch.stars`.

For the first six stages, try rotating Lion, Lion, Eagle, Lion and Turtle across the paths. Concentrate on the middle when the Gorilla arrives. On a boss stage the shield keeps the enemy fort at a minimum of one HP. The boss must die before time runs out. Beating it deals a 360 HP siege hit. A first win grants 100 gold, or 180 for a boss. Replays pay 30. Only surplus copies earned on first clears can be sold.

## Editing

- `content.ts` defines stable numeric IDs. Keep 0–11 for bases, 12–47 for row-major pair and power combinations, 48 for the Guard, 49–53 for bosses. Keep saved IDs stable or migrate the save version. `picture()` maps these IDs to independent sprite files.
- Edit the stage calls in order. Arguments are number, name, counterplay hint, enemy energy budget, formation tokens, attack tokens and optional spare ID. In a formation like `9:2BO`, the Guard appears at second 9 in lane 2 followed by an Owl 33 ticks later. See `formation` for letters. In `6:10160`, second 6 and lane 1 launch element 0 with 160 damage. The trailing damage is optional. A region contains six entries. Every sixth entry loads its boss.
- `battle.ts` owns simulation, commands, actions, stage hazards, status durations and the final tick. Deterministic schedules replace random rolls. World x runs from 0 to 100. The interception line is 18. Timings use 30 ticks per second. Player siege damage scales by 0.76, tower bolts start at 25 for the player and 20 for the enemy. The opening Owl has a shorter cycle to expose an actual interrupt. The final boss uses a faster three-head rotation.
- `session.ts` mounts and tears down a match. It caps catch-up, requires resume after tab hiding and bridges optional start and result hooks. `field.ts` caches painted scenery and draws interpolated fighters. The React HUD and menus use semantic buttons. `save.ts` is the sole economy and persistence layer.
- Assets are local under `public/games/wildhatch`. Change the root via `path` in content. The game uses TAPPYARD's Fredoka font, Georgia fallback and existing Lucide controls. See [art notes](ART.md).

## Verification

From the repository root in PowerShell, run these commands. Start the production server in its own terminal before the browser check.

```powershell
node scripts/test-wildhatch.mjs
node_modules\.bin\eslint.cmd app/games/wildhatch game/wildhatch scripts/test-wildhatch*.mjs
node_modules\.bin\tsc.cmd --noEmit --incremental false
npm.cmd run build
node_modules\.bin\next.cmd start -H 127.0.0.1 -p 3141
```

```powershell
$env:WH_URL='http://127.0.0.1:3141'
$env:WH_FULL='1'
node scripts/test-wildhatch-browser.mjs
```

Set `CHROME_BIN` if Chrome is installed elsewhere. Omit `WH_FULL` for the six-stage browser checkpoint. Browser captures go to `.next/wh-check` unless `WH_SHOTS` is set. The opening uses real time. The campaign replay advances browser frame callbacks with an external clock and clicks cards, lanes and commands from a recorded winning input sequence. No production cheats or injected progress. Desktop Chrome emulation cannot establish performance on a physical Android device.

## Five first-time players

Use five fresh profiles. Observe without coaching. For each participant, record the device, first deployment time, their explanation of the attack they let through, whether they triggered the command, whether they found the discovery again after losing, and whether they voluntarily tried the other catch. Mark unobserved behavior as unknown. Review confusing timing or weak payoff before adding optional features. No human observations have been collected.

