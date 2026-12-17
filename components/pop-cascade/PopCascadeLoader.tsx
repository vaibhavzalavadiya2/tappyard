'use client';

import dynamic from 'next/dynamic';

interface PopCascadeLoaderProps {
  fontClassName?: string;
}

const PopCascadeGame = dynamic(() => import('./PopCascadeGame'), {
  ssr: false,
  loading: () => (
    <div
      className="flex h-[calc(100dvh-3rem)] sm:h-[calc(100dvh-3.5rem)] w-full items-center justify-center bg-[#120a24] text-[#fff6ff]"
      aria-busy="true"
    >
      <div className="rounded-2xl border-[3px] border-[#ff5fc8] bg-[#24103f] px-6 py-4 text-sm font-bold shadow-[0_6px_0_#0d0620]">
        Loading Pop Cascade...
      </div>
    </div>
  ),
});

export default function PopCascadeLoader({ fontClassName }: PopCascadeLoaderProps) {
  return <PopCascadeGame fontClassName={fontClassName} />;
}
