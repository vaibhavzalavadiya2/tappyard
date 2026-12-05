'use client';

import dynamic from 'next/dynamic';
import type { PatangAvailableAssets } from '@/lib/games/patang/types';

interface PatangLoaderProps {
  fontClassName?: string;
  availableAssets?: PatangAvailableAssets;
}

const PatangClient = dynamic(() => import('./PatangClient'), {
  ssr: false,
  loading: () => (
    <div
      className="flex h-[calc(100dvh-3rem)] sm:h-[calc(100dvh-3.5rem)] w-full items-center justify-center bg-[#fff1d6] text-[#3b2a20]"
      aria-busy="true"
    >
      <div className="rounded-2xl border-2 border-[#3b2a20] bg-[#fffaf0] px-6 py-4 font-bold shadow-[0_5px_0_#3b2a20]">
        Loading Patang...
      </div>
    </div>
  ),
});

export default function PatangLoader({ fontClassName, availableAssets }: PatangLoaderProps) {
  return <PatangClient fontClassName={fontClassName} availableAssets={availableAssets} />;
}
