'use client';

import dynamic from 'next/dynamic';

interface TensionLoaderProps {
  fontClassName?: string;
}

const TensionClient = dynamic(() => import('./TensionClient'), {
  ssr: false,
  loading: () => (
    <div
      className="flex h-[calc(100dvh-3rem)] sm:h-[calc(100dvh-3.5rem)] w-full items-center justify-center bg-[#14182b] text-[#f8fafc]"
      aria-busy="true"
    >
      <div className="rounded-2xl border border-[#a78bfa]/30 bg-[#20263d] px-6 py-4 font-bold shadow-lg">
        Loading TENSION...
      </div>
    </div>
  ),
});

export default function TensionLoader({ fontClassName }: TensionLoaderProps) {
  return <TensionClient fontClassName={fontClassName} />;
}
