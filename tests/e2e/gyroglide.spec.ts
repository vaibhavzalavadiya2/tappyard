/**
 * GYROGLIDE E2E Browser QA Specification
 * Executed directly via headless Chromium CDP runner: `npm run test:gyroglide:browser`
 * (`scripts/test-gyroglide-browser.mjs`).
 *
 * Covers:
 * - Main Menu load, zero console/page/hydration errors
 * - How To Play tutorial dismissal & persistence
 * - Circular rotor drag clockwise -> rotor CW, ship CCW reaction torque
 * - Circular rotor drag counter-clockwise -> rotor CCW, ship CW reaction torque
 * - Keyboard ArrowLeft / ArrowRight & P/Escape pause/resume
 * - Gate collision hull decrement & recovery / full Level 1 win -> Level Complete -> Replay
 * - Daily Challenge, Endless Mode, Settings modal
 * - Mobile (390x844) & Desktop (1280x800) zero horizontal overflow
 */
export const GYROGLIDE_E2E_SCENARIOS = [
  'menu_and_tutorial_flow',
  'circular_rotor_drag_opposite_torque',
  'keyboard_steer_and_pause',
  'level1_clear_stars_and_replay',
  'collision_hull_damage',
  'daily_endless_and_settings',
  'mobile_and_desktop_viewport_fit',
] as const;
