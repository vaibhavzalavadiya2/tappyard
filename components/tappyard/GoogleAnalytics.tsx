import Script from 'next/script';
import GoogleAnalyticsRouteTracker from './GoogleAnalyticsRouteTracker';

interface GoogleAnalyticsProps {
  gaId: string;
}

/**
 * Google Analytics component using next/script with strategy="afterInteractive"
 * so fast landings and SPA navigations capture cleanly without blocking LCP.
 * Host-restricted to tappyard.com so local dev/QA traffic never pollutes live metrics.
 */
export default function GoogleAnalytics({ gaId }: GoogleAnalyticsProps) {
  if (!gaId) return null;

  const allowDebug = process.env.NEXT_PUBLIC_GA_DEBUG === '1';

  return (
    <>
      <Script
        id="google-analytics-tag"
        strategy="afterInteractive"
        src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
      />
      <Script
        id="google-analytics-init"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            (function() {
              var host = window.location.hostname;
              var isProd = ${allowDebug ? 'true' : "host === 'tappyard.com' || host === 'www.tappyard.com'"};
              if (!isProd) return;
              window.dataLayer = window.dataLayer || [];
              window.gtag = function gtag(){window.dataLayer.push(arguments);};
              window.gtag('js', new Date());
              window.gtag('config', '${gaId}', {
                page_path: window.location.pathname,
              });
            })();
          `,
        }}
      />
      <GoogleAnalyticsRouteTracker gaId={gaId} />
    </>
  );
}
