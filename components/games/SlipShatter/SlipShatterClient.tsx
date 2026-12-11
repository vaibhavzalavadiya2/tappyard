'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Settings2,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import GameHeader from '@/components/tappyard/GameHeader';
import { DEFAULT_SETTINGS } from '@/game/slipshatter/config';
import { SlipShatterRuntime } from '@/game/slipshatter/runtime';
import type { GameSettings, HudSnapshot } from '@/game/slipshatter/types';
import {
  addRecentGameId,
  incrementGamePlayCount,
  setGameBestScore,
} from '@/lib/highScores';
import { trackGameRunEnd, trackGameRunStart } from '@/lib/analytics';
import './SlipShatter.css';

const INITIAL_HUD: HudSnapshot = {
  mode: 'start',
  score: 0,
  bestScore: 0,
  combo: 1,
  comboTimer: 0,
  comboMaxTimer: 4.3,
  peakCombo: 1,
  maxChain: 0,
  totalSnaps: 0,
  lifetimeSnaps: 0,
  totalChains: 0,
  elapsed: 0,
  isNewBest: false,
  activeHazards: 5,
};

export default function SlipShatterClient() {
  const stageRef = useRef<HTMLElement>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const runtimeRef = useRef<SlipShatterRuntime | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [showSettings, setShowSettings] = useState(false);
  const prevHudModeRef = useRef<HudSnapshot['mode']>('start');

  const handleBestSynced = useCallback((best: number) => {
    setGameBestScore('slip-shatter', best);
  }, []);

  const handleRunFinished = useCallback(() => {
    incrementGamePlayCount('slip-shatter');
  }, []);

  useEffect(() => {
    const prev = prevHudModeRef.current;
    prevHudModeRef.current = hud.mode;
    if (prev !== 'gameover' && hud.mode === 'gameover') {
      trackGameRunEnd('slip-shatter', {
        score: hud.score,
        best_combo: hud.peakCombo,
        snaps: hud.totalSnaps,
      });
    }
  }, [hud.mode, hud.score, hud.peakCombo, hud.totalSnaps]);

  useEffect(() => {
    addRecentGameId('slip-shatter');
  }, []);

  useEffect(() => {
    const glCanvas = glCanvasRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    const container = canvasWrapRef.current;
    if (!glCanvas || !overlayCanvas || !container) return;

    const rt = new SlipShatterRuntime({
      canvas: glCanvas,
      overlayCanvas,
      container,
      onHudUpdate: (next) => setHud(next),
      onSettingsUpdate: (next) => setSettings(next),
      onBestScoreSynced: handleBestSynced,
      onRunFinished: handleRunFinished,
    });
    runtimeRef.current = rt;

    return () => {
      rt.dispose();
      runtimeRef.current = null;
    };
  }, [handleBestSynced, handleRunFinished]);

  const toggleFullscreen = useCallback(() => {
    const el = stageRef.current;
    if (!el || typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      void el.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handlePlay = () => {
    setShowSettings(false);
    trackGameRunStart('slip-shatter', { snaps_lifetime: hud.lifetimeSnaps });
    runtimeRef.current?.startNewRun();
  };

  const handlePause = () => {
    runtimeRef.current?.pause();
  };

  const handleResume = () => {
    setShowSettings(false);
    runtimeRef.current?.resume();
  };

  const toggleSound = () => {
    runtimeRef.current?.updateSettings({ sound: !settings.sound });
  };

  const cycleShake = () => {
    const next =
      settings.shake === 'full' ? 'reduced' : settings.shake === 'reduced' ? 'off' : 'full';
    runtimeRef.current?.updateSettings({ shake: next });
  };

  const toggleReducedMotion = () => {
    runtimeRef.current?.updateSettings({ reducedMotion: !settings.reducedMotion });
  };

  const toggleJoystickHint = () => {
    runtimeRef.current?.updateSettings({ joystickHint: !settings.joystickHint });
  };

  const comboFillPct =
    hud.combo > 1 && hud.comboMaxTimer > 0
      ? Math.max(0, Math.min(100, (hud.comboTimer / hud.comboMaxTimer) * 100))
      : 0;

  return (
    <>
      <GameHeader
        title="Slip Shatter"
        category="Arcade"
        gameId="slip-shatter"
        onToggleFullscreen={toggleFullscreen}
      />

      <main
        id="game-stage"
        ref={stageRef}
        className="ss-stage"
        data-mode={hud.mode}
        data-score={hud.score}
        data-combo={hud.combo}
      >
        <div ref={canvasWrapRef} className="ss-canvas-wrap">
          <canvas
            ref={glCanvasRef}
            className="ss-canvas"
            aria-label="Slip Shatter 3D precision arcade arena"
          />
          <canvas ref={overlayCanvasRef} className="ss-overlay-canvas" aria-hidden="true" />
        </div>

        {/* Minimal Edge HUD matching Concept 1-6 cleanly */}
        <div className="ss-hud">
          <div className="ss-hud-block">
            <span className="ss-hud-label">Score</span>
            <span className="ss-hud-val" data-testid="ss-score">
              {hud.score.toLocaleString()}
            </span>
          </div>

          <div className="ss-combo-wrap">
            <div className="ss-combo-pill" data-hot={hud.combo >= 5} data-testid="ss-combo">
              x{hud.combo}
            </div>
            {hud.combo > 1 && (
              <div className="ss-combo-bar" aria-hidden="true">
                <div className="ss-combo-fill" style={{ width: `${comboFillPct}%` }} />
              </div>
            )}
          </div>

          <div className="ss-hud-right">
            <div className="ss-hud-block">
              <span className="ss-hud-label">Best</span>
              <span className="ss-hud-val" data-testid="ss-best">
                {hud.bestScore.toLocaleString()}
              </span>
            </div>

            {hud.mode === 'playing' && (
              <button
                type="button"
                className="ss-pause-btn"
                onClick={handlePause}
                aria-label="Pause game"
                title="Pause (Esc / P)"
              >
                <Pause className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* First-time run coach pill if brand-new player has not snapped yet after 3.5s */}
        {hud.mode === 'playing' && hud.lifetimeSnaps === 0 && hud.elapsed > 3.5 && (
          <div className="ss-coach-pill" role="status">
            Tip: Pass cleanly between 2 red balls (blue line) to smash them!
          </div>
        )}

        {/* Start Overlay */}
        {hud.mode === 'start' && (
          <div className="ss-modal-layer">
            <div className="ss-card">
              <span className="ss-badge">
                <Sparkles className="w-3.5 h-3.5" />
                Precision Chain Arcade
              </span>
              <h2 className="ss-title">SLIP SHATTER</h2>
              <p className="ss-sub">
                <strong>Don&apos;t touch</strong> the red balls. Fly <strong>straight between</strong> two close red balls to shatter both!
              </p>

              <div className="ss-demo-box" aria-label="Animated how to play demonstration: pass through the gap between two red spheres to shatter them">
                <svg viewBox="0 0 260 100" className="ss-demo-svg" aria-hidden="true">
                  <defs>
                    <radialGradient id="demoRed" cx="35%" cy="30%" r="65%">
                      <stop offset="0%" stopColor="#ffb37a" />
                      <stop offset="40%" stopColor="#ff4d1a" />
                      <stop offset="100%" stopColor="#7a1004" />
                    </radialGradient>
                  </defs>
                  {/* Cyan gap corridor beam */}
                  <g className="ss-anim-beam">
                    <line x1="100" y1="48" x2="160" y2="48" stroke="#22d3ee" strokeWidth="3.5" strokeDasharray="5 3" />
                    <path d="M130 62 V28 M124 34 L130 26 L136 34" fill="none" stroke="#67e8f9" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </g>

                  {/* Left & Right red hazard spheres bursting apart */}
                  <g className="ss-anim-left">
                    <circle cx="80" cy="48" r="21" fill="url(#demoRed)" />
                    <path d="M72 40 L81 49 L76 60 M81 49 L92 43" stroke="#ffd166" strokeWidth="2" fill="none" />
                  </g>
                  <g className="ss-anim-right">
                    <circle cx="180" cy="48" r="21" fill="url(#demoRed)" />
                    <path d="M172 40 L181 49 L176 60 M181 49 L192 43" stroke="#ffd166" strokeWidth="2" fill="none" />
                  </g>

                  {/* Crystal shatter shards & score callout on clear */}
                  <g className="ss-anim-boom">
                    <polygon points="56,30 68,36 52,44" fill="#ff7b24" />
                    <polygon points="52,58 64,62 56,72" fill="#ffd166" />
                    <polygon points="196,28 210,36 196,44" fill="#ff7b24" />
                    <polygon points="198,58 212,64 196,70" fill="#ffd166" />
                    <circle cx="130" cy="48" r="34" fill="none" stroke="#22d3ee" strokeWidth="2" opacity="0.7" />
                    <text x="130" y="16" textAnchor="middle" fill="#86ff70" fontSize="12" fontWeight="900">
                      BOOM! +400
                    </text>
                  </g>

                  {/* Moving player orb */}
                  <g className="ss-anim-orb">
                    <line x1="130" y1="54" x2="130" y2="82" stroke="#5bff38" strokeWidth="5" strokeLinecap="round" opacity="0.55" />
                    <circle cx="130" cy="52" r="10" fill="#5bff38" opacity="0.4" />
                    <circle cx="130" cy="52" r="7" fill="#ffffff" stroke="#5bff38" strokeWidth="2.5" />
                  </g>
                </svg>

                <div className="ss-diagram">
                  <div className="ss-diagram-item">
                    <span className="text-[#ff7b24]">1. Avoid Shell</span>
                  </div>
                  <div className="ss-diagram-item">
                    <span className="text-cyan-300">2. Cross Seam</span>
                  </div>
                  <div className="ss-diagram-item">
                    <span className="text-[#86ff70]">3. Shatter!</span>
                  </div>
                </div>
              </div>

              {hud.bestScore > 0 && (
                <div className="flex items-center justify-center gap-2 text-xs font-bold text-cyan-300">
                  <Trophy className="w-4 h-4 text-amber-300" />
                  <span>Personal Best: {hud.bestScore.toLocaleString()}</span>
                </div>
              )}

              <button type="button" className="ss-primary-btn" onClick={handlePlay}>
                <Play className="w-5 h-5 fill-current" />
                Play Now
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="ss-secondary-btn"
                  onClick={toggleSound}
                  aria-label="Toggle sound"
                >
                  {settings.sound ? (
                    <Volume2 className="w-4 h-4 text-cyan-400" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-slate-400" />
                  )}
                  <span>{settings.sound ? 'Sound On' : 'Muted'}</span>
                </button>
                <button
                  type="button"
                  className="ss-secondary-btn"
                  onClick={() => setShowSettings((v) => !v)}
                  aria-expanded={showSettings}
                >
                  <Settings2 className="w-4 h-4 text-cyan-400" />
                  <span>Comfort</span>
                </button>
              </div>

              {showSettings && (
                <div className="pt-1 border-t border-slate-800 flex flex-col gap-1 text-left">
                  <div className="ss-settings-row">
                    <span>Screen Shake</span>
                    <button
                      type="button"
                      className="ss-chip-btn"
                      data-active={settings.shake !== 'off'}
                      onClick={cycleShake}
                    >
                      {settings.shake.toUpperCase()}
                    </button>
                  </div>
                  <div className="ss-settings-row">
                    <span>Reduced Motion</span>
                    <button
                      type="button"
                      className="ss-chip-btn"
                      data-active={settings.reducedMotion}
                      onClick={toggleReducedMotion}
                    >
                      {settings.reducedMotion ? 'ON' : 'OFF'}
                    </button>
                  </div>
                  <div className="ss-settings-row">
                    <span>Touch Reticle Hint</span>
                    <button
                      type="button"
                      className="ss-chip-btn"
                      data-active={settings.joystickHint}
                      onClick={toggleJoystickHint}
                    >
                      {settings.joystickHint ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>
              )}

              <p className="ss-hint-bar m-0">
                Desktop: Mouse / WASD / Arrows · Mobile: Drag smoothly anywhere
              </p>
            </div>
          </div>
        )}

        {/* Pause Overlay */}
        {hud.mode === 'paused' && (
          <div className="ss-modal-layer">
            <div className="ss-card">
              <span className="ss-badge">Paused</span>
              <h2 className="ss-title" style={{ fontSize: '26px' }}>
                Catch Your Breath
              </h2>

              <button type="button" className="ss-primary-btn" onClick={handleResume}>
                <Play className="w-5 h-5 fill-current" />
                Resume
              </button>

              <button type="button" className="ss-secondary-btn" onClick={handlePlay}>
                <RotateCcw className="w-4 h-4" />
                Instant Restart
              </button>

              <div className="pt-1 border-t border-slate-800 flex flex-col gap-1 text-left">
                <div className="ss-settings-row">
                  <span>Sound Effects</span>
                  <button
                    type="button"
                    className="ss-chip-btn"
                    data-active={settings.sound}
                    onClick={toggleSound}
                  >
                    {settings.sound ? 'ON' : 'MUTED'}
                  </button>
                </div>
                <div className="ss-settings-row">
                  <span>Screen Shake</span>
                  <button
                    type="button"
                    className="ss-chip-btn"
                    data-active={settings.shake !== 'off'}
                    onClick={cycleShake}
                  >
                    {settings.shake.toUpperCase()}
                  </button>
                </div>
                <div className="ss-settings-row">
                  <span>Reduced Motion</span>
                  <button
                    type="button"
                    className="ss-chip-btn"
                    data-active={settings.reducedMotion}
                    onClick={toggleReducedMotion}
                  >
                    {settings.reducedMotion ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {hud.mode === 'gameover' && (
          <div className="ss-modal-layer">
            <div className="ss-card">
              {hud.isNewBest && (
                <span className="ss-badge">
                  <Trophy className="w-3.5 h-3.5 text-amber-300" />
                  New Personal Best!
                </span>
              )}
              <h2 className="ss-title" style={{ fontSize: '28px' }}>
                ORB SHATTERED
              </h2>

              <div className="ss-stat-grid">
                <div className="ss-stat-box">
                  <span className="ss-stat-k">Final Score</span>
                  <span className="ss-stat-v text-cyan-300">{hud.score.toLocaleString()}</span>
                </div>
                <div className="ss-stat-box">
                  <span className="ss-stat-k">Best</span>
                  <span className="ss-stat-v text-amber-300">{hud.bestScore.toLocaleString()}</span>
                </div>
                <div className="ss-stat-box">
                  <span className="ss-stat-k">Peak Combo</span>
                  <span className="ss-stat-v text-[#5bff38]">x{hud.peakCombo}</span>
                </div>
                <div className="ss-stat-box">
                  <span className="ss-stat-k">Max Chain</span>
                  <span className="ss-stat-v text-orange-300">
                    {hud.maxChain > 0 ? `x${hud.maxChain}` : `${hud.totalSnaps} Snaps`}
                  </span>
                </div>
              </div>

              <button type="button" className="ss-primary-btn" onClick={handlePlay}>
                <RotateCcw className="w-5 h-5" />
                Play Again
              </button>

              <a href="#game-details" className="ss-secondary-btn no-underline">
                How to Play &amp; Strategy Tips
              </a>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
