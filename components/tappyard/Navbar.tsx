'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useState, useEffect } from 'react';
import type { GameCategory } from '@/data/games';
import { Gem, User, Gift } from 'lucide-react';
import { subscribeWallet } from '@/lib/wallet';
import { PROFILE_SYNCED_EVENT } from '@/lib/syncEvents';
import BrandIcon from './BrandIcon';
import GameSearch from './GameSearch';

const AccountModal = dynamic(() => import('./AccountModal'), { ssr: false });
const MobileDrawer = dynamic(() => import('./MobileDrawer'), { ssr: false });

interface NavbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: GameCategory | 'All';
  onCategorySelect: (cat: GameCategory | 'All') => void;
  mobileMenuOpen?: boolean;
  onToggleMobileMenu?: () => void;
  accountModalOpen?: boolean;
  onAccountModalOpenChange?: (open: boolean) => void;
}

export default function Navbar({
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategorySelect,
  mobileMenuOpen: controlledOpen,
  onToggleMobileMenu,
  accountModalOpen: controlledAccountOpen,
  onAccountModalOpenChange,
}: NavbarProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [diamonds, setDiamonds] = useState<number | null>(null);
  const [canClaimDaily, setCanClaimDaily] = useState(false);
  const [internalAccountOpen, setInternalAccountOpen] = useState(false);
  const [playerName, setPlayerName] = useState<string>('Guest');
  const [isCloudLoggedIn, setIsCloudLoggedIn] = useState(false);

  const isMenuOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const closeMenu = () => {
    if (onToggleMobileMenu && controlledOpen) {
      onToggleMobileMenu();
    } else {
      setInternalOpen(false);
    }
  };

  const isAccountOpen =
    controlledAccountOpen !== undefined ? controlledAccountOpen : internalAccountOpen;
  const setAccountOpen = (next: boolean) => {
    if (onAccountModalOpenChange) onAccountModalOpenChange(next);
    else setInternalAccountOpen(next);
  };

  useEffect(() => {
    const syncNavbarProfile = () => {
      try {
        const today = new Date().toDateString();
        const lastClaim = localStorage.getItem('tappyard_last_daily_claim');
        setCanClaimDaily(lastClaim !== today);

        const saved = localStorage.getItem('tappyard_player_name');
        setPlayerName(saved && saved.trim() ? saved.trim() : 'Guest');
        setIsCloudLoggedIn(localStorage.getItem('tappyard_logged_in') === 'true');
      } catch {
        // fallback
      }
    };

    syncNavbarProfile();
    const unsub = subscribeWallet((d) => setDiamonds(d));
    window.addEventListener(PROFILE_SYNCED_EVENT, syncNavbarProfile);

    return () => {
      unsub();
      window.removeEventListener(PROFILE_SYNCED_EVENT, syncNavbarProfile);
    };
  }, []);

  const profileLabel =
    playerName !== 'Guest' && playerName !== 'Player'
      ? playerName
      : isCloudLoggedIn
        ? 'Cloud Player'
        : 'Player Profile';

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-[#0B0F19]/95 backdrop-blur-xl border-b border-[#263044]">
        <div className="w-full max-w-[1920px] mx-auto px-3 md:px-4 lg:px-5">
          <div className="flex items-center justify-between h-[54px] md:h-[66px] gap-2.5 md:gap-4">
            {/* Brand Logo */}
            <Link
              href="/"
              className="flex items-center gap-2 sm:gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7] rounded-lg shrink-0 min-w-0"
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-gradient-to-tr from-[#EC4899] via-[#A855F7] to-indigo-500 p-[1.5px] shrink-0 transition-transform duration-200 group-hover:scale-105">
                <div className="w-full h-full bg-[#0B0F19] rounded-[6px] sm:rounded-[10px] flex items-center justify-center p-1">
                  <BrandIcon className="w-full h-full" />
                </div>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="typo-logo text-lg sm:text-xl text-[#F1F5F9] tracking-tight flex items-center">
                  TAPP
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#A855F7] to-[#EC4899]">
                    YARD
                  </span>
                </span>
                <span className="typo-label text-[9.5px] tracking-widest text-[#A1AEC2] uppercase -mt-0.5 hidden lg:block">
                  Instant Browser Games
                </span>
              </div>
            </Link>

            {/* Centered Search Bar - Tablet & Desktop (>= 768px) */}
            <div className="hidden md:flex flex-1 max-w-md lg:max-w-xl mx-auto">
              <GameSearch
                inputId="tappyard-desktop-search"
                searchQuery={searchQuery}
                onSearchChange={onSearchChange}
                variant="desktop"
                enableSlashShortcut
              />
            </div>

            {/* Right Controls: Daily Gift + Diamonds + Player Profile */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              {/* Daily Gift Pill (Tablet & Desktop; on mobile, amber indicator highlights on wallet pill) */}
              <button
                type="button"
                onClick={() => setAccountOpen(true)}
                className={`hidden md:inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-xs font-semibold border transition-colors cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] ${
                  canClaimDaily
                    ? 'bg-[#F59E0B]/15 hover:bg-[#F59E0B]/25 border-[#F59E0B]/50 text-[#F59E0B]'
                    : 'bg-[#101624] hover:bg-[#141B2B] border-[#263044] text-[#A1AEC2] hover:text-[#F1F5F9]'
                }`}
                title={canClaimDaily ? 'Claim Daily Diamond Gift' : 'Daily Rewards & Profile'}
              >
                <Gift className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                <span className="whitespace-nowrap">Daily Gift</span>
              </button>

              {/* Diamond Wallet Counter */}
              <button
                type="button"
                onClick={() => setAccountOpen(true)}
                className="relative inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3.5 rounded-full bg-[#101624] hover:bg-[#141B2B] border border-[#22D3EE]/35 hover:border-[#22D3EE]/60 text-[#22D3EE] text-xs font-semibold tabular-nums transition-colors cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
                aria-label="Open Diamond Wallet and Daily Rewards"
                title="Diamonds Wallet & Daily Gift"
              >
                <Gem className="w-3.5 h-3.5 text-[#22D3EE] shrink-0" />
                <span>{diamonds !== null ? diamonds : 10}</span>
                {canClaimDaily && (
                  <span
                    className="md:hidden absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#F59E0B] border-2 border-[#0B0F19]"
                    aria-hidden="true"
                  />
                )}
              </button>

              {/* Player Profile Pill */}
              <button
                type="button"
                onClick={() => setAccountOpen(true)}
                className="relative inline-flex items-center gap-2 h-9 w-9 lg:w-auto lg:px-3.5 justify-center rounded-full bg-[#101624] hover:bg-[#141B2B] border border-[#263044] hover:border-[#A855F7]/60 text-xs font-medium text-[#F1F5F9] transition-colors cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7]"
                aria-label="Open Player Profile"
                title={profileLabel}
              >
                <span className="relative w-6 h-6 rounded-full bg-gradient-to-tr from-[#A855F7] to-[#EC4899] flex items-center justify-center text-white shrink-0">
                  <User className="w-3.5 h-3.5" />
                  {isCloudLoggedIn && (
                    <span
                      className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#2DD4BF] border border-[#0B0F19]"
                      title="Cloud Synced"
                    />
                  )}
                </span>
                <span className="hidden lg:inline truncate max-w-[110px]">{profileLabel}</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {isMenuOpen && (
        <MobileDrawer
          isOpen={isMenuOpen}
          onClose={closeMenu}
          selectedCategory={selectedCategory}
          onCategorySelect={onCategorySelect}
          diamonds={diamonds}
          onOpenAccountModal={() => setAccountOpen(true)}
        />
      )}

      {isAccountOpen && (
        <AccountModal
          isOpen={isAccountOpen}
          onClose={() => setAccountOpen(false)}
        />
      )}
    </>
  );
}
