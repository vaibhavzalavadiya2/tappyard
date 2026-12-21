'use client';

import dynamic from 'next/dynamic';
import type { PatangAvailableAssets } from '@/lib/games/patang/types';

interface PatangLoaderProps {
  fontClassName?: string;
  availableAssets?: PatangAvailableAssets;
}

const PatangClient = dynamic(() => import('./PatangSky'), {
  ssr: false,
  loading: () => (
    <div
      className="flex h-[calc(100dvh-3rem)] sm:h-[calc(100dvh-3.5rem)] w-full items-center justify-center bg-[#07354c] text-[#ffefcc]"
      aria-busy="true"
    >
      <div className="text-lg font-bold tracking-widest">
        Loading Patang...
      </div>
    </div>
  ),
});

export default function PatangLoader({ fontClassName, availableAssets }: PatangLoaderProps) {
  return <PatangClient fontClassName={fontClassName} availableAssets={availableAssets} />;
}
