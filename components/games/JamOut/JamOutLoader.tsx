'use client';

import dynamic from 'next/dynamic';

interface JamOutLoaderProps {
  fontClassName?: string;
}

const JamOutClient = dynamic(() => import('./JamOutClient'), {
  ssr: false,
  loading: () => (
    <div
      className="flex h-[calc(100dvh-3rem)] sm:h-[calc(100dvh-3.5rem)] w-full items-center justify-center bg-[#dfe7ff] text-[#111111]"
      aria-busy="true"
    >
      <div className="rounded-2xl border-[3px] border-[#111111] bg-white px-6 py-4 shadow-[5px_5px_0_#111111] font-bold">
        Loading Jam Out...
      </div>
    </div>
  ),
});

export default function JamOutLoader({ fontClassName }: JamOutLoaderProps) {
  return <JamOutClient fontClassName={fontClassName} />;
}
