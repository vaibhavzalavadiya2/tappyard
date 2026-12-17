'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { isProductionAnalyticsHost } from '@/lib/analytics';

/**
 * Emits GA4 `page_view` events on Next.js App Router client-side navigations.
 * Initial landing page_view is already sent by GoogleAnalytics init script.
 */
export default function GoogleAnalyticsRouteTracker({ gaId }: { gaId: string }) {
  const pathname = usePathname();
  const prevPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (!gaId || !isProductionAnalyticsHost()) return;
    if (prevPathRef.current === null) {
      prevPathRef.current = pathname;
      return;
    }
    if (prevPathRef.current === pathname) return;
    prevPathRef.current = pathname;

    const rafId = window.requestAnimationFrame(() => {
      const g = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
      if (typeof g !== 'function') return;
      try {
        g('event', 'page_view', {
          page_path: pathname,
          page_location: window.location.href,
          page_title: document.title,
          send_to: gaId,
        });
      } catch {
        // ignore analytics failures
      }
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [gaId, pathname]);

  return null;
}
