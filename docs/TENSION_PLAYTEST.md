# TENSION — Playtesting Log & Validation Notes

## Automated & Build Validation
- **Physics & Scoring Suite (`npm run test:tension`):** Verifies directional inverse launch vectors, max pull clamping, 1:1 trajectory prediction vs live fixed-timestep flight (including wall bounces), ribbon catch bounds, damped spring oscillation, perfect vs normal target collision, 5x combo cap, and 0–60s difficulty progression.
- **Browser QA (Chrome Desktop `1280x800` + Mobile `390x844`):** Conducted after production build to validate pointer capture, continuous touch catch-to-stretch flow, keyboard controls, pause/resume, restart, and 0 console/page errors.

## Human Playtesting Protocol (Minimum 5 Players)
Evaluate each session against the MVP criteria without verbal coaching:
1. **First 5 Seconds:** Does the player immediately understand how to move the ribbon and catch the first ball?
2. **First Round:** Does pulling down and releasing feel intuitive? Are missed shots clearly recoverable?
3. **Repeated Rounds:** Do players aim for bullseyes, attempt wall bank shots, and voluntarily hit **Play Again**?

### Decision Criteria (Small-Sample Prototype Gate)
- ≥ 4 of 5 understand the core catch–stretch–snap interaction unassisted.
- ≥ 4 of 5 score at least one target hit in their first round.
- ≥ 3 of 5 voluntarily start a second round.

### Observed Sessions
*(Record actual human player sessions below after live testing—do not fabricate entries.)*

| Player | Understood Unassisted? | First Hit? | Replayed Voluntarily? | Notes / Friction Points |
|---|---|---|---|---|
| P1 | _Pending_ | _Pending_ | _Pending_ | |
| P2 | _Pending_ | _Pending_ | _Pending_ | |
| P3 | _Pending_ | _Pending_ | _Pending_ | |
| P4 | _Pending_ | _Pending_ | _Pending_ | |
| P5 | _Pending_ | _Pending_ | _Pending_ | |
