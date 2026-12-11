'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import './jelly.css';
import { eventBridge, type GameEvent } from '@/lib/games/jelly-bounce/events';
import {
  loadProgress,
  selectSkin,
  unlockSkinWithDiamonds,
  type GameProgress,
} from '@/lib/games/jelly-bounce/progress';
import { audioManager } from '@/lib/games/jelly-bounce/audio';
import MainMenu from './MainMenu';
import GameHUD from './GameHUD';
import PauseOverlay from './PauseOverlay';
import GameOverOverlay from './GameOverOverlay';
import { PROFILE_SYNCED_EVENT } from '@/lib/syncEvents';
import { addRecentGameId } from '@/lib/highScores';
import { trackGameRunEnd, trackGameRunStart } from '@/lib/analytics';

export type GameState = 'menu' | 'playing' | 'paused' | 'gameOver';

interface GameContainerProps {
  onGameStateChange?: (state: GameState) => void;
}

export default function GameContainer({ onGameStateChange }: GameContainerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);

  const [gameState, setGameState] = useState<GameState>('menu');
  const [distance, setDistance] = useState(0);
  const [bestDistance, setBestDistance] = useState(0);
  const [diamonds, setDiamonds] = useState(0);
  const [totalDiamonds, setTotalDiamonds] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [closeCalls, setCloseCalls] = useState(0);
  const [deathReason, setDeathReason] = useState('Fell into Chasm');
  const [isBoosting, setIsBoosting] = useState(false);
  const [isFever, setIsFever] = useState(false);
  const [feverProgress, setFeverProgress] = useState(0);
  const [speedMultiplier, setSpeedMultiplier] = useState(1.0);
  const [theme, setTheme] = useState('Teal Canyon');
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [progress, setProgress] = useState<GameProgress | null>(null);
  const [openShopOnMenu, setOpenShopOnMenu] = useState(false);

  const updateGameState = useCallback(
    (next: GameState) => {
      setGameState(next);
      onGameStateChange?.(next);
    },
    [onGameStateChange]
  );

  // Load progress on mount & refresh on cloud sync
  useEffect(() => {
    const syncLocal = () => {
      const p = loadProgress();
      setBestDistance(p.bestDistance);
      setTotalDiamonds(p.totalDiamonds);
      setIsMuted(p.soundMuted);
      audioManager.setMuted(p.soundMuted);
      setProgress(p);
    };
    syncLocal();
    window.addEventListener(PROFILE_SYNCED_EVENT, syncLocal);
    return () => window.removeEventListener(PROFILE_SYNCED_EVENT, syncLocal);
  }, []);

  // Initialize Phaser
  useEffect(() => {
    if (!containerRef.current) return;

    let game: Phaser.Game;
    let destroyed = false;

    import('@/lib/games/jelly-bounce').then(({ createGame }) => {
      if (destroyed || !containerRef.current) return;
      game = createGame(containerRef.current);
      gameRef.current = game;
    });

    return () => {
      destroyed = true;
      if (game) {
        game.destroy(true);
        gameRef.current = null;
      }
    };
  }, []);

  // Listen to game events
  useEffect(() => {
    const unsub = eventBridge.onGameEvent((event: GameEvent) => {
      switch (event.type) {
        case 'ready':
          updateGameState('menu');
          break;
        case 'gameStart':
          addRecentGameId('jelly-bounce');
          trackGameRunStart('jelly-bounce');
          updateGameState('playing');
          setDistance(0);
          setDiamonds(0);
          setStreak(0);
          setBestStreak(0);
          setCloseCalls(0);
          setIsBoosting(false);
          setIsFever(false);
          setFeverProgress(0);
          setSpeedMultiplier(1.0);
          break;
        case 'score':
          setDistance(event.distance);
          setDiamonds(event.diamonds);
          setStreak(event.streak);
          setTheme(event.theme);
          setIsBoosting(event.isBoosting);
          setIsFever(event.isFever);
          setFeverProgress(event.feverProgress);
          setSpeedMultiplier(event.speedMultiplier);
          break;
        case 'diamond':
          setTotalDiamonds(event.totalDiamonds);
          break;
        case 'pause':
          updateGameState('paused');
          break;
        case 'resume':
          updateGameState('playing');
          break;
        case 'gameOver':
          updateGameState('gameOver');
          trackGameRunEnd('jelly-bounce', {
            score: event.distance,
            reason: event.deathReason,
          });
          setDistance(event.distance);
          setBestDistance(event.bestDistance);
          setTotalDiamonds(event.totalDiamonds);
          setBestStreak(event.bestStreak);
          setCloseCalls(event.closeCalls);
          setDeathReason(event.deathReason);
          setIsNewRecord(event.isNewRecord);
          setProgress(loadProgress());
          break;
      }
    });

    return unsub;
  }, [updateGameState]);

  const handlePlay = useCallback(() => {
    audioManager.init();
    setOpenShopOnMenu(false);
    eventBridge.emitUICommand({ type: 'restartGame' });
    setTimeout(() => {
      eventBridge.emitUICommand({ type: 'startGame' });
    }, 50);
  }, []);

  const handleRetry = useCallback(() => {
    eventBridge.emitUICommand({ type: 'restartGame' });
    setTimeout(() => {
      eventBridge.emitUICommand({ type: 'startGame' });
    }, 80);
  }, []);

  const handlePause = useCallback(() => {
    eventBridge.emitUICommand({ type: 'pauseGame' });
  }, []);

  const handleResume = useCallback(() => {
    eventBridge.emitUICommand({ type: 'resumeGame' });
  }, []);

  const handleToggleMute = useCallback(() => {
    const newMuted = audioManager.toggleMute();
    setIsMuted(newMuted);
    const p = loadProgress();
    p.soundMuted = newMuted;
    localStorage.setItem('jelly-jump-progress', JSON.stringify(p));
  }, []);

  const handleSelectSkin = useCallback((skinId: string) => {
    const updated = selectSkin(skinId);
    setProgress(updated);
    eventBridge.emitUICommand({ type: 'selectSkin', skinId });
  }, []);

  const handleUnlockSkin = useCallback((skinId: string) => {
    const result = unlockSkinWithDiamonds(skinId);
    if (result.success) {
      eventBridge.emitUICommand({ type: 'selectSkin', skinId });
      setProgress(result.progress);
      setTotalDiamonds(result.progress.totalDiamonds);
    }
  }, []);

  const handleOpenShopFromGameOver = useCallback(() => {
    setOpenShopOnMenu(true);
    updateGameState('menu');
    eventBridge.emitUICommand({ type: 'restartGame' });
  }, [updateGameState]);

  const handleCloseShop = useCallback(() => {
    setOpenShopOnMenu(false);
  }, []);

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none bg-[#081720]"
      style={{ touchAction: 'none' }}
    >
      {/* Phaser Canvas container */}
      <div
        ref={containerRef}
        className="absolute inset-0"
        style={{ touchAction: 'none' }}
      />

      {/* UI Overlays */}
      {gameState === 'menu' && (
        <MainMenu
          bestScore={bestDistance}
          isMuted={isMuted}
          onPlay={handlePlay}
          onToggleMute={handleToggleMute}
          progress={progress}
          onSelectSkin={handleSelectSkin}
          onUnlockSkin={handleUnlockSkin}
          initialShowSkins={openShopOnMenu}
          onCloseSkins={handleCloseShop}
        />
      )}

      {gameState === 'playing' && (
        <GameHUD
          distance={distance}
          bestDistance={bestDistance}
          diamonds={diamonds}
          totalDiamonds={totalDiamonds}
          streak={streak}
          isBoosting={isBoosting}
          isFever={isFever}
          feverProgress={feverProgress}
          speedMultiplier={speedMultiplier}
          theme={theme}
          onPause={handlePause}
        />
      )}

      {gameState === 'paused' && (
        <PauseOverlay
          distance={distance}
          selectedSkin={progress?.selectedSkin}
          onResume={handleResume}
          onRestart={handleRetry}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
        />
      )}

      {gameState === 'gameOver' && (
        <GameOverOverlay
          distance={distance}
          bestDistance={bestDistance}
          diamondsCollected={diamonds}
          totalDiamonds={totalDiamonds}
          streak={bestStreak}
          closeCalls={closeCalls}
          deathReason={deathReason}
          isNewRecord={isNewRecord}
          isMuted={isMuted}
          selectedSkin={progress?.selectedSkin}
          onRetry={handleRetry}
          onOpenShop={handleOpenShopFromGameOver}
          onToggleMute={handleToggleMute}
        />
      )}
    </div>
  );
}
