'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useEffect, useRef, useMemo } from 'react';
import { GAMES_CATALOGUE, searchGames } from '@/data/games';
import { getGameUiMeta } from '@/data/gameMeta';
import { trackGameClick, trackSearchQuery } from '@/lib/analytics';
import GameThumbnail from './GameThumbnail';
import { Search, X, Flame, Play } from 'lucide-react';

const TRENDING_TAGS = [
  { label: 'Clutch Master', query: 'Clutch' },
  { label: 'Black Hole', query: 'Hole' },
  { label: 'Brick Breaker', query: 'Brick Breaker' },
  { label: 'Conveyor Sort', query: 'Conveyor' },
  { label: '2048', query: '2048' },
  { label: '3D Runner', query: '3D Runner' },
];

interface GameSearchProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  inputId: string;
  variant?: 'desktop' | 'mobile';
  enableSlashShortcut?: boolean;
}

export default function GameSearch({
  searchQuery,
  onSearchChange,
  inputId,
  variant = 'desktop',
  enableSlashShortcut = false,
}: GameSearchProps) {
  const router = useRouter();
  const [focused, setFocused] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!enableSlashShortcut) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFocused(false);
      } else if (e.key === '/' && !focused) {
        if (
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement
        ) {
          return;
        }
        e.preventDefault();
        inputRef.current?.focus();
        setFocused(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableSlashShortcut, focused]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return GAMES_CATALOGUE.slice(0, 8);
    return searchGames(searchQuery, 'All');
  }, [searchQuery]);

  const lastTrackedQueryRef = useRef('');
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2 || trimmed.toLowerCase() === lastTrackedQueryRef.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      lastTrackedQueryRef.current = trimmed.toLowerCase();
      trackSearchQuery(trimmed, searchResults.length, variant);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [searchQuery, searchResults.length, variant]);

  const isMobile = variant === 'mobile';

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative group/search">
        <div className="pointer-events-none absolute inset-y-0 left-0 pl-3.5 flex items-center text-[var(--ty-text-muted)] group-focus-within/search:text-[#A855F7] transition-colors">
          <Search className="w-4 h-4" />
        </div>
        <input
          id={inputId}
          name="q"
          ref={inputRef}
          type="text"
          placeholder="Search games, tags, genres..."
          aria-label="Search games, tags, and genres"
          value={searchQuery}
          onFocus={() => {
            setFocused(true);
            setActiveIdx(-1);
          }}
          onChange={(e) => {
            onSearchChange(e.target.value);
            setFocused(true);
            setActiveIdx(0);
          }}
          onKeyDown={(e) => {
            if (!focused) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveIdx((prev) =>
                searchResults.length === 0 ? -1 : (prev + 1) % searchResults.length
              );
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIdx((prev) =>
                searchResults.length === 0
                  ? -1
                  : (prev - 1 + searchResults.length) % searchResults.length
              );
            } else if (e.key === 'Enter' && searchResults.length > 0) {
              const target = searchResults[activeIdx >= 0 ? activeIdx : 0];
              if (target) {
                e.preventDefault();
                trackGameClick(target.id, 'search_dropdown', 'homepage_search');
                setFocused(false);
                router.push(target.route);
              }
            } else if (e.key === 'Escape') {
              setFocused(false);
              inputRef.current?.blur();
            }
          }}
          className={`w-full pl-10 pr-10 ${
            isMobile ? 'py-2 rounded-xl text-[13px]' : 'py-2 rounded-full text-sm'
          } bg-[#101624] hover:bg-[#141B2B] border border-[#263044] focus:border-[#A855F7]/70 text-[#F1F5F9] placeholder-[#A1AEC2]/70 outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7]/40 transition-colors`}
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              inputRef.current?.focus();
            }}
            className="absolute inset-y-0 right-0 pr-3 flex items-center justify-center min-w-[36px] text-[#A1AEC2] hover:text-white cursor-pointer"
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {focused && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-[#101624]/98 backdrop-blur-xl border border-[#263044] rounded-2xl shadow-2xl shadow-black/80 p-3 sm:p-4 z-50 flex flex-col gap-3 animate-fadeInUp">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-[11px] text-[#EC4899] font-semibold uppercase tracking-wider">
              <Flame className="w-3.5 h-3.5" />
              <span>Quick Searches</span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {TRENDING_TAGS.map((tag) => (
                <button
                  key={tag.label}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSearchChange(tag.query);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    searchQuery.toLowerCase() === tag.query.toLowerCase()
                      ? 'bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white'
                      : 'bg-[#141B2B] hover:bg-[#1e2940] text-[#F1F5F9] border border-[#263044]'
                  }`}
                >
                  {tag.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[1px] bg-[#263044]" />

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px] text-[#A1AEC2] font-medium px-1">
              <span>
                {searchQuery.trim()
                  ? `Matching Games (${searchResults.length})`
                  : 'Quick Launch Games'}
              </span>
              {searchQuery && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSearchChange('');
                  }}
                  className="text-[#EC4899] hover:text-pink-300 cursor-pointer text-[11px]"
                >
                  Clear
                </button>
              )}
            </div>

            {searchResults.length > 0 ? (
              <div
                className="flex flex-col gap-1 max-h-64 overflow-y-auto pr-1"
                role="listbox"
                aria-label="Search results"
              >
                {searchResults.map((game, idx) => {
                  const meta = getGameUiMeta(game.id);
                  const isHighlighted = idx === activeIdx;
                  return (
                    <Link
                      key={game.id}
                      href={game.route}
                      role="option"
                      aria-selected={isHighlighted}
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => {
                        trackGameClick(game.id, 'search_dropdown', 'homepage_search');
                        setFocused(false);
                      }}
                      className={`group flex items-center justify-between p-2 rounded-xl border transition-colors cursor-pointer ${
                        isHighlighted
                          ? 'bg-[#1a2338] border-[#A855F7]/60'
                          : 'bg-[#141B2B]/80 hover:bg-[#1a2338] border-[#263044]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-7 rounded-md overflow-hidden shrink-0 border border-[#263044] bg-[#0B0F19]">
                          <GameThumbnail
                            id={game.thumbnail}
                            title={game.title}
                            className="w-full h-full"
                          />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-semibold text-[#F1F5F9] group-hover:text-pink-300 transition-colors truncate">
                            {game.title}
                          </span>
                          <span className="text-[10px] text-[#A1AEC2] truncate">
                            {game.category}
                            {meta?.tagline ? ` • ${meta.tagline}` : ''}
                          </span>
                        </div>
                      </div>

                      <div className="w-7 h-7 rounded-full bg-gradient-to-r from-[#A855F7] to-[#EC4899] flex items-center justify-center shrink-0 ml-2 text-white">
                        <Play className="w-3 h-3 fill-current ml-0.5" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="py-4 text-center text-xs text-[#A1AEC2]">
                No games found matching &ldquo;{searchQuery}&rdquo;.
              </div>
            )}
          </div>

          {!isMobile && (
            <div className="flex items-center justify-between text-[10px] text-[#A1AEC2]/80 pt-1.5 border-t border-[#263044]">
              <span>
                Use <kbd className="px-1 py-0.5 rounded bg-[#141B2B] border border-[#263044]">↑↓</kbd> + <kbd className="px-1 py-0.5 rounded bg-[#141B2B] border border-[#263044]">Enter</kbd> to play
              </span>
              <span>
                <kbd className="px-1 py-0.5 rounded bg-[#141B2B] border border-[#263044]">/</kbd> to focus · <kbd className="px-1 py-0.5 rounded bg-[#141B2B] border border-[#263044]">Esc</kbd> to close
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
