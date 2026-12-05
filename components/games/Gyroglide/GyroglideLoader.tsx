'use client';

import dynamic from 'next/dynamic';

interface GyroglideLoaderProps {
  fontClassName?: string;
}

const GyroglideClient = dynamic(() => import('./GyroglideClient'), {
  ssr: false,
  loading: () => (
    <div
      className="flex h-[calc(100dvh-3rem)] sm:h-[calc(100dvh-3.5rem)] w-full items-center justify-center bg-[#EAF3FF] text-[#101525]"
      aria-busy="true"
    >
      <div className="rounded-2xl border-[3px] border-[#101525] bg-[#FFD13F] px-6 py-4 shadow-[0_5px_0_#101525] font-black tracking-wide">
        Loading GYROGLIDE...
      </div>
    </div>
  ),
});

export default function GyroglideLoader({ fontClassName }: GyroglideLoaderProps) {
  return <GyroglideClient fontClassName={fontClassName} />;
}
