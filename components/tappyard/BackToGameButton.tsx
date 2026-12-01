'use client';

import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

export default function BackToGameButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 360);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Scroll back up to game"
      className="fixed bottom-5 right-4 sm:right-6 z-40 h-10 px-4 rounded-full bg-slate-900/95 hover:bg-pink-500 text-white border border-pink-400/50 hover:border-pink-300 shadow-2xl shadow-black/70 backdrop-blur-md text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 animate-fadeInUp"
    >
      <ArrowUp className="w-3.5 h-3.5" />
      <span>Back to Game</span>
    </button>
  );
}
