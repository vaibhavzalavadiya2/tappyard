import { GAMES_CATALOGUE } from '@/data/games';

/**
 * Legacy GA4 event names kept alongside the full schema so historical reports
 * remain continuous after upgrading tracking.
 */
export type LegacyGameAnalyticsEvent = 'run_start' | 'run_end';

/**
 * Complete GA4 custom event catalog for TAPPYARD.
 */
export type TappyardAnalyticsEvent =
  | LegacyGameAnalyticsEvent
  | 'game_card_view'
  | 'game_click'
  | 'game_open'
  | 'game_ready'
  | 'game_start'
  | 'round_start'
  | 'round_complete'
  | 'game_over'
  | 'game_replay'
  | 'game_restart'
  | 'game_pause'
  | 'game_resume'
  | 'game_session_end'
  | 'second_game_start'
  | 'gameplay_milestone'
  | 'favorite_add'
  | 'favorite_remove'
  | 'search'
  | 'category_select'
  | 'daily_challenge_start'
  | 'daily_challenge_complete'
  | 'daily_reward_claim'
  | 'fullscreen_enter'
  | 'fullscreen_exit'
  | 'share_click'
  | 'return_to_home'
  | 'game_error';

export type ClarityCustomEvent =
  | 'game_open'
  | 'game_start'
  | 'game_over'
  | 'game_replay'
  | 'second_game_start'
  | 'daily_challenge_start'
  | 'game_error'
  | 'played_60_seconds'
  | 'played_300_seconds';

export type ClarityCustomTag =
  | 'game_id'
  | 'game_name'
  | 'game_category'
  | 'game_mode'
  | 'has_started_game'
  | 'has_replayed'
  | 'has_played_multiple_games';

export type AnalyticsParamValue = string | number | boolean | undefined;
export type AnalyticsParams = Record<string, AnalyticsParamValue>;

export const ACTIVE_PLAY_MILESTONES = [10, 30, 60, 120, 300, 600] as const;

const PRODUCTION_HOSTS = new Set(['tappyard.com', 'www.tappyard.com']);
const CONSENT_STORAGE_KEY = 'tappyard_analytics_consent';
const SESSION_GAMES_KEY = 'tappyard_session_games_started';
const SECOND_GAME_FIRED_KEY = 'tappyard_second_game_fired';
const ENTRY_META_KEY = 'tappyard_last_entry_meta';

type GtagFn = (...args: unknown[]) => void;
type ClarityFn = (...args: unknown[]) => void;

interface GameMetaLookup {
  game_id: string;
  game_name: string;
  game_category: string;
}

const GAME_LOOKUP = new Map<string, GameMetaLookup>(
  GAMES_CATALOGUE.map((g) => [
    g.id,
    {
      game_id: g.id,
      game_name: g.title,
      game_category: g.category,
    },
  ])
);

export function resolveGameMeta(
  gameId: string,
  fallbackName?: string,
  fallbackCategory?: string
): GameMetaLookup {
  const known = GAME_LOOKUP.get(gameId);
  if (known) return known;
  return {
    game_id: gameId,
    game_name: fallbackName || gameId,
    game_category: fallbackCategory || 'Unknown',
  };
}

/**
 * Checks whether the user has explicitly denied analytics consent.
 * Defaults to allowed unless denied via localStorage or window flag.
 */
export function hasAnalyticsConsent(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as { __TAPPYARD_CONSENT_DENIED__?: boolean };
  if (win.__TAPPYARD_CONSENT_DENIED__ === true) return false;
  try {
    if (window.localStorage.getItem(CONSENT_STORAGE_KEY) === 'denied') return false;
  } catch {
    // ignore storage access issues
  }
  return true;
}

/**
 * Limits GA4 and Microsoft Clarity telemetry to real production domains unless
 * explicitly overridden via NEXT_PUBLIC_GA_DEBUG=1 during diagnostics.
 */
export function isProductionAnalyticsHost(): boolean {
  if (typeof window === 'undefined') return false;
  if (!hasAnalyticsConsent()) return false;
  if (process.env.NEXT_PUBLIC_GA_DEBUG === '1') return true;
  return PRODUCTION_HOSTS.has(window.location.hostname);
}

function getOrCreateGtag(): GtagFn | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { gtag?: GtagFn; dataLayer?: unknown[] };
  if (typeof win.gtag === 'function') return win.gtag;
  win.dataLayer = win.dataLayer || [];
  win.gtag = function gtag() {
    // GA4 expects IArguments entries pushed onto window.dataLayer before gtag.js hydrates.
    // eslint-disable-next-line prefer-rest-params
    win.dataLayer!.push(arguments);
  };
  return win.gtag;
}

function getClarity(): ClarityFn | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { clarity?: ClarityFn };
  if (typeof win.clarity === 'function') return win.clarity;
  return null;
}

function cleanParams(params: AnalyticsParams): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'number' && !Number.isFinite(v)) continue;
    out[k] = v;
  }
  return out;
}

/**
 * Safely dispatches custom GA4 events on production hosts (respecting consent).
 */
export function trackAnalyticsEvent(
  eventName: TappyardAnalyticsEvent,
  params: AnalyticsParams = {}
): void {
  if (!isProductionAnalyticsHost()) return;
  const g = getOrCreateGtag();
  if (!g) return;
  try {
    g('event', eventName, cleanParams(params));
  } catch {
    // ignore analytics errors cleanly
  }
}

/**
 * Safely sets a Microsoft Clarity custom tag on production hosts.
 */
export function setClarityTag(key: ClarityCustomTag, value: string): void {
  if (!isProductionAnalyticsHost()) return;
  const clarity = getClarity();
  if (!clarity) return;
  try {
    clarity('set', key, value);
  } catch {
    // ignore Clarity errors cleanly
  }
}

/**
 * Safely emits a Microsoft Clarity custom event on production hosts.
 */
export function sendClarityEvent(eventName: ClarityCustomEvent): void {
  if (!isProductionAnalyticsHost()) return;
  const clarity = getClarity();
  if (!clarity) return;
  try {
    clarity('event', eventName);
  } catch {
    // ignore Clarity errors cleanly
  }
}

// ---------------------------------------------------------------------------
// Entry Point / Placement Attribution (persisted across SPA navigation)
// ---------------------------------------------------------------------------

interface EntryMeta {
  entry_point: string;
  placement: string;
  game_id?: string;
}

export function setLastEntryMeta(entryPoint: string, placement: string, gameId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      ENTRY_META_KEY,
      JSON.stringify({ entry_point: entryPoint, placement, game_id: gameId })
    );
  } catch {
    // ignore
  }
}

function consumeEntryMeta(gameId: string): EntryMeta {
  if (typeof window === 'undefined') {
    return { entry_point: 'direct', placement: 'direct' };
  }
  try {
    const raw = window.sessionStorage.getItem(ENTRY_META_KEY);
    if (!raw) return { entry_point: 'direct', placement: 'direct' };
    const parsed = JSON.parse(raw) as Partial<EntryMeta>;
    if (parsed.game_id && parsed.game_id !== gameId) {
      return { entry_point: 'direct', placement: 'direct' };
    }
    window.sessionStorage.removeItem(ENTRY_META_KEY);
    return {
      entry_point: parsed.entry_point || 'direct',
      placement: parsed.placement || 'direct',
    };
  } catch {
    return { entry_point: 'direct', placement: 'direct' };
  }
}

// ---------------------------------------------------------------------------
// Session-scoped Active Gameplay & Milestone Tracker
// ---------------------------------------------------------------------------

interface ActiveGameSession {
  meta: GameMetaLookup;
  entryPoint: string;
  placement: string;
  openedAtMs: number;
  gameReadyFired: boolean;
  gameStartFired: boolean;
  roundActive: boolean;
  isDailyMode: boolean;
  mode: string;
  paused: boolean;
  tabHidden: boolean;
  replayCount: number;
  hasReplayed: boolean;
  activePlayMs: number;
  lastTickMs: number;
  milestonesFired: Set<number>;
  sessionEnded: boolean;
  errorCount: number;
}

let activeSession: ActiveGameSession | null = null;
let milestoneTimer: number | null = null;
let listenersBound = false;

function readSessionGamesStarted(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(SESSION_GAMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

function recordSessionGameStarted(gameId: string): { isSecondGame: boolean; count: number } {
  if (typeof window === 'undefined') return { isSecondGame: false, count: 1 };
  try {
    const existing = readSessionGamesStarted();
    const alreadyInList = existing.includes(gameId);
    const next = alreadyInList ? existing : [...existing, gameId];
    if (!alreadyInList) {
      window.sessionStorage.setItem(SESSION_GAMES_KEY, JSON.stringify(next));
    }
    const alreadyFired = window.sessionStorage.getItem(SECOND_GAME_FIRED_KEY) === '1';
    if (!alreadyFired && next.length >= 2) {
      window.sessionStorage.setItem(SECOND_GAME_FIRED_KEY, '1');
      return { isSecondGame: true, count: next.length };
    }
    return { isSecondGame: false, count: next.length };
  } catch {
    return { isSecondGame: false, count: 1 };
  }
}

function accumulateActiveTime(nowMs = Date.now()): void {
  if (!activeSession || activeSession.sessionEnded) return;
  const elapsed = Math.max(0, nowMs - activeSession.lastTickMs);
  activeSession.lastTickMs = nowMs;

  if (!activeSession.roundActive || activeSession.paused || activeSession.tabHidden) {
    return;
  }

  // Clamp individual tick deltas so sleeping laptops cannot fabricate hours of playtime.
  const clamped = Math.min(elapsed, 2500);
  activeSession.activePlayMs += clamped;
  const activeSec = Math.floor(activeSession.activePlayMs / 1000);

  for (const milestone of ACTIVE_PLAY_MILESTONES) {
    if (activeSec >= milestone && !activeSession.milestonesFired.has(milestone)) {
      activeSession.milestonesFired.add(milestone);
      trackAnalyticsEvent('gameplay_milestone', {
        ...activeSession.meta,
        game_mode: activeSession.mode,
        milestone_seconds: milestone,
        active_play_seconds: activeSec,
      });
      if (milestone === 60) sendClarityEvent('played_60_seconds');
      if (milestone === 300) sendClarityEvent('played_300_seconds');
    }
  }
}

function startMilestoneTimer(): void {
  if (typeof window === 'undefined' || milestoneTimer !== null) return;
  milestoneTimer = window.setInterval(() => {
    accumulateActiveTime(Date.now());
  }, 1000);
}

function stopMilestoneTimer(): void {
  if (milestoneTimer !== null) {
    window.clearInterval(milestoneTimer);
    milestoneTimer = null;
  }
}

function handleVisibilityChange(): void {
  if (!activeSession || activeSession.sessionEnded) return;
  accumulateActiveTime(Date.now());
  activeSession.tabHidden = document.hidden;
  activeSession.lastTickMs = Date.now();
}

function handleGlobalError(event: ErrorEvent): void {
  if (!activeSession || activeSession.sessionEnded) return;
  if (activeSession.errorCount >= 5) return;
  activeSession.errorCount++;
  const msg = String(event.message || 'Unknown error').slice(0, 120);
  trackGameError(activeSession.meta.game_id, msg, 'window_error');
}

function handleUnhandledRejection(event: PromiseRejectionEvent): void {
  if (!activeSession || activeSession.sessionEnded) return;
  if (activeSession.errorCount >= 5) return;
  activeSession.errorCount++;
  const reason =
    event.reason instanceof Error
      ? event.reason.message
      : String(event.reason || 'Unhandled rejection');
  trackGameError(activeSession.meta.game_id, reason.slice(0, 120), 'unhandled_rejection');
}

function bindGlobalListeners(): void {
  if (typeof window === 'undefined' || listenersBound) return;
  listenersBound = true;
  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('error', handleGlobalError);
  window.addEventListener('unhandledrejection', handleUnhandledRejection);
}

function ensureSession(gameId: string, name?: string, category?: string): ActiveGameSession {
  if (activeSession && activeSession.meta.game_id === gameId && !activeSession.sessionEnded) {
    return activeSession;
  }
  const meta = resolveGameMeta(gameId, name, category);
  const { entry_point, placement } = consumeEntryMeta(gameId);
  const now = Date.now();
  activeSession = {
    meta,
    entryPoint: entry_point,
    placement,
    openedAtMs: now,
    gameReadyFired: false,
    gameStartFired: false,
    roundActive: false,
    isDailyMode: false,
    mode: 'standard',
    paused: false,
    tabHidden: typeof document !== 'undefined' ? document.hidden : false,
    replayCount: 0,
    hasReplayed: false,
    activePlayMs: 0,
    lastTickMs: now,
    milestonesFired: new Set<number>(),
    sessionEnded: false,
    errorCount: 0,
  };
  return activeSession;
}

function isDailyModeValue(mode?: string): boolean {
  if (!mode) return false;
  return mode.toLowerCase().includes('daily');
}

// ---------------------------------------------------------------------------
// Public Game Lifecycle API (used by GameHeader + all games)
// ---------------------------------------------------------------------------

export function trackGameOpen(
  gameId: string,
  options?: { gameName?: string; gameCategory?: string; gameMode?: string }
): void {
  if (typeof window === 'undefined') return;
  bindGlobalListeners();

  // Gracefully finalize a previous game session on client-side game-to-game navigation.
  if (activeSession && activeSession.meta.game_id !== gameId && !activeSession.sessionEnded) {
    trackGameSessionEnd(activeSession.meta.game_id, 'navigation');
  }

  // Deduplicate repeated opens for the same mounted game session.
  if (activeSession && activeSession.meta.game_id === gameId && !activeSession.sessionEnded) {
    return;
  }

  const session = ensureSession(gameId, options?.gameName, options?.gameCategory);
  if (options?.gameMode) session.mode = options.gameMode;

  const priorGames = readSessionGamesStarted();
  setClarityTag('game_id', session.meta.game_id);
  setClarityTag('game_name', session.meta.game_name);
  setClarityTag('game_category', session.meta.game_category);
  setClarityTag('game_mode', session.mode);
  setClarityTag('has_started_game', 'false');
  setClarityTag('has_replayed', 'false');
  setClarityTag('has_played_multiple_games', priorGames.length >= 2 ? 'true' : 'false');

  trackAnalyticsEvent('game_open', {
    ...session.meta,
    game_mode: session.mode,
    entry_point: session.entryPoint,
    placement: session.placement,
  });
  sendClarityEvent('game_open');
}

export function trackGameReady(gameId: string): void {
  if (!activeSession || activeSession.meta.game_id !== gameId || activeSession.gameReadyFired) {
    return;
  }
  activeSession.gameReadyFired = true;
  const loadTimeMs = Math.max(0, Date.now() - activeSession.openedAtMs);
  trackAnalyticsEvent('game_ready', {
    ...activeSession.meta,
    load_time_ms: loadTimeMs,
    entry_point: activeSession.entryPoint,
  });
}

export function trackGamePause(gameId: string): void {
  if (!activeSession || activeSession.meta.game_id !== gameId || activeSession.paused) return;
  accumulateActiveTime(Date.now());
  activeSession.paused = true;
  trackAnalyticsEvent('game_pause', {
    ...activeSession.meta,
    game_mode: activeSession.mode,
    active_play_seconds: Math.floor(activeSession.activePlayMs / 1000),
  });
}

export function trackGameResume(gameId: string): void {
  if (!activeSession || activeSession.meta.game_id !== gameId || !activeSession.paused) return;
  activeSession.paused = false;
  activeSession.lastTickMs = Date.now();
  trackAnalyticsEvent('game_resume', {
    ...activeSession.meta,
    game_mode: activeSession.mode,
    active_play_seconds: Math.floor(activeSession.activePlayMs / 1000),
  });
}

export function trackGameRestart(gameId: string, extra: AnalyticsParams = {}): void {
  const session = ensureSession(gameId);
  accumulateActiveTime(Date.now());
  session.paused = false;
  session.lastTickMs = Date.now();
  trackAnalyticsEvent('game_restart', {
    ...session.meta,
    game_mode: String(extra.mode ?? extra.game_mode ?? session.mode),
    active_play_seconds: Math.floor(session.activePlayMs / 1000),
    replay_count: session.replayCount,
    ...extra,
  });
}

export function trackGameError(
  gameId: string,
  errorMessage: string,
  source = 'runtime'
): void {
  const meta = resolveGameMeta(gameId);
  trackAnalyticsEvent('game_error', {
    ...meta,
    error_message: errorMessage.slice(0, 120),
    error_source: source,
  });
  sendClarityEvent('game_error');
}

export function trackGameSessionEnd(gameId: string, exitReason = 'leave'): void {
  if (!activeSession || activeSession.meta.game_id !== gameId || activeSession.sessionEnded) {
    return;
  }
  accumulateActiveTime(Date.now());
  activeSession.sessionEnded = true;
  activeSession.roundActive = false;
  stopMilestoneTimer();

  trackAnalyticsEvent('game_session_end', {
    ...activeSession.meta,
    game_mode: activeSession.mode,
    active_play_seconds: Math.floor(activeSession.activePlayMs / 1000),
    replay_count: activeSession.replayCount,
    exit_reason: exitReason,
  });
}

// ---------------------------------------------------------------------------
// Backwards-Compatible Legacy + Unified Lifecycle Helpers
// ---------------------------------------------------------------------------

/**
 * Safely dispatches custom GA4 gameplay lifecycle events on production hosts.
 * Existing callers passing `run_start` / `run_end` are automatically routed
 * through the unified session, milestone, and Clarity tracker.
 */
export function trackGameEvent(
  eventName: TappyardAnalyticsEvent,
  params: Record<string, string | number>
): void {
  if (eventName === 'run_start') {
    const game = String(params.game || params.game_id || 'unknown');
    trackGameRunStart(game, params);
    return;
  }
  if (eventName === 'run_end') {
    const game = String(params.game || params.game_id || 'unknown');
    trackGameRunEnd(game, params);
    return;
  }
  trackAnalyticsEvent(eventName, params);
}

/**
 * Tracks the start of a gameplay run.
 * - First meaningful action emits `game_start` (GA4 + Clarity) once per game session.
 * - Subsequent starts emit `game_replay` (GA4 + Clarity) and increment `replay_count`.
 * - Every start emits `round_start` + legacy `run_start`.
 * - If mode contains 'daily', emits `daily_challenge_start` (GA4 + Clarity).
 * - If this is the 2nd distinct game started in the browser session, emits `second_game_start`.
 */
export function trackGameRunStart(
  game: string,
  extra: Record<string, string | number> = {}
): void {
  const session = ensureSession(game);
  const mode = String(extra.mode ?? extra.game_mode ?? session.mode ?? 'standard');
  const isDaily = isDailyModeValue(mode);
  session.mode = mode;
  session.isDailyMode = isDaily;
  session.paused = false;
  session.tabHidden = typeof document !== 'undefined' ? document.hidden : false;
  session.lastTickMs = Date.now();
  session.roundActive = true;

  setClarityTag('game_mode', mode);
  startMilestoneTimer();

  const common: AnalyticsParams = {
    ...session.meta,
    ...extra,
    game,
    game_mode: mode,
    entry_point: session.entryPoint,
    placement: session.placement,
  };

  // Preserve legacy event for continuity
  trackAnalyticsEvent('run_start', common);

  if (!session.gameStartFired) {
    session.gameStartFired = true;
    setClarityTag('has_started_game', 'true');
    trackAnalyticsEvent('game_start', common);
    sendClarityEvent('game_start');

    const { isSecondGame } = recordSessionGameStarted(session.meta.game_id);
    if (isSecondGame) {
      setClarityTag('has_played_multiple_games', 'true');
      trackAnalyticsEvent('second_game_start', {
        ...session.meta,
        game_mode: mode,
      });
      sendClarityEvent('second_game_start');
    }
  } else {
    session.replayCount++;
    session.hasReplayed = true;
    setClarityTag('has_replayed', 'true');
    trackAnalyticsEvent('game_replay', {
      ...common,
      replay_count: session.replayCount,
    });
    sendClarityEvent('game_replay');
  }

  trackAnalyticsEvent('round_start', {
    ...common,
    replay_count: session.replayCount,
  });

  if (isDaily) {
    trackAnalyticsEvent('daily_challenge_start', common);
    sendClarityEvent('daily_challenge_start');
  }
}

/**
 * Tracks the end of a gameplay run (`game_over`, `round_complete`, optional
 * `daily_challenge_complete`, and legacy `run_end`).
 */
export function trackGameRunEnd(
  game: string,
  extra: Record<string, string | number> = {}
): void {
  const session = ensureSession(game);
  accumulateActiveTime(Date.now());
  session.roundActive = false;
  session.paused = false;

  const activeSec = Math.floor(activeSession ? activeSession.activePlayMs / 1000 : 0);
  const mode = String(extra.mode ?? extra.game_mode ?? session.mode ?? 'standard');
  const result = String(
    extra.result ?? (extra.won === 1 ? 'win' : extra.won === 0 ? 'lose' : 'complete')
  );

  const common: AnalyticsParams = {
    ...session.meta,
    ...extra,
    game,
    game_mode: mode,
    result,
    active_play_seconds: activeSec,
    replay_count: session.replayCount,
  };

  trackAnalyticsEvent('run_end', common);
  trackAnalyticsEvent('round_complete', common);
  trackAnalyticsEvent('game_over', common);
  sendClarityEvent('game_over');

  if (session.isDailyMode || isDailyModeValue(mode)) {
    trackAnalyticsEvent('daily_challenge_complete', common);
  }
}

// ---------------------------------------------------------------------------
// Platform / Discovery UI Event Helpers
// ---------------------------------------------------------------------------

const viewedCards = new Set<string>();

export function trackGameCardView(gameId: string, placement: string): void {
  const key = `${placement}:${gameId}`;
  if (viewedCards.has(key)) return;
  viewedCards.add(key);
  const meta = resolveGameMeta(gameId);
  trackAnalyticsEvent('game_card_view', {
    ...meta,
    placement,
  });
}

export function trackGameClick(
  gameId: string,
  placement: string,
  entryPoint = placement
): void {
  setLastEntryMeta(entryPoint, placement, gameId);
  const meta = resolveGameMeta(gameId);
  trackAnalyticsEvent('game_click', {
    ...meta,
    placement,
    entry_point: entryPoint,
  });
}

export function trackFavoriteToggle(gameId: string, added: boolean, placement = 'card'): void {
  const meta = resolveGameMeta(gameId);
  trackAnalyticsEvent(added ? 'favorite_add' : 'favorite_remove', {
    ...meta,
    placement,
  });
}

export function trackSearchQuery(query: string, resultCount: number, placement = 'header'): void {
  const cleaned = query.trim();
  if (!cleaned) return;
  trackAnalyticsEvent('search', {
    search_term: cleaned.slice(0, 64),
    result_count: resultCount,
    placement,
  });
}

export function trackCategorySelect(category: string, placement = 'pills'): void {
  trackAnalyticsEvent('category_select', {
    game_category: category,
    placement,
  });
}

export function trackDailyRewardClaim(amount: number): void {
  trackAnalyticsEvent('daily_reward_claim', {
    reward_amount: amount,
    placement: 'account_modal',
  });
}

export function trackFullscreenToggle(entered: boolean, gameId?: string): void {
  const meta = gameId ? resolveGameMeta(gameId) : {};
  trackAnalyticsEvent(entered ? 'fullscreen_enter' : 'fullscreen_exit', meta);
}

export function trackShareClick(gameId: string, score?: number, placement = 'result'): void {
  const meta = resolveGameMeta(gameId);
  trackAnalyticsEvent('share_click', {
    ...meta,
    score,
    placement,
  });
}

export function trackReturnToHome(gameId?: string, placement = 'game_header'): void {
  const meta = gameId ? resolveGameMeta(gameId) : {};
  if (gameId) {
    trackGameSessionEnd(gameId, 'return_to_home');
  }
  trackAnalyticsEvent('return_to_home', {
    ...meta,
    placement,
  });
}
