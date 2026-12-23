'use client';

import Link from 'next/link';
import { useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import {
  ArrowLeft,
  Gamepad2,
  Maximize2,
  Minimize2,
  Gem,
  HelpCircle,
  MoreVertical,
  ArrowRight,
  ArrowDown,
  X,
} from 'lucide-react';
import { GAMES_CATALOGUE } from '@/data/games';
import { getGameUiMeta } from '@/data/gameMeta';
import { subscribeWallet } from '@/lib/wallet';
import {
  trackFullscreenToggle,
  trackGameClick,
  trackGameOpen,
  trackGameReady,
  trackGameSessionEnd,
  trackReturnToHome,
} from '@/lib/analytics';
import BrandIcon from './BrandIcon';
import GameThumbnail from './GameThumbnail';

interface GameHeaderProps {
  title: string;
  category: string;
  gameId?: string;
  icon?: ReactNode;
  onToggleFullscreen?: () => void;
  disableFullscreenShortcut?: boolean;
  rightActions?: ReactNode;
}

export default function GameHeader({
  title,
  category,
  gameId,
  icon,
  onToggleFullscreen,
  disableFullscreenShortcut = false,
  rightActions,
}: GameHeaderProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [supportsFullscreen, setSupportsFullscreen] = useState(true);
  const [diamonds, setDiamonds] = useState<number | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);

  const infoWrapperRef = useRef<HTMLDivElement>(null);

  const matchedGame =
    GAMES_CATALOGUE.find(
      (g) => (gameId && g.id === gameId) || g.title.toLowerCase() === title.toLowerCase()
    ) || null;
  const gameMeta = matchedGame ? getGameUiMeta(matchedGame.id) : undefined;
  const nextGame = gameMeta
    ? GAMES_CATALOGUE.find((g) => g.id === gameMeta.nextGameId) || null
    : null;
  const nextMeta = nextGame ? getGameUiMeta(nextGame.id) : undefined;
  const resolvedGameId = matchedGame?.id || gameId;

  // Centralized game lifecycle analytics for every game rendering GameHeader
  useEffect(() => {
    if (!resolvedGameId) return;
    trackGameOpen(resolvedGameId, {
      gameName: title,
      gameCategory: category,
    });
    const raf1 = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        trackGameReady(resolvedGameId);
      });
    });
    const onPageHide = () => trackGameSessionEnd(resolvedGameId, 'pagehide');
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.cancelAnimationFrame(raf1);
      window.removeEventListener('pagehide', onPageHide);
      trackGameSessionEnd(resolvedGameId, 'unmount');
    };
  }, [resolvedGameId, title, category]);

  useEffect(() => {
    try {
      const unsub = subscribeWallet((d) => setDiamonds(d));
      return () => unsub();
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!infoOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (infoWrapperRef.current && !infoWrapperRef.current.contains(e.target as Node)) {
        setInfoOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInfoOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [infoOpen]);

  useEffect(() => {
    if (typeof document === 'undefined') return;

    const checkFullscreenState = () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const doc = document as any;
      const fsEl =
        doc.fullscreenElement ||
        doc.webkitFullscreenElement ||
        doc.mozFullScreenElement ||
        doc.msFullscreenElement;
      const entered = Boolean(fsEl);
      setIsFullscreen(entered);
      if (entered) {
        trackFullscreenToggle(true, resolvedGameId);
      } else if (fsInitDone) {
        trackFullscreenToggle(false, resolvedGameId);
      }
      fsInitDone = true;
    };
    let fsInitDone = false;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const doc = document as any;
    const canFs = Boolean(
      doc.fullscreenEnabled ||
      doc.webkitFullscreenEnabled ||
      doc.mozFullScreenEnabled ||
      doc.msFullscreenEnabled
    );
    const raf = requestAnimationFrame(() => {
      setSupportsFullscreen(canFs);
      checkFullscreenState();
    });

    document.addEventListener('fullscreenchange', checkFullscreenState);
    document.addEventListener('webkitfullscreenchange', checkFullscreenState);
    document.addEventListener('mozfullscreenchange', checkFullscreenState);
    document.addEventListener('MSFullscreenChange', checkFullscreenState);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('fullscreenchange', checkFullscreenState);
      document.removeEventListener('webkitfullscreenchange', checkFullscreenState);
      document.removeEventListener('mozfullscreenchange', checkFullscreenState);
      document.removeEventListener('MSFullscreenChange', checkFullscreenState);
    };
  }, [resolvedGameId]);

  const handleFullscreen = useCallback(() => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const doc = document as any;
      const fsEl =
        doc.fullscreenElement ||
        doc.webkitFullscreenElement ||
        doc.mozFullScreenElement ||
        doc.msFullscreenElement;

      if (!fsEl) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const target = (document.documentElement || document.body) as any;
        const requestMethod =
          target.requestFullscreen ||
          target.webkitRequestFullscreen ||
          target.mozRequestFullScreen ||
          target.msRequestFullscreen;

        if (requestMethod) {
          const promise = requestMethod.call(target);
          if (promise && typeof promise.then === 'function') {
            promise
              .then(() => {
                setIsFullscreen(true);
                setTimeout(() => window.dispatchEvent(new Event('resize')), 150);
              })
              .catch((err: unknown) => {
                console.warn('Fullscreen request failed:', err);
              });
          }
        }
      } else {
        const exitMethod =
          doc.exitFullscreen ||
          doc.webkitExitFullscreen ||
          doc.mozCancelFullScreen ||
          doc.msExitFullscreen;

        if (exitMethod) {
          const promise = exitMethod.call(doc);
          if (promise && typeof promise.then === 'function') {
            promise
              .then(() => {
                setIsFullscreen(false);
                setTimeout(() => window.dispatchEvent(new Event('resize')), 150);
              })
              .catch((err: unknown) => {
                console.warn('Exit fullscreen failed:', err);
              });
          }
        }
      }
    } catch (err) {
      console.warn('Fullscreen toggle failed:', err);
    }

    if (onToggleFullscreen) onToggleFullscreen();
  }, [onToggleFullscreen]);

  // Press 'F' on keyboard for instant desktop fullscreen toggle (disabled on games using F keybind)
  useEffect(() => {
    if (disableFullscreenShortcut) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return;
      if (e.key === 'f' || e.key === 'F') {
        handleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disableFullscreenShortcut, handleFullscreen]);

  return (
    <div ref={infoWrapperRef} className="relative z-40 w-full max-w-full shrink-0">
      <header className="w-full max-w-full overflow-hidden h-12 sm:h-14 bg-[#090d16]/90 backdrop-blur-xl border-b border-slate-800/80 px-2 min-[360px]:px-3 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-2 select-none safe-top relative after:absolute after:bottom-0 after:inset-x-0 after:h-[1px] after:bg-gradient-to-r after:from-transparent after:via-pink-500/30 after:to-transparent">
        {/* Left & Center-Left: Back to TAPPYARD + All Games CTA + Single H1 Title */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 lg:gap-3 min-w-0 flex-1">
          <Link
            href="/"
            onClick={() => trackReturnToHome(resolvedGameId, 'header_back')}
            aria-label="Back to TAPPYARD home"
            className="order-1 typo-nav group/back shrink-0 whitespace-nowrap hidden min-[360px]:inline-flex items-center justify-center gap-1 md:gap-1.5 w-8 h-8 md:w-auto md:h-8 px-0 md:px-3 rounded-full text-xs text-slate-200 bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-pink-500/50 transition-all active:scale-95 shadow-xs cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-slate-400 group-hover/back:text-pink-400 group-hover/back:-translate-x-0.5 transition-transform shrink-0" />
            <span className="hidden md:inline-flex shrink-0">
              <BrandIcon className="w-3.5 h-3.5" />
            </span>
            <span className="hidden lg:inline text-slate-400 font-normal">Back to</span>
            <span className="typo-logo text-white hidden md:inline">
              TAPP<span className="text-transparent bg-clip-text bg-gradient-to-r from-pink-400 to-purple-400">YARD</span>
            </span>
          </Link>

          <Link
            href="/"
            onClick={() => trackReturnToHome(resolvedGameId, 'header_all_games')}
            aria-label="Explore all games on TAPPYARD"
            className="order-3 md:order-2 shrink-0 whitespace-nowrap inline-flex items-center gap-1 md:gap-1.5 h-7 md:h-8 px-2 min-[360px]:px-2.5 md:px-3.5 rounded-full text-[11px] md:text-xs font-semibold text-white bg-gradient-to-r from-[#8B5CF6] to-[#A855F7] hover:from-[#9333EA] hover:to-[#EC4899] border border-purple-300/30 shadow-sm shadow-purple-500/30 transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7]"
          >
            <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
            <span>All Games</span>
          </Link>

          <div className="order-2 md:order-3 flex items-center gap-1 sm:gap-2 min-[360px]:pl-1.5 sm:pl-2.5 min-[360px]:border-l min-[360px]:border-slate-800 min-w-0 flex-1">
            {icon && <span className="text-sm shrink-0 hidden lg:inline-flex items-center">{icon}</span>}
            <h1 className="typo-game-title text-xs sm:text-sm text-white truncate min-w-0 m-0 p-0 font-semibold">
              {title}
            </h1>
            <span className="typo-label tracking-normal hidden lg:inline-block shrink-0 text-[10px] text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded-full border border-purple-500/20">
              {category}
            </span>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {rightActions}

          {/* Controls & Quick Switch Popover Trigger (Tablet >=768px & Desktop inline) */}
          {gameMeta && (
            <button
              type="button"
              onClick={() => setInfoOpen((v) => !v)}
              aria-expanded={infoOpen}
              aria-label="Game controls and quick switch"
              title="Controls & Next Game"
              className={`hidden md:flex shrink-0 h-8 px-2.5 rounded-xl border items-center gap-1 text-xs font-medium transition-colors cursor-pointer active:scale-95 ${infoOpen
                ? 'bg-pink-500/20 border-pink-400/50 text-pink-200'
                : 'bg-slate-900/90 border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white'
                }`}
            >
              <HelpCircle className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="hidden lg:inline">Controls</span>
            </button>
          )}

          {/* Diamond Counter (Tablet >=768px & Desktop inline; inside More menu on <768px) */}
          {diamonds !== null && diamonds > 0 && (
            <div className="typo-button shrink-0 hidden md:flex whitespace-nowrap items-center gap-1 px-2.5 py-1 rounded-full bg-cyan-950/40 border border-cyan-500/30 text-cyan-300 text-xs tabular-nums shadow-xs">
              <Gem className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>{diamonds}</span>
            </div>
          )}

          {/* Fullscreen Button (Directly outside on Mobile, Tablet & Desktop) */}
          {supportsFullscreen && (
            <button
              type="button"
              onClick={handleFullscreen}
              className="typo-button shrink-0 flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 md:w-auto md:px-2.5 lg:px-3 rounded-xl text-xs text-slate-300 hover:text-white bg-slate-900/90 border border-slate-800 hover:border-slate-700 transition-colors gap-1.5 cursor-pointer active:scale-95"
              title={disableFullscreenShortcut ? 'Toggle Fullscreen' : 'Toggle Fullscreen (F)'}
              aria-label="Toggle Fullscreen"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5 text-cyan-400" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 text-slate-300" />
              )}
              <span className="hidden lg:inline">
                {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              </span>
              {!disableFullscreenShortcut && (
                <kbd className="hidden lg:inline-block text-[9px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 border border-slate-700">
                  F
                </kbd>
              )}
            </button>
          )}

          {/* Mobile Unified Menu Button (consolidates Controls, Diamonds & Next Game on <=767px) */}
          <button
            type="button"
            onClick={() => setInfoOpen((v) => !v)}
            aria-expanded={infoOpen}
            aria-label="More game options and controls"
            title="Controls, Diamonds & Options"
            className={`flex md:hidden shrink-0 w-7 h-7 sm:w-8 sm:h-8 rounded-xl border items-center justify-center transition-colors cursor-pointer active:scale-95 ${infoOpen
              ? 'bg-pink-500/20 border-pink-400/50 text-pink-200'
              : 'bg-slate-900/90 border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white'
              }`}
          >
            <MoreVertical className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </header>

      {/* Clean Dropdown Popover Outside Overflow-Hidden Header (Zero Interference With Canvas) */}
      {infoOpen && (
        <div
          role="dialog"
          aria-label="Controls and game menu"
          className="absolute right-2 sm:right-4 top-full mt-2 w-[min(340px,calc(100vw-1rem))] bg-[#0d1425]/98 backdrop-blur-2xl border border-slate-700/90 rounded-2xl shadow-2xl shadow-black/80 p-4 flex flex-col gap-3.5 z-50 animate-fadeInUp"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-2 gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400 block">
                {gameMeta?.sessionInfo || category}
              </span>
              <h2 className="text-sm font-bold text-white">{title} Options</h2>
            </div>
            <div className="flex items-center gap-1.5">
              {diamonds !== null && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-950/60 border border-cyan-500/30 text-cyan-300 text-[11px] font-bold tabular-nums">
                  <Gem className="w-3 h-3 text-cyan-400" />
                  {diamonds}
                </span>
              )}
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                aria-label="Close game menu"
                className="w-7 h-7 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {gameMeta && (
            <>
              <ul className="space-y-1.5 text-xs text-slate-300">
                {gameMeta.controlsLines.map((line, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-pink-400 shrink-0 mt-1.5" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => {
                  setInfoOpen(false);
                  const details = document.getElementById('game-details');
                  if (details) details.scrollIntoView({ behavior: 'smooth' });
                }}
                className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-pink-300 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>Read Strategy &amp; Tips</span>
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          {nextGame && (
            <div className="pt-2 border-t border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                Play Next
              </span>
              <Link
                href={nextGame.route}
                onClick={() => {
                  trackGameClick(nextGame.id, 'play_next', 'game_header_next');
                  setInfoOpen(false);
                }}
                className="group flex items-center gap-3 p-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-pink-500/40 transition-all"
              >
                <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 bg-slate-950">
                  <GameThumbnail id={nextGame.thumbnail} title={nextGame.title} variant="avatar" />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-bold text-white group-hover:text-pink-300 truncate block">
                    {nextGame.title}
                  </span>
                  <span className="text-[10px] text-slate-400 truncate block">
                    {nextMeta?.tagline || nextGame.category}
                  </span>
                </div>
                <ArrowRight className="w-4 h-4 text-pink-400 group-hover:translate-x-0.5 transition-transform shrink-0 mr-1" />
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
