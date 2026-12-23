import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

// Lightweight in-memory TS loader for testing lib/analytics.ts directly
const cache = new Map();
function loadTs(relPath) {
  const full = path.resolve(relPath);
  if (cache.has(full)) return cache.get(full);
  const src = fs.readFileSync(full, 'utf8');
  const transpiled = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
    fileName: full,
  }).outputText;

  const mod = { exports: {} };
  cache.set(full, mod.exports);
  const req = (spec) => {
    if (spec.startsWith('@/')) return loadTs(spec.slice(2) + '.ts');
    if (spec.startsWith('./') || spec.startsWith('../')) {
      return loadTs(path.resolve(path.dirname(full), spec.endsWith('.ts') ? spec : spec + '.ts'));
    }
    throw new Error('Unexpected import: ' + spec);
  };
  new Function('require', 'module', 'exports', transpiled)(req, mod, mod.exports);
  cache.set(full, mod.exports);
  return mod.exports;
}

// Mock browser globals with production host tappyard.com
const ls = new Map();
const ss = new Map();
const gaEvents = [];
const clarityCalls = [];

function makeStorage(map) {
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

globalThis.window = {
  location: { hostname: 'tappyard.com' },
  localStorage: makeStorage(ls),
  sessionStorage: makeStorage(ss),
  gtag: (...args) => gaEvents.push(args),
  clarity: (...args) => clarityCalls.push(args),
  addEventListener: () => {},
  removeEventListener: () => {},
  setInterval: () => 1,
  clearInterval: () => {},
};
globalThis.document = {
  hidden: false,
  addEventListener: () => {},
  removeEventListener: () => {},
};

const analytics = loadTs('lib/analytics.ts');

console.log('--- TAPPYARD Analytics & Clarity Test Suite ---');

// 1. Respect consent denial
ls.set('tappyard_analytics_consent', 'denied');
analytics.trackCategorySelect('Arcade', 'pills');
assert.equal(gaEvents.length, 0, 'No events must fire when consent is denied');
ls.delete('tappyard_analytics_consent');
console.log('1. Consent gating: OK');

// 2. Non-production host gating
globalThis.window.location.hostname = 'localhost';
analytics.trackCategorySelect('Arcade', 'pills');
assert.equal(gaEvents.length, 0, 'No events must fire on localhost');
globalThis.window.location.hostname = 'tappyard.com';
console.log('2. Production host gating: OK');

// 3. Discovery & platform UI events
analytics.trackGameCardView('wheelie-bloom', 'featured');
analytics.trackGameCardView('wheelie-bloom', 'featured'); // duplicate should be ignored
assert.equal(
  gaEvents.filter((e) => e[1] === 'game_card_view').length,
  1,
  'game_card_view must deduplicate per placement+game'
);
analytics.trackGameClick('wheelie-bloom', 'featured', 'homepage_featured');
analytics.trackFavoriteToggle('wheelie-bloom', true, 'featured');
analytics.trackFavoriteToggle('wheelie-bloom', false, 'featured');
analytics.trackSearchQuery('wheelie', 1, 'desktop');
analytics.trackCategorySelect('Arcade', 'pills');
analytics.trackDailyRewardClaim(50);
analytics.trackShareClick('wheelie-bloom', 1200, 'challenge_share');
analytics.trackFullscreenToggle(true, 'wheelie-bloom');
analytics.trackFullscreenToggle(false, 'wheelie-bloom');

const names = (arr) => arr.map((e) => e[1]);
for (const expected of [
  'game_card_view',
  'game_click',
  'favorite_add',
  'favorite_remove',
  'search',
  'category_select',
  'daily_reward_claim',
  'share_click',
  'fullscreen_enter',
  'fullscreen_exit',
]) {
  assert.ok(names(gaEvents).includes(expected), `Missing GA4 event: ${expected}`);
}
console.log('3. Discovery & platform UI events: OK');

// 4. Game open -> ready -> start (first action) -> pause/resume -> replay -> daily -> second game
analytics.trackGameOpen('wheelie-bloom');
analytics.trackGameOpen('wheelie-bloom'); // deduped
assert.equal(gaEvents.filter((e) => e[1] === 'game_open').length, 1);
assert.equal(clarityCalls.filter((c) => c[0] === 'event' && c[1] === 'game_open').length, 1);

const openEvt = gaEvents.find((e) => e[1] === 'game_open')[2];
assert.equal(openEvt.game_id, 'wheelie-bloom');
assert.equal(openEvt.game_name, 'Wheelie Bloom');
assert.equal(openEvt.entry_point, 'homepage_featured');
assert.equal(openEvt.placement, 'featured');

analytics.trackGameReady('wheelie-bloom');
analytics.trackGameReady('wheelie-bloom'); // deduped
assert.equal(gaEvents.filter((e) => e[1] === 'game_ready').length, 1);

// First run start -> game_start + round_start + run_start
analytics.trackGameRunStart('wheelie-bloom', { mode: 'daily' });
assert.equal(gaEvents.filter((e) => e[1] === 'game_start').length, 1);
assert.equal(gaEvents.filter((e) => e[1] === 'daily_challenge_start').length, 1);
assert.equal(clarityCalls.filter((c) => c[0] === 'event' && c[1] === 'game_start').length, 1);
assert.equal(clarityCalls.filter((c) => c[0] === 'event' && c[1] === 'daily_challenge_start').length, 1);

analytics.trackGamePause('wheelie-bloom');
analytics.trackGameResume('wheelie-bloom');
analytics.trackGameRunEnd('wheelie-bloom', { score: 2500, won: 1 });
assert.equal(gaEvents.filter((e) => e[1] === 'game_over').length, 1);
assert.equal(gaEvents.filter((e) => e[1] === 'round_complete').length, 1);
assert.equal(gaEvents.filter((e) => e[1] === 'daily_challenge_complete').length, 1);

// Replay same game -> game_replay (NOT another game_start)
analytics.trackGameRunStart('wheelie-bloom', { mode: 'arcade' });
assert.equal(gaEvents.filter((e) => e[1] === 'game_start').length, 1, 'game_start must only fire once per game session');
assert.equal(gaEvents.filter((e) => e[1] === 'game_replay').length, 1, 'Replay must fire game_replay');
assert.equal(clarityCalls.filter((c) => c[0] === 'event' && c[1] === 'game_replay').length, 1);

// Navigate to second distinct game -> closes first session + fires second_game_start
analytics.trackGameOpen('clutch-master');
assert.equal(gaEvents.filter((e) => e[1] === 'game_session_end').length, 1);
analytics.trackGameRunStart('clutch-master');
assert.equal(gaEvents.filter((e) => e[1] === 'second_game_start').length, 1);
assert.equal(clarityCalls.filter((c) => c[0] === 'event' && c[1] === 'second_game_start').length, 1);

// Return to home + game error
analytics.trackGameError('clutch-master', 'Test failure', 'unit_test');
analytics.trackReturnToHome('clutch-master', 'header_back');
assert.equal(gaEvents.filter((e) => e[1] === 'game_error').length, 1);
assert.equal(clarityCalls.filter((c) => c[0] === 'event' && c[1] === 'game_error').length, 1);
assert.equal(gaEvents.filter((e) => e[1] === 'return_to_home').length, 1);
assert.equal(gaEvents.filter((e) => e[1] === 'game_session_end').length, 2);

// Verify Clarity tags were set
for (const tag of [
  'game_id',
  'game_name',
  'game_category',
  'game_mode',
  'has_started_game',
  'has_replayed',
  'has_played_multiple_games',
]) {
  assert.ok(
    clarityCalls.some((c) => c[0] === 'set' && c[1] === tag),
    `Missing Clarity tag: ${tag}`
  );
}
console.log('4. Full game lifecycle, replay, daily, second_game_start & Clarity tags: OK');
console.log('ALL ANALYTICS & CLARITY UNIT TESTS PASSED!');
