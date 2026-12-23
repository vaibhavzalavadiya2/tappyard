import Script from 'next/script';

interface MicrosoftClarityProps {
  /**
   * Microsoft Clarity Project ID.
   * Defaults to NEXT_PUBLIC_CLARITY_PROJECT_ID environment variable or 'zfpf7cf0vv'.
   */
  projectId?: string;
}

/**
 * Microsoft Clarity Analytics Component for Next.js App Router
 *
 * Uses next/script with strategy="afterInteractive" on production hosts only
 * to capture early session heatmaps and usability signals cleanly without
 * polluting data from localhost development or automated QA runs.
 */
export default function MicrosoftClarity({
  projectId = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID || 'zfpf7cf0vv',
}: MicrosoftClarityProps) {
  if (!projectId) return null;

  const allowDebug = process.env.NEXT_PUBLIC_GA_DEBUG === '1';

  return (
    <Script
      id="microsoft-clarity"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{
        __html: `
          (function(c,l,a,r,i,t,y){
              var host = window.location.hostname;
              var isProd = ${allowDebug ? 'true' : "host === 'tappyard.com' || host === 'www.tappyard.com'"};
              if (!isProd) return;
              if (window.__TAPPYARD_CONSENT_DENIED__ === true) return;
              try { if (window.localStorage.getItem('tappyard_analytics_consent') === 'denied') return; } catch(e) {}
              c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
              t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
              y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
          })(window, document, "clarity", "script", "${projectId}");
        `,
      }}
    />
  );
}
