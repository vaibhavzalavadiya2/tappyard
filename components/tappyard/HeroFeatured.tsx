'use client';

import Link from 'next/link';
import {
  useEffect,
  useState,
  useCallback,
  useRef,
  useMemo,
  type PointerEvent as ReactPointerEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { GAMES_CATALOGUE, type GameItem } from '@/data/games';
import { getGameUiMeta } from '@/data/gameMeta';
import { getGameBestScore, type GameStatId } from '@/lib/highScores';
import { PROFILE_SYNCED_EVENT } from '@/lib/syncEvents';
import GameThumbnail from './GameThumbnail';
import {
  Play,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Flame,
  CalendarCheck2,
  Gamepad2,
  Trophy,
} from 'lucide-react';

const HERO_ORDER = [
  'clutch-master',
  'slip-shatter',
  'jelly-bounce',
  'void-feast',
  'tension',
  'belt-sort',
  'project-mender',
  'patang',
  'jam-out',
  'gyroglide',
  'neon-ricochet',
  'bendroom',
  'color-zen',
  '2048-puzzle',
  'quick-tap',
  'cupcake-2048',
  'pop-cascade',
];

export default function HeroFeatured() {
  const featuredGames = useMemo(
    () =>
      HERO_ORDER.map((id) => GAMES_CATALOGUE.find((g) => g.id === id)).filter(
        (g): g is GameItem => Boolean(g)
      ),
    []
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [bestScore, setBestScore] = useState(0);

  const dragStartX = useRef<number | null>(null);
  const dragStartY = useRef<number | null>(null);
  const isHorizontalDrag = useRef<boolean | null>(null);
  const hasDragged = useRef(false);
  const latestOffset = useRef(0);

  const currentGame: GameItem = featuredGames[currentIndex] || featuredGames[0];
  const companionOne =
    featuredGames[(currentIndex + 1) % featuredGames.length] || featuredGames[0];
  const companionTwo =
    featuredGames[(currentIndex + 2) % featuredGames.length] || featuredGames[1];

  const currentMeta = getGameUiMeta(currentGame.id);

  useEffect(() => {
    const syncSlideStats = () => {
      setBestScore(getGameBestScore(currentGame.id as GameStatId));
    };

    syncSlideStats();
    window.addEventListener(PROFILE_SYNCED_EVENT, syncSlideStats);
    return () => {
      window.removeEventListener(PROFILE_SYNCED_EVENT, syncSlideStats);
    };
  }, [currentGame.id]);

  const nextSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % featuredGames.length);
  }, [featuredGames.length]);

  const prevSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev - 1 + featuredGames.length) % featuredGames.length);
  }, [featuredGames.length]);

  // Smooth auto-rotation every 10 seconds when idle
  useEffect(() => {
    if (isPaused || isDragging) return;
    const timer = setInterval(() => {
      nextSlide();
    }, 10000);
    return () => clearInterval(timer);
  }, [isPaused, isDragging, nextSlide]);

  // Pointer drag/swipe support
  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;

    dragStartX.current = e.clientX;
    dragStartY.current = e.clientY;
    isHorizontalDrag.current = null;
    hasDragged.current = false;
    latestOffset.current = 0;
    setIsDragging(true);
  };

  useEffect(() => {
    if (!isDragging) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (dragStartX.current === null || dragStartY.current === null) return;
      const dx = e.clientX - dragStartX.current;
      const dy = e.clientY - dragStartY.current;

      if (isHorizontalDrag.current === null) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        isHorizontalDrag.current = Math.abs(dx) >= Math.abs(dy);
      }
      if (!isHorizontalDrag.current) return;
      if (Math.abs(dx) > 8) hasDragged.current = true;

      latestOffset.current = dx;
      setDragOffset(Math.max(-96, Math.min(96, dx * 0.55)));
    };

    const finishDrag = () => {
      const dx = latestOffset.current;
      if (isHorizontalDrag.current && Math.abs(dx) > 45) {
        if (dx < 0) nextSlide();
        else prevSlide();
      }
      dragStartX.current = null;
      dragStartY.current = null;
      isHorizontalDrag.current = null;
      latestOffset.current = 0;
      setDragOffset(0);
      setIsDragging(false);

      if (hasDragged.current) {
        setTimeout(() => {
          hasDragged.current = false;
        }, 0);
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
    };
  }, [isDragging, nextSlide, prevSlide]);

  const handleClickCapture = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (hasDragged.current) {
      e.preventDefault();
      e.stopPropagation();
      hasDragged.current = false;
    }
  };

  const getTheme = (id: string) => {
    switch (id) {
      case 'clutch-master':
        return {
          bg: 'from-[#0b0f14] via-[#151c24] to-[#1f2935]',
          border: 'border-amber-400/60',
          glow1: 'bg-amber-500/20',
          glow2: 'bg-sky-500/20',
          btn: 'bg-gradient-to-r from-amber-500 via-amber-400 to-sky-500 shadow-amber-500/35 hover:shadow-amber-400/55',
          badge: 'bg-amber-400/15 text-amber-200 border-amber-400/45',
        };
      case 'slip-shatter':
        return {
          bg: 'from-[#070b14] via-[#0d192e] to-[#08101e]',
          border: 'border-cyan-400/60',
          glow1: 'bg-emerald-500/20',
          glow2: 'bg-cyan-500/20',
          btn: 'bg-gradient-to-r from-emerald-600 via-cyan-600 to-blue-600 shadow-cyan-500/35 hover:shadow-cyan-400/55',
          badge: 'bg-cyan-500/15 text-cyan-200 border-cyan-400/45',
        };
      case 'project-mender':
        return {
          bg: 'from-[#10262b] via-[#1c3d3f] to-[#2e3b2f]',
          border: 'border-amber-300/60',
          glow1: 'bg-amber-300/20',
          glow2: 'bg-emerald-400/20',
          btn: 'bg-gradient-to-r from-[#efbb66] via-[#ffe4a4] to-[#67e8b5] shadow-amber-400/35 hover:shadow-amber-300/55',
          badge: 'bg-amber-300/20 text-amber-100 border-amber-300/45',
        };
      case 'gyroglide':
        return {
          bg: 'from-[#101A39] via-[#1D2C6B] to-[#0E132E]',
          border: 'border-cyan-400/55',
          glow1: 'bg-cyan-400/20',
          glow2: 'bg-amber-400/20',
          btn: 'bg-gradient-to-r from-[#32C7F4] via-[#348BFF] to-[#FFD13F] shadow-cyan-500/35 hover:shadow-cyan-400/55',
          badge: 'bg-yellow-400/20 text-yellow-200 border-yellow-300/45',
        };
      case 'patang':
        return {
          bg: 'from-[#3b2a20] via-[#7c351e] to-[#261a14]',
          border: 'border-orange-400/60',
          glow1: 'bg-amber-400/20',
          glow2: 'bg-sky-400/20',
          btn: 'bg-gradient-to-r from-[#e4572e] via-[#f2a900] to-[#3a9d5d] shadow-orange-500/35 hover:shadow-amber-400/55',
          badge: 'bg-amber-400/20 text-amber-200 border-amber-300/45',
        };
      case 'jam-out':
        return {
          bg: 'from-[#1f2937] via-[#312e81] to-[#111827]',
          border: 'border-amber-400/55',
          glow1: 'bg-amber-400/20',
          glow2: 'bg-teal-400/20',
          btn: 'bg-gradient-to-r from-amber-400 via-yellow-400 to-teal-400 shadow-amber-400/35 hover:shadow-amber-300/55',
          badge: 'bg-amber-400/20 text-amber-200 border-amber-300/45',
        };
      case 'bendroom':
        return {
          bg: 'from-[#070B24] via-[#101C4D] to-[#1D0F47]',
          border: 'border-cyan-400/45',
          glow1: 'bg-cyan-400/20',
          glow2: 'bg-fuchsia-500/20',
          btn: 'bg-gradient-to-r from-cyan-400 via-blue-500 to-fuchsia-500 shadow-cyan-500/35 hover:shadow-cyan-400/55',
          badge: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40',
        };
      case 'void-feast':
        return {
          bg: 'from-[#070f2e] via-[#13194d] to-[#1a0b38]',
          border: 'border-indigo-500/40',
          glow1: 'bg-cyan-500/20',
          glow2: 'bg-fuchsia-600/20',
          btn: 'bg-gradient-to-r from-cyan-400 via-blue-500 to-fuchsia-600 shadow-cyan-500/35 hover:shadow-cyan-400/55',
          badge: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/35',
        };
      case 'neon-ricochet':
        return {
          bg: 'from-[#06182c] via-[#0e1640] to-[#260c3b]',
          border: 'border-cyan-500/40',
          glow1: 'bg-sky-500/20',
          glow2: 'bg-pink-500/20',
          btn: 'bg-gradient-to-r from-cyan-400 via-indigo-500 to-pink-500 shadow-cyan-500/35',
          badge: 'bg-sky-500/20 text-sky-200 border-sky-400/35',
        };
      case 'belt-sort':
        return {
          bg: 'from-[#0c1a4b] via-[#172159] to-[#281242]',
          border: 'border-blue-500/40',
          glow1: 'bg-blue-500/20',
          glow2: 'bg-amber-500/15',
          btn: 'bg-gradient-to-r from-blue-500 via-indigo-500 to-pink-500 shadow-blue-500/35',
          badge: 'bg-blue-500/20 text-blue-200 border-blue-400/35',
        };
      case 'jelly-bounce':
        return {
          bg: 'from-[#061824] via-[#0a2333] to-[#041018]',
          border: 'border-cyan-500/40',
          glow1: 'bg-cyan-500/20',
          glow2: 'bg-blue-600/20',
          btn: 'bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-600 shadow-cyan-500/35',
          badge: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/35',
        };
      case 'cupcake-2048':
        return {
          bg: 'from-[#280b23] via-[#34112f] to-[#19081b]',
          border: 'border-pink-500/40',
          glow1: 'bg-pink-500/20',
          glow2: 'bg-amber-400/15',
          btn: 'bg-gradient-to-r from-pink-500 via-fuchsia-500 to-amber-500 shadow-pink-500/35',
          badge: 'bg-pink-500/20 text-pink-200 border-pink-400/35',
        };
      case 'color-zen':
        return {
          bg: 'from-[#041e1b] via-[#072a25] to-[#041413]',
          border: 'border-teal-500/40',
          glow1: 'bg-teal-500/20',
          glow2: 'bg-emerald-500/20',
          btn: 'bg-gradient-to-r from-teal-400 via-emerald-500 to-cyan-500 shadow-teal-500/35',
          badge: 'bg-teal-500/20 text-teal-200 border-teal-400/35',
        };
      case '2048-puzzle':
        return {
          bg: 'from-[#221605] via-[#2e1e08] to-[#150e04]',
          border: 'border-amber-500/40',
          glow1: 'bg-amber-500/20',
          glow2: 'bg-orange-500/20',
          btn: 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 shadow-amber-500/35',
          badge: 'bg-amber-500/20 text-amber-200 border-amber-400/35',
        };
      default:
        return {
          bg: 'from-[#1a0a2e] via-[#240f3d] to-[#110620]',
          border: 'border-purple-500/40',
          glow1: 'bg-purple-500/20',
          glow2: 'bg-pink-500/20',
          btn: 'bg-gradient-to-r from-purple-500 via-fuchsia-500 to-pink-500 shadow-purple-500/35',
          badge: 'bg-purple-500/20 text-purple-200 border-purple-400/35',
        };
    }
  };

  const theme = getTheme(currentGame.id);
  const formattedBest =
    bestScore > 0
      ? `${bestScore.toLocaleString()}${currentMeta?.scoreUnit === 'm' ? 'm' : currentMeta?.scoreUnit === 'stars' ? ' ★' : ''}`
      : null;

  const dragSlideStyle = {
    transform: `translate3d(${dragOffset}px, 0, 0)`,
  };

  return (
    <section
      id="featured-showcase"
      className="container xl:px-5 px-3 sm:px-4 pt-3 sm:pt-4 scroll-mt-20"
      aria-label="Featured spotlight"
    >
      {/* Desktop 12-Col Bento Showcase + Mobile Compact Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        {/* Primary Featured Spotlight (8 cols on Desktop, full width on Mobile) */}
        <div
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onPointerDown={handlePointerDown}
          onClickCapture={handleClickCapture}
          className={`lg:col-span-8 group/hero relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br ${theme.bg} border ${theme.border} p-4 sm:p-5 lg:p-6 shadow-xl touch-pan-y select-none`}
        >
          {/* Ambient Glow */}
          <div
            className={`pointer-events-none absolute -top-24 -left-16 w-64 h-64 rounded-full blur-[90px] ${theme.glow1}`}
            aria-hidden="true"
          />
          <div
            className={`pointer-events-none absolute -bottom-24 -right-12 w-64 h-64 rounded-full blur-[90px] ${theme.glow2}`}
            aria-hidden="true"
          />

          {/* Slide Arrows (Desktop) */}
          <button
            type="button"
            onClick={prevSlide}
            aria-label="Previous featured game"
            className="hidden lg:flex absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-xl bg-black/55 hover:bg-black/80 border border-white/15 items-center justify-center text-white opacity-0 group-hover/hero:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={nextSlide}
            aria-label="Next featured game"
            className="hidden lg:flex absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-xl bg-black/55 hover:bg-black/80 border border-white/15 items-center justify-center text-white opacity-0 group-hover/hero:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* MOBILE COMPACT VIEW (< lg) */}
          <div
            style={dragSlideStyle}
            className={`flex flex-col gap-3 lg:hidden relative z-10 ${isDragging ? 'transition-none' : 'transition-transform duration-300 ease-out'
              }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide border uppercase ${theme.badge}`}
                >
                  <Flame className="w-3 h-3" />
                  {currentMeta?.heroTag || currentGame.category}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/30 text-slate-300 border border-white/10">
                  {currentGame.category}
                </span>
              </div>
              {currentGame.badge === 'NEW' && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-pink-500 text-white shrink-0">
                  NEW
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <h2 className="typo-h1 text-xl sm:text-2xl text-white leading-tight font-black">
                  {currentGame.title}
                </h2>
                <p className="text-xs font-medium text-cyan-200/90 mt-0.5 line-clamp-1">
                  {currentMeta?.tagline}
                </p>
                {formattedBest && (
                  <span className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-bold text-amber-300">
                    <Trophy className="w-3 h-3" />
                    Best: {formattedBest}
                  </span>
                )}
              </div>

              <Link
                href={currentGame.route}
                className="w-20 h-20 sm:w-22 sm:h-22 shrink-0 rounded-2xl overflow-hidden border border-white/25 shadow-lg bg-slate-950 active:scale-95 transition-transform"
                aria-label={`Play ${currentGame.title}`}
              >
                <GameThumbnail id={currentGame.thumbnail} title={currentGame.title} />
              </Link>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href={currentGame.route}
                className={`typo-button flex-1 flex items-center justify-center gap-2 lg:h-11 h-10 rounded-xl text-white text-sm font-bold shadow-lg active:scale-[0.98] transition-transform border border-white/20 ${theme.btn}`}
              >
                <Play className="w-4 h-4 fill-white" />
                <span>PLAY NOW</span>
              </Link>
            </div>

            {/* Clean Dots */}
            <div className="flex items-center justify-center gap-1.5">
              {featuredGames.map((game, idx) => (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`Show ${game.title}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${idx === currentIndex ? 'w-5 bg-white' : 'w-1.5 bg-white/30 hover:bg-white/50'
                    }`}
                />
              ))}
            </div>
          </div>

          {/* DESKTOP SPOTLIGHT VIEW (lg+) */}
          <div
            style={dragSlideStyle}
            className={`hidden lg:flex items-center justify-between gap-6 h-full px-3 relative z-10 ${isDragging ? 'transition-none' : 'transition-transform duration-300 ease-out'
              }`}
          >
            <div className="flex-1 min-w-0 flex flex-col items-start gap-3">
              {/* Real Status & Signal Badges */}
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`typo-label inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border uppercase tracking-wider ${theme.badge}`}
                >
                  <Flame className="w-3 h-3" />
                  {currentMeta?.heroTag || currentGame.category}
                </span>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-900/80 text-slate-200 border border-white/10">
                  {currentGame.category}
                </span>
                {currentGame.badge === 'NEW' && (
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase bg-pink-500 text-white shadow-sm">
                    NEW
                  </span>
                )}
                {formattedBest && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-400/30">
                    <Trophy className="w-3 h-3" />
                    Your Best: {formattedBest}
                  </span>
                )}
              </div>

              <h2 className="typo-h1 text-3xl xl:text-4xl text-white font-black tracking-tight leading-tight">
                {currentGame.title}
              </h2>

              <p className="typo-body text-slate-200/90 text-sm line-clamp-2 max-w-xl">
                {currentGame.description}
              </p>

              {/* Real Mode & Control Chips (No Generic Fluff) */}
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/35 border border-white/10">
                  <Gamepad2 className="w-3.5 h-3.5 text-cyan-300" />
                  {currentMeta?.controlsShort || 'Instant Controls'}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/35 border border-white/10">
                  <CalendarCheck2 className="w-3.5 h-3.5 text-pink-300" />
                  {currentMeta?.sessionInfo || 'Instant Session'}
                </span>
              </div>

              {/* Action Row + Carousel Dots */}
              <div className="flex items-center gap-3 pt-1">
                <Link
                  href={currentGame.route}
                  className={`typo-button group inline-flex items-center justify-center gap-2.5 h-12 px-7 rounded-2xl text-white text-sm font-bold tracking-wide shadow-xl transition-all hover:scale-[1.03] active:scale-95 border border-white/25 ${theme.btn}`}
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>PLAY NOW</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </Link>

                <div className="flex items-center gap-1.5 pl-2">
                  {featuredGames.map((game, idx) => (
                    <button
                      key={game.id}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      aria-label={`Spotlight ${game.title}`}
                      className={`h-2 rounded-full transition-all cursor-pointer ${idx === currentIndex
                        ? 'w-6 bg-white'
                        : 'w-2 bg-white/25 hover:bg-white/50'
                        }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Compact Crisp Preview Frame */}
            <Link
              href={currentGame.route}
              aria-label={`Launch ${currentGame.title}`}
              className="group/preview relative w-44 xl:w-52 aspect-square shrink-0 rounded-2xl overflow-hidden border border-white/25 shadow-2xl bg-slate-950 transition-transform duration-300 hover:scale-[1.03]"
            >
              <GameThumbnail id={currentGame.thumbnail} title={currentGame.title} />
              <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/90 to-transparent pointer-events-none" />
              <span className="typo-button absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap px-3 py-1 rounded-full text-[11px] font-bold bg-slate-900/90 text-white border border-white/20 group-hover/preview:bg-pink-500 group-hover/preview:border-pink-400 transition-colors">
                Launch Game →
              </span>
            </Link>
          </div>
        </div>

        {/* Desktop Companion Stacked Picks (4 cols, crisp Poki/CrazyGames-style multi-pick above the fold) */}
        <div className="hidden lg:flex lg:col-span-4 flex-col gap-3">
          {[companionOne, companionTwo].map((pick) => {
            const pickMeta = getGameUiMeta(pick.id);
            return (
              <Link
                key={pick.id}
                href={pick.route}
                className="group flex-1 flex items-center gap-3.5 p-3.5 rounded-2xl bg-slate-900/80 hover:bg-slate-900 border border-slate-800 hover:border-pink-500/50 transition-all shadow-lg hover:-translate-y-0.5"
              >
                <div className="relative w-24 h-24 rounded-xl overflow-hidden bg-slate-950 shrink-0 border border-white/10">
                  <GameThumbnail id={pick.thumbnail} title={pick.title} />
                  {pickMeta?.hasDailyMode && (
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-slate-950/85 text-[9px] font-bold text-cyan-300 border border-cyan-400/35 uppercase">
                      Daily
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-0 flex flex-col gap-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-purple-300">
                      {pick.category}
                    </span>
                    <span className="text-[10px] text-slate-500">•</span>
                    <span className="text-[10px] text-slate-400 truncate">
                      {pickMeta?.controlsShort}
                    </span>
                  </div>

                  <h3 className="typo-game-title text-base font-bold text-white group-hover:text-pink-300 transition-colors line-clamp-1">
                    {pick.title}
                  </h3>

                  <p className="text-xs text-slate-400 line-clamp-1">
                    {pickMeta?.tagline || pick.category}
                  </p>

                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-300 group-hover:text-pink-300 pt-0.5">
                    <span>Play Now</span>
                    <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
