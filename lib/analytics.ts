export type GameAnalyticsEvent = 'run_start' | 'run_end';

const PRODUCTION_HOSTS = new Set(['tappyard.com', 'www.tappyard.com']);

/**
 * Limits GA4 and Microsoft Clarity telemetry to real production domains unless
 * explicitly overridden via NEXT_PUBLIC_GA_DEBUG=1 during diagnostics.
 */
export function isProductionAnalyticsHost(): boolean {
  if (typeof window === 'undefined') return false;
  if (process.env.NEXT_PUBLIC_GA_DEBUG === '1') return true;
  return PRODUCTION_HOSTS.has(window.location.hostname);
}

type GtagFn = (...args: unknown[]) => void;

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

/**
 * Safely dispatches custom GA4 gameplay lifecycle events on production hosts.
 */
export function trackGameEvent(
  eventName: GameAnalyticsEvent,
  params: Record<string, string | number>
): void {
  if (!isProductionAnalyticsHost()) return;
  const g = getOrCreateGtag();
  if (!g) return;
  try {
    g('event', eventName, params);
  } catch {
    // ignore analytics errors cleanly
  }
}

/**
 * Convenience helper ensuring every game emits a consistent `game` identifier.
 */
export function trackGameRunStart(
  game: string,
  extra: Record<string, string | number> = {}
): void {
  trackGameEvent('run_start', { game, ...extra });
}

export function trackGameRunEnd(
  game: string,
  extra: Record<string, string | number> = {}
): void {
  trackGameEvent('run_end', { game, ...extra });
}
