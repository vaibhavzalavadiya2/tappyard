'use client';

import { Heart, SearchX } from 'lucide-react';

interface EmptyStateProps {
  variant: 'search' | 'favorites';
  searchQuery?: string;
  onReset: () => void;
}

export default function EmptyState({
  variant,
  searchQuery = '',
  onReset,
}: EmptyStateProps) {
  const isFav = variant === 'favorites';

  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center rounded-2xl bg-[#101624] border border-[#263044]">
      <div className="w-12 h-12 rounded-full bg-[#141B2B] border border-[#263044] flex items-center justify-center mb-3 text-[#A1AEC2]">
        {isFav ? (
          <Heart className="w-6 h-6 text-[#EC4899]" />
        ) : (
          <SearchX className="w-6 h-6 text-[#A1AEC2]" />
        )}
      </div>
      <h3 className="typo-section-heading text-base font-bold text-[#F1F5F9] mb-1">
        {isFav ? 'No saved or recent games yet' : 'No matching games found'}
      </h3>
      <p className="typo-body text-xs sm:text-sm text-[#A1AEC2] max-w-sm mb-4">
        {isFav
          ? 'Tap the heart icon on any game card or start playing to build your personal quick-launch list.'
          : `We could not find any games matching "${searchQuery}". Try another keyword or browse the full catalog.`}
      </p>
      <button
        type="button"
        onClick={onReset}
        className="typo-button px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#A855F7] to-[#EC4899] hover:opacity-95 transition-opacity cursor-pointer shadow-md shadow-purple-500/20"
      >
        Browse All Games
      </button>
    </div>
  );
}
