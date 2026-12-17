'use client';

import localFont from 'next/font/local';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Camera,
  Car,
  CheckCircle2,
  ChevronRight,
  Compass,
  Flag,
  Fuel,
  Gauge,
  GraduationCap,
  Lock,
  Mountain,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import GameHeader from '@/components/tappyard/GameHeader';
import { CHALLENGES, getAcademyChallenges } from '@/game/clutchmaster/challenges';
import { DEFAULT_PROGRESS, DEFAULT_SETTINGS } from '@/game/clutchmaster/config';
import type { ClutchMasterRuntime } from '@/game/clutchmaster/runtime';
import type {
  GameSettings,
  GraphicsQuality,
  HudSnapshot,
  PersistentProgress,
} from '@/game/clutchmaster/types';
import { getVehicleById, isVehicleUnlocked, VEHICLES } from '@/game/clutchmaster/vehicles';
import { trackGameRunEnd, trackGameRunStart } from '@/lib/analytics';
import {
  addRecentGameId,
  incrementGamePlayCount,
  setGameBestScore,
} from '@/lib/highScores';
import DriveControlsDeck from './DriveControlsDeck';
import InstrumentCluster from './InstrumentCluster';
import './ClutchMaster.css';

const barlowCondensed = localFont({
  src: [
    { path: '../../../public/fonts/BarlowCondensed-Bold.woff2', weight: '700', style: 'normal' },
    { path: '../../../public/fonts/BarlowCondensed-ExtraBold.woff2', weight: '800', style: 'normal' },
  ],
  display: 'swap',
  variable: '--font-barlow-condensed',
  fallback: ['system-ui', 'sans-serif'],
});

const rajdhani = localFont({
  src: [
    { path: '../../../public/fonts/Rajdhani-SemiBold.woff2', weight: '600', style: 'normal' },
    { path: '../../../public/fonts/Rajdhani-Bold.woff2', weight: '700', style: 'normal' },
  ],
  display: 'swap',
  variable: '--font-rajdhani',
  fallback: ['ui-monospace', 'monospace'],
});

type MenuSubView = 'home' | 'academy' | 'challenges' | 'garage' | 'settings';

export default function ClutchMasterClient() {
  const stageRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runtimeRef = useRef<ClutchMasterRuntime | null>(null);

  const [webglError, setWebglError] = useState('');
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [progress, setProgress] = useState<PersistentProgress>(DEFAULT_PROGRESS);
  const [menuTab, setMenuTab] = useState<MenuSubView>('home');
  const [pendingLaunchId, setPendingLaunchId] = useState<string | null>(null);
  const [showDetailedReport, setShowDetailedReport] = useState(true);
  const prevScreenRef = useRef<HudSnapshot['screen']>('menu');
  const pendingChallengeRef = useRef<string | null>(null);

  const activeSpec = useMemo(
    () => getVehicleById(hud?.selectedVehicleId || progress.selectedVehicleId),
    [hud?.selectedVehicleId, progress.selectedVehicleId]
  );

  const handleRunRecorded = useCallback((best: number) => {
    setGameBestScore('clutch-master', best);
    incrementGamePlayCount('clutch-master');
  }, []);

  const getRuntime = useCallback(() => runtimeRef.current, []);

  useEffect(() => {
    addRecentGameId('clutch-master');
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let alive = true;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      alive = false;
      runtimeRef.current?.dispose();
      runtimeRef.current = null;
      setWebglError('3D graphics context was interrupted. Reload or tap Retry to resume driving.');
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);

    // Yield one animation frame so SSR menu typography & controls paint cleanly before WebGL init.
    const rafId = window.requestAnimationFrame(() => {
      import('@/game/clutchmaster/runtime')
        .then(({ ClutchMasterRuntime }) => {
          if (!alive) return;
          const rt = new ClutchMasterRuntime({
            canvas,
            onHudUpdate: (nextHud) => setHud(nextHud),
            onSettingsUpdate: (nextSettings) => setSettings(nextSettings),
            onProgressUpdate: (nextProgress) => setProgress(nextProgress),
            onRunRecorded: handleRunRecorded,
          });
          runtimeRef.current = rt;
          if (pendingChallengeRef.current) {
            const queued = pendingChallengeRef.current;
            pendingChallengeRef.current = null;
            setPendingLaunchId(null);
            rt.startChallenge(queued);
          }
        })
        .catch(() => {
          if (!alive) return;
          setWebglError('WebGL is required for Clutch Master 3D graphics. Enable hardware acceleration and try again.');
        });
    });

    return () => {
      alive = false;
      window.cancelAnimationFrame(rafId);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      runtimeRef.current?.dispose();
      runtimeRef.current = null;
    };
  }, [handleRunRecorded]);

  useEffect(() => {
    if (!hud) return;
    const prev = prevScreenRef.current;
    prevScreenRef.current = hud.screen;
    if (prev !== 'playing' && prev !== 'paused' && hud.screen === 'playing') {
      trackGameRunStart('clutch-master', { challenge: hud.challengeId, mode: hud.mode });
    } else if (prev === 'playing' && hud.screen === 'results' && hud.results) {
      trackGameRunEnd('clutch-master', {
        challenge: hud.challengeId,
        score: hud.results.breakdown.finalScore,
        stalls: hud.results.stalls,
      });
    }
  }, [hud]);

  const handleToggleFullscreen = useCallback(() => {
    const el = stageRef.current;
    if (!el || typeof document === 'undefined') return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => { });
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => { });
    }
  }, []);

  const launchChallenge = useCallback((challengeId: string) => {
    setMenuTab('home');
    if (runtimeRef.current) {
      pendingChallengeRef.current = null;
      setPendingLaunchId(null);
      runtimeRef.current.startChallenge(challengeId);
    } else {
      pendingChallengeRef.current = challengeId;
      setPendingLaunchId(challengeId);
    }
  }, []);

  const nextRecommendedAcademyId = useMemo(() => {
    const lessons = getAcademyChallenges();
    const unfinished = lessons.find((l) => !progress.completedChallengeIds.includes(l.id));
    return unfinished ? unfinished.id : lessons[0].id;
  }, [progress.completedChallengeIds]);

  const nextChallengeId = useMemo(() => {
    if (!hud) return 'academy-1';
    const idx = CHALLENGES.findIndex((c) => c.id === hud.challengeId);
    if (idx < 0 || idx + 1 >= CHALLENGES.length) return CHALLENGES[0].id;
    return CHALLENGES[idx + 1].id;
  }, [hud]);

  const challengeListNonAcademy = useMemo(
    () => CHALLENGES.filter((c) => c.mode !== 'academy' && c.mode !== 'free-drive'),
    []
  );

  const toggleMute = () => {
    runtimeRef.current?.updateSettings({
      audio: { ...settings.audio, muted: !settings.audio.muted },
    });
  };

  return (
    <div className={`${barlowCondensed.variable} ${rajdhani.variable} flex flex-col w-full`}>
      <GameHeader
        title="Clutch Master"
        category="Arcade"
        gameId="clutch-master"
        onToggleFullscreen={handleToggleFullscreen}
        disableFullscreenShortcut
        rightActions={
          <button
            type="button"
            onClick={toggleMute}
            className="flex items-center justify-center lg:w-8 lg:h-8 w-7 h-7 rounded-full bg-slate-800/80 border border-slate-700/70 text-slate-300 hover:text-white transition"
            aria-label={settings.audio.muted ? 'Unmute audio' : 'Mute audio'}
          >
            {settings.audio.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        }
      />

      <main
        ref={stageRef}
        className="cm-stage"
        aria-label="Clutch Master 3D Manual Driving Simulator"
      >
        <div className="cm-viewport bg-gradient-to-b from-[#1a2b3c] via-[#131d29] to-[#0b0f14]">
          <canvas ref={canvasRef} className="cm-canvas" />

          {webglError && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0b0f14]/95 p-6 text-center">
              <div className="max-w-md rounded-2xl border border-red-500/40 bg-[#151c24] p-6">
                <p className="cm-font-display text-2xl font-bold text-white">3D Renderer Unavailable</p>
                <p className="mt-2 text-sm text-slate-300">{webglError}</p>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="mt-4 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-extrabold text-[#0b0f14]"
                >
                  Reload Simulator
                </button>
              </div>
            </div>
          )}

          {/* LIVE FEEDBACK TOAST */}
          {hud?.screen === 'playing' && hud.feedbackToast && (
            <div className="cm-toast-wrap" role="status" aria-live="polite">
              <div
                className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-extrabold tracking-wide shadow-xl border ${hud.feedbackToast.kind === 'positive'
                  ? 'bg-[#101821]/95 border-emerald-400/50 text-emerald-300'
                  : hud.feedbackToast.kind === 'danger'
                    ? 'bg-[#1c1014]/95 border-red-500/60 text-red-300'
                    : hud.feedbackToast.kind === 'warning'
                      ? 'bg-[#1b1710]/95 border-amber-400/60 text-amber-300'
                      : 'bg-[#101821]/95 border-sky-400/50 text-sky-300'
                  }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${hud.feedbackToast.kind === 'positive'
                    ? 'bg-emerald-400'
                    : hud.feedbackToast.kind === 'danger'
                      ? 'bg-red-500'
                      : hud.feedbackToast.kind === 'warning'
                        ? 'bg-amber-400'
                        : 'bg-sky-400'
                    }`}
                />
                <span className="cm-font-telemetry">
                  {hud.feedbackToast.label}
                  {hud.feedbackToast.points > 0 ? ` +${hud.feedbackToast.points}` : ''}
                </span>
              </div>
            </div>
          )}

          {/* UNMISTAKABLE CENTER PUSH-TO-START CTA WHEN ENGINE IS OFF OR STALLED */}
          {hud?.screen === 'playing' && !hud.engine.running && !hud.engine.cranking && (
            <div className="absolute bottom-14 sm:bottom-24 left-1/2 -translate-x-1/2 z-[15] pointer-events-auto">
              <button
                type="button"
                onClick={() => runtimeRef.current?.triggerIgnition()}
                className="cm-font-display inline-flex items-center gap-2 rounded-full border-2 border-amber-300 bg-[#0b0f14]/92 hover:bg-amber-400 hover:text-[#0b0f14] px-5 py-2 text-sm font-extrabold uppercase tracking-wider text-amber-300 shadow-xl shadow-amber-500/20 transition cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>
                  {hud.engine.stalled ? 'Engine Stalled — Tap to Restart (E)' : 'Push to Start Engine (E)'}
                </span>
              </button>
            </div>
          )}

          {/* INTERACTIVE LESSON 1 TUTORIAL BANNER & CONTEXTUAL STOPPED HINT */}
          {hud?.screen === 'playing' && hud.tutorial.active && (
            <div className="cm-tutorial-banner">
              <div className="min-w-0">
                <p className="cm-font-display text-sm font-extrabold uppercase tracking-wider text-amber-300">
                  {hud.tutorial.title}
                </p>
                <p className="text-xs text-slate-200 leading-snug mt-0.5">
                  {hud.tutorial.instruction}
                </p>
              </div>
              <button
                type="button"
                onClick={() => runtimeRef.current?.skipTutorial()}
                className="shrink-0 min-h-[28px] rounded-lg border border-slate-600/70 bg-slate-800/80 px-3 py-1 text-xs font-bold text-slate-300 hover:text-white"
              >
                Skip
              </button>
            </div>
          )}

          {hud?.screen === 'playing' &&
            !hud.tutorial.active &&
            Math.abs(hud.vehicle.speedKmh) < 1.8 &&
            (!hud.engine.running ||
              hud.vehicle.parkingBrake ||
              hud.transmission.gear === 'N' ||
              hud.elapsedS < 12) && (
              <div className="cm-tutorial-banner">
                <div className="min-w-0">
                  <p className="cm-font-display text-xs font-extrabold uppercase tracking-wider text-amber-300">
                    {!hud.engine.running
                      ? hud.engine.stalled
                        ? 'Engine Stalled'
                        : 'Engine Off'
                      : hud.vehicle.parkingBrake
                        ? 'Parking Brake On'
                        : hud.transmission.gear === 'N'
                          ? 'Transmission in Neutral'
                          : 'Ready to Drive'}
                  </p>
                  <p className="text-xs text-slate-200 leading-snug mt-0.5">
                    {!hud.engine.running
                      ? 'Press E or tap Start Ignition (Bottom Left) to fire up.'
                      : hud.vehicle.parkingBrake
                        ? 'Press Space or tap P-Brake to release.'
                        : hud.transmission.gear === 'N'
                          ? 'Press 1 or slide Shifter into 1st Gear.'
                          : hud.assistLevel === 'assisted'
                            ? 'Hold GAS (W / Up Arrow) to roll smoothly.'
                            : 'Apply light GAS (W), then ease CLUTCH through the BITE zone.'}
                  </p>
                </div>
                {!hud.engine.running ? (
                  <button
                    type="button"
                    onClick={() => runtimeRef.current?.triggerIgnition()}
                    className="shrink-0 min-h-[28px] rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1 text-xs font-extrabold uppercase text-[#0b0f14] cursor-pointer"
                  >
                    Start
                  </button>
                ) : hud.vehicle.parkingBrake ? (
                  <button
                    type="button"
                    onClick={() => runtimeRef.current?.toggleParkingBrake()}
                    className="shrink-0 min-h-[28px] rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1 text-xs font-extrabold uppercase text-[#0b0f14] cursor-pointer"
                  >
                    Release
                  </button>
                ) : hud.transmission.gear === 'N' ? (
                  <button
                    type="button"
                    onClick={() => runtimeRef.current?.requestGear(1)}
                    className="shrink-0 min-h-[28px] rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1 text-xs font-extrabold uppercase text-[#0b0f14] cursor-pointer"
                  >
                    Gear 1
                  </button>
                ) : null}
              </div>
            )}
        </div>

        {/* TOP GAMEPLAY HUD BAR */}
        {hud && hud.screen === 'playing' && (
          <div className="cm-hud-top">
            {/* Top-Left Camera / Pause / Assist Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                className="cm-pill-btn"
                onClick={() => runtimeRef.current?.cycleCamera()}
                title="Switch Camera (V)"
              >
                <Camera className="w-3.5 h-3.5 text-sky-400" />
                <span className="hidden sm:inline">{hud.cameraMode}</span>
              </button>
              <button
                type="button"
                className="cm-pill-btn"
                onClick={() => runtimeRef.current?.togglePause()}
                title="Pause (Esc)"
                aria-label="Pause simulation"
              >
                <Pause className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Pause</span>
              </button>
              <button
                type="button"
                className="cm-pill-btn"
                onClick={() =>
                  runtimeRef.current?.updateSettings({
                    assistLevel: hud.assistLevel === 'assisted' ? 'manual' : 'assisted',
                  })
                }
                title="Toggle Assisted Auto-Clutch vs Full Manual Clutch"
              >
                <SlidersHorizontal
                  className={`w-3.5 h-3.5 ${hud.assistLevel === 'assisted' ? 'text-amber-400' : 'text-sky-400'
                    }`}
                />
                <span className="sm:hidden">
                  {hud.assistLevel === 'assisted' ? 'Assist' : 'Manual'}
                </span>
                <span className="hidden sm:inline">
                  {hud.assistLevel === 'assisted' ? 'Assisted' : 'Manual'}
                </span>
              </button>
              <button
                type="button"
                className="cm-pill-btn hidden md:inline-flex"
                onClick={() =>
                  runtimeRef.current?.updateSettings({ laneAssist: !hud.laneAssist })
                }
                title="Toggle Lane Assist"
              >
                <Compass className="w-3.5 h-3.5 text-emerald-400" />
                <span>{hud.laneAssist ? 'Lane Assist' : 'Free Steer'}</span>
              </button>
            </div>

            {/* Top-Center Instrument Cluster */}
            <InstrumentCluster hud={hud} spec={activeSpec} />

            {/* Top-Right Visual Mission & Checkpoint Guide */}
            <div className="cm-challenge-box">
              <div className="flex items-center justify-between gap-2">
                <span className="cm-font-display text-xs font-extrabold uppercase tracking-wider text-amber-400 truncate">
                  {hud.challengeTitle}
                </span>
                <span className="cm-font-telemetry text-xs font-bold text-slate-200 shrink-0">
                  {Math.round(hud.remainingDistanceM)} m
                </span>
              </div>

              {/* Visual Step Pips + Progress Bar */}
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-1.5 flex-1 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-150"
                    style={{ width: `${Math.round(hud.progressRatio * 100)}%` }}
                  />
                </div>
                {hud.checkpointsTotal > 0 && (
                  <div
                    className="flex items-center gap-1 shrink-0"
                    aria-label={`Checkpoint ${Math.min(hud.checkpointsTotal, hud.checkpointsCleared + 1)} of ${hud.checkpointsTotal}`}
                  >
                    {Array.from({ length: Math.min(5, hud.checkpointsTotal) }).map((_, i) => (
                      <span
                        key={i}
                        className={`h-2 w-2 rounded-full ${
                          i < hud.checkpointsCleared
                            ? 'bg-emerald-400'
                            : i === hud.checkpointsCleared
                              ? 'bg-amber-400 ring-2 ring-amber-400/40'
                              : 'bg-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Plain-English Visual Action Pill */}
              <div className="mt-1.5 flex items-center justify-between gap-1.5 text-[10.5px]">
                {(() => {
                  const cp = hud.activeCheckpoint;
                  const spd = Math.abs(hud.vehicle.speedKmh);
                  if (cp?.mustReverse) {
                    return (
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-bold ${
                          cp.insideZone
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                            : 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                        }`}
                      >
                        {cp.insideZone ? '✓ Hold Still in Box!' : '↩ Shift R & Back Up'}
                      </span>
                    );
                  }
                  if (cp?.mustStop) {
                    return (
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-bold ${
                          cp.insideZone
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                        }`}
                      >
                        {cp.insideZone ? '✓ Hold Brake!' : '🛑 Brake & Stop Here'}
                      </span>
                    );
                  }
                  const minKmh = hud.currentSpeedZone?.minKmh ?? cp?.targetSpeedMinKmh;
                  const maxKmh = hud.currentSpeedZone?.maxKmh ?? cp?.targetSpeedMaxKmh;
                  if (minKmh !== undefined || maxKmh !== undefined) {
                    const tooFast = maxKmh !== undefined && spd > maxKmh;
                    const tooSlow = minKmh !== undefined && spd < minKmh;
                    return (
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-bold ${
                          tooFast
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                            : tooSlow
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                        }`}
                      >
                        {tooFast
                          ? `▼ Slow! (<${maxKmh})`
                          : tooSlow
                            ? `▲ Speed Up (${minKmh}+)`
                            : `✓ Good Speed!`}
                      </span>
                    );
                  }
                  return (
                    <span className="text-slate-300 truncate font-medium">
                      🏁 {hud.checkpointLabel}
                    </span>
                  );
                })()}

                {hud.fuelBudgetL !== undefined ? (
                  (() => {
                    const pctLeft = Math.max(
                      0,
                      Math.min(100, Math.round((1 - hud.engine.fuelUsedL / hud.fuelBudgetL) * 100)),
                    );
                    return (
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-300 shrink-0">
                        <Fuel className="w-3 h-3" />
                        <span className="w-10 h-1.5 rounded-full bg-slate-800 overflow-hidden inline-block">
                          <span
                            className={`block h-full ${
                              pctLeft > 40 ? 'bg-emerald-400' : pctLeft > 18 ? 'bg-amber-400' : 'bg-rose-500'
                            }`}
                            style={{ width: `${pctLeft}%` }}
                          />
                        </span>
                        <span className="cm-font-telemetry">{pctLeft}%</span>
                      </span>
                    );
                  })()
                ) : hud.vehicle.maxRollbackM > 0.05 ? (
                  <span className="cm-font-telemetry text-amber-300 shrink-0 font-bold">
                    ⬅ {hud.vehicle.maxRollbackM.toFixed(1)}m
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        )}

        {/* DRIVING CONTROLS DECK */}
        {hud && hud.screen === 'playing' && (
          <DriveControlsDeck hud={hud} spec={activeSpec} getRuntime={getRuntime} />
        )}

        {/* CINEMATIC FULL-SCREEN MAIN MENU */}
        {(!hud || hud.screen === 'menu') && (
          <div className="absolute inset-0 z-20 flex flex-col justify-between bg-gradient-to-r from-[#0b0f14]/90 via-[#0b0f14]/52 via-55% to-transparent p-5 sm:p-8 lg:p-11 overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-slate-700/80 bg-[#151c24]/90 px-3.5 py-1.5 text-xs font-semibold text-slate-300">
                <Award className="w-4 h-4 text-amber-400" />
                <span>Rank:</span>
                <strong className="text-white">{progress.rank}</strong>
                <span className="text-slate-500">·</span>
                <span className="cm-font-telemetry text-sky-300 font-bold">
                  {progress.completedChallengeIds.length} / {CHALLENGES.length - 1} Challenges
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#151c24]/90 border border-slate-700/70 px-3 py-1.5 text-xs font-semibold text-slate-300">
                  <Car className="w-3.5 h-3.5 text-amber-400" />
                  {activeSpec.name}
                </span>
                <button
                  type="button"
                  onClick={() => setMenuTab(menuTab === 'settings' ? 'home' : 'settings')}
                  className="cm-pill-btn"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Settings</span>
                </button>
              </div>
            </div>

            {menuTab === 'home' && (
              <div className="my-auto max-w-xl py-4">
                <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-300">
                  3D Manual Transmission Simulator
                </span>
                <h2 className="cm-font-display mt-3 text-4xl sm:text-6xl lg:text-7xl font-extrabold uppercase tracking-tight text-white leading-[0.95]">
                  CLUTCH MASTER
                </h2>
                <p className="mt-3 text-base sm:text-lg font-medium text-slate-200 max-w-md">
                  Feel the engine. Find the bite. Master every shift.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => launchChallenge('free-drive-1')}
                    className="cm-font-display inline-flex items-center gap-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 lg:px-7 px-5 py-3.5 text-xl font-extrabold uppercase tracking-wide text-[#0b0f14] shadow-lg shadow-amber-500/20 transition cursor-pointer"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    {pendingLaunchId === 'free-drive-1' ? 'LOADING ROAD…' : 'START DRIVING'}
                  </button>
                  <button
                    type="button"
                    onClick={() => launchChallenge(nextRecommendedAcademyId)}
                    className="cm-font-display inline-flex items-center gap-2 rounded-xl border border-slate-600/80 bg-[#151c24]/90 hover:bg-[#202a35] px-5 py-3.5 text-lg font-bold uppercase tracking-wide text-white transition cursor-pointer"
                  >
                    <GraduationCap className="w-4 h-4 text-sky-400" />
                    {pendingLaunchId === nextRecommendedAcademyId
                      ? 'Opening Lesson…'
                      : `Academy Lesson ${nextRecommendedAcademyId.replace('academy-', '')}`}
                  </button>
                </div>

                <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setMenuTab('academy')}
                    className="flex items-center justify-between rounded-xl border border-slate-700/80 bg-[#151c24]/90 hover:border-amber-400/60 p-3 text-left transition cursor-pointer"
                  >
                    <div>
                      <GraduationCap className="w-4 h-4 text-amber-400 mb-1" />
                      <p className="text-xs font-bold text-white">Driving Academy</p>
                      <p className="text-[11px] text-slate-400">8 Lessons</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setMenuTab('challenges')}
                    className="flex items-center justify-between rounded-xl border border-slate-700/80 bg-[#151c24]/90 hover:border-sky-400/60 p-3 text-left transition cursor-pointer"
                  >
                    <div>
                      <Mountain className="w-4 h-4 text-sky-400 mb-1" />
                      <p className="text-xs font-bold text-white">Challenges</p>
                      <p className="text-[11px] text-slate-400">Hills · Eco · Master</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setMenuTab('garage')}
                    className="flex items-center justify-between rounded-xl border border-slate-700/80 bg-[#151c24]/90 hover:border-emerald-400/60 p-3 text-left transition cursor-pointer"
                  >
                    <div>
                      <Car className="w-4 h-4 text-emerald-400 mb-1" />
                      <p className="text-xs font-bold text-white">Garage</p>
                      <p className="text-[11px] text-slate-400">{VEHICLES.length} Vehicles</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setMenuTab('settings')}
                    className="flex items-center justify-between rounded-xl border border-slate-700/80 bg-[#151c24]/90 hover:border-slate-500 p-3 text-left transition cursor-pointer"
                  >
                    <div>
                      <Settings2 className="w-4 h-4 text-slate-300 mb-1" />
                      <p className="text-xs font-bold text-white">Settings</p>
                      <p className="text-[11px] text-slate-400">Assists &amp; Audio</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  </button>
                </div>
              </div>
            )}

            {/* DRIVING ACADEMY PANEL */}
            {menuTab === 'academy' && (
              <div className="my-auto max-w-3xl rounded-2xl border border-slate-700/80 bg-[#151c24]/95 p-5 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="cm-font-display text-2xl font-extrabold uppercase text-white">
                      Driving Academy
                    </h2>
                    <p className="text-xs text-slate-400">
                      Hands-on manual transmission mastery from cold start to uphill precision
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMenuTab('home')}
                    className="cm-pill-btn"
                  >
                    Back
                  </button>
                </div>
                <div className="mt-4 grid sm:grid-cols-2 gap-2.5 max-h-[360px] overflow-y-auto pr-1">
                  {getAcademyChallenges().map((ch) => {
                    const done = progress.completedChallengeIds.includes(ch.id);
                    const best = progress.bestScoresByChallenge[ch.id] || 0;
                    const diffBadge =
                      ch.difficulty === 'hard'
                        ? { label: 'Pro', cls: 'bg-rose-500/15 text-rose-300 border-rose-400/35' }
                        : ch.difficulty === 'medium'
                          ? { label: 'Medium', cls: 'bg-amber-500/15 text-amber-300 border-amber-400/35' }
                          : { label: 'Easy', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35' };
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => launchChallenge(ch.id)}
                        className="flex flex-col justify-between gap-2 rounded-xl border border-slate-700/80 bg-[#0b0f14]/88 hover:border-amber-400/70 p-3 text-left transition cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                              <p className="text-xs font-bold text-white truncate">{ch.title}</p>
                            </div>
                            <p className="text-[11px] text-slate-300 mt-1 leading-snug">
                              {ch.kidSummary || ch.subtitle}
                            </p>
                          </div>
                          <div className="shrink-0 flex flex-col items-end gap-1">
                            <span className={`rounded-full border px-2 py-0.5 text-[9.5px] font-bold uppercase ${diffBadge.cls}`}>
                              {diffBadge.label}
                            </span>
                            {best > 0 ? (
                              <span className="cm-font-telemetry text-[11px] font-bold text-amber-300">
                                {best}/100
                              </span>
                            ) : (
                              <span className="text-[10.5px] font-bold text-sky-400">Drive →</span>
                            )}
                          </div>
                        </div>

                        {ch.visualSteps && ch.visualSteps.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-slate-800/80">
                            {ch.visualSteps.map((step, i) => (
                              <span
                                key={step}
                                className="inline-flex items-center gap-1 rounded-md bg-[#151c24] border border-slate-700/70 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200"
                              >
                                <span className="text-amber-400 font-bold">{i + 1}.</span>
                                {step}
                              </span>
                            ))}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* CHALLENGES PANEL (Hill Start, Precision, Eco, Master) */}
            {menuTab === 'challenges' && (
              <div className="my-auto max-w-3xl rounded-2xl border border-slate-700/80 bg-[#151c24]/95 p-5 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="cm-font-display text-2xl font-extrabold uppercase text-white">
                      Skill Challenges
                    </h2>
                    <p className="text-xs text-slate-400">
                      Steep hill starts, speed corridors, eco fuel runs &amp; the Master Circuit
                    </p>
                  </div>
                  <button type="button" onClick={() => setMenuTab('home')} className="cm-pill-btn">
                    Back
                  </button>
                </div>
                <div className="mt-4 grid sm:grid-cols-2 gap-3 max-h-[380px] overflow-y-auto pr-1">
                  {challengeListNonAcademy.map((ch) => {
                    const best = progress.bestScoresByChallenge[ch.id] || 0;
                    const rb = progress.bestRollbackByChallenge[ch.id];
                    const ModeIcon =
                      ch.mode === 'hill-start'
                        ? Mountain
                        : ch.mode === 'precision'
                          ? Gauge
                          : ch.mode === 'eco'
                            ? Fuel
                            : Flag;
                    const diffBadge =
                      ch.difficulty === 'hard'
                        ? { label: 'Pro', cls: 'bg-rose-500/15 text-rose-300 border-rose-400/35' }
                        : { label: 'Medium', cls: 'bg-amber-500/15 text-amber-300 border-amber-400/35' };
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => launchChallenge(ch.id)}
                        className="rounded-xl border border-slate-700/80 bg-[#0b0f14]/88 hover:border-amber-400/75 p-3.5 text-left transition cursor-pointer flex flex-col justify-between gap-2.5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-amber-400">
                              <ModeIcon className="w-3.5 h-3.5" />
                              {ch.mode.replace('-', ' ')}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className={`rounded-full border px-2 py-0.5 text-[9.5px] font-bold uppercase ${diffBadge.cls}`}>
                                {diffBadge.label}
                              </span>
                              {best > 0 && (
                                <span className="cm-font-telemetry text-xs font-bold text-emerald-400">
                                  {best}/100
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="text-sm font-bold text-white mt-1.5">{ch.title}</p>
                          <p className="text-xs text-slate-300 mt-1 leading-snug">
                            {ch.kidSummary || ch.objectiveText}
                          </p>
                          {ch.visualSteps && ch.visualSteps.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap items-center gap-1">
                              {ch.visualSteps.map((step, i) => (
                                <span
                                  key={step}
                                  className="inline-flex items-center gap-1 rounded-md bg-[#151c24] border border-slate-700/70 px-2 py-0.5 text-[10px] font-semibold text-slate-200"
                                >
                                  <span className="text-sky-400 font-bold">{i + 1}.</span>
                                  {step}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800 pt-2">
                          <span>
                            {rb !== undefined ? `Best Rollback: ${rb}m` : ch.subtitle}
                          </span>
                          <span className="font-bold text-sky-400">Drive →</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* GARAGE PANEL */}
            {menuTab === 'garage' && (
              <div className="my-auto max-w-3xl rounded-2xl border border-slate-700/80 bg-[#151c24]/95 p-5 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="cm-font-display text-2xl font-extrabold uppercase text-white">
                      Vehicle Garage
                    </h2>
                    <p className="text-xs text-slate-400">
                      Distinct torque curves, mass, ratios &amp; clutch bite behavior unlocked purely by skill
                    </p>
                  </div>
                  <button type="button" onClick={() => setMenuTab('home')} className="cm-pill-btn">
                    Back
                  </button>
                </div>
                <div className="mt-4 grid sm:grid-cols-3 gap-3">
                  {VEHICLES.map((v) => {
                    const unlocked = isVehicleUnlocked(v, progress);
                    const selected = activeSpec.id === v.id;
                    return (
                      <div
                        key={v.id}
                        className={`rounded-xl border p-4 flex flex-col justify-between ${selected
                          ? 'border-amber-400 bg-amber-400/5'
                          : 'border-slate-700/80 bg-[#0b0f14]/85'
                          }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span
                              className="w-5 h-5 rounded-full border border-white/25"
                              style={{ background: v.bodyColorHex }}
                            />
                            {!unlocked && <Lock className="w-4 h-4 text-slate-500" />}
                          </div>
                          <p className="mt-2 text-sm font-bold text-white">{v.name}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">{v.subtitle}</p>
                          <dl className="mt-3 space-y-1 text-[11px] text-slate-300">
                            <div className="flex justify-between">
                              <dt className="text-slate-500">Mass</dt>
                              <dd className="cm-font-telemetry font-bold">{v.massKg} kg</dd>
                            </div>
                            <div className="flex justify-between">
                              <dt className="text-slate-500">Peak Torque</dt>
                              <dd className="cm-font-telemetry font-bold">{v.peakTorqueNm} Nm</dd>
                            </div>
                            <div className="flex justify-between">
                              <dt className="text-slate-500">Redline</dt>
                              <dd className="cm-font-telemetry font-bold">{v.redlineRpm} RPM</dd>
                            </div>
                          </dl>
                        </div>
                        <button
                          type="button"
                          disabled={!unlocked}
                          onClick={() => runtimeRef.current?.selectVehicle(v.id)}
                          className={`mt-4 w-full rounded-lg py-2 text-xs font-bold uppercase tracking-wider transition ${!unlocked
                            ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            : selected
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                              : 'bg-amber-400 text-[#0b0f14] hover:bg-amber-300 cursor-pointer'
                            }`}
                        >
                          {!unlocked
                            ? v.unlockRequirement?.label
                            : selected
                              ? 'Selected'
                              : 'Select Vehicle'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* SETTINGS PANEL */}
            {menuTab === 'settings' && (
              <div className="my-auto max-w-xl rounded-2xl border border-slate-700/80 bg-[#151c24]/95 p-5 shadow-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h2 className="cm-font-display text-2xl font-extrabold uppercase text-white">
                    Simulator Settings
                  </h2>
                  <button type="button" onClick={() => setMenuTab('home')} className="cm-pill-btn">
                    Back
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="font-bold text-slate-300 mb-1.5">Transmission Assist</p>
                    <div className="flex gap-1.5">
                      {(['assisted', 'manual'] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => runtimeRef.current?.updateSettings({ assistLevel: lvl })}
                          className={`flex-1 py-2 rounded-lg font-bold uppercase border cursor-pointer ${settings.assistLevel === lvl
                            ? 'bg-amber-400 text-[#0b0f14] border-amber-300'
                            : 'bg-[#0b0f14] text-slate-300 border-slate-700'
                            }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="font-bold text-slate-300 mb-1.5">Steering Mode</p>
                    <button
                      type="button"
                      onClick={() =>
                        runtimeRef.current?.updateSettings({ laneAssist: !settings.laneAssist })
                      }
                      className={`w-full py-2 rounded-lg font-bold uppercase border cursor-pointer ${settings.laneAssist
                        ? 'bg-sky-400/20 text-sky-300 border-sky-400/50'
                        : 'bg-[#0b0f14] text-slate-300 border-slate-700'
                        }`}
                    >
                      {settings.laneAssist ? 'Lane Assist ON' : 'Full Manual Steer'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => runtimeRef.current?.updateSettings({ graphicsQuality: q })}
                      className={`py-2 rounded-lg font-bold uppercase border cursor-pointer ${settings.graphicsQuality === q
                        ? 'bg-amber-400 text-[#0b0f14] border-amber-300'
                        : 'bg-[#0b0f14] text-slate-300 border-slate-700'
                        }`}
                    >
                      Graphics: {q}
                    </button>
                  ))}
                </div>

                <div className="space-y-2 text-xs">
                  <label className="flex items-center justify-between gap-4">
                    <span className="text-slate-300 font-semibold">Engine Volume</span>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={settings.audio.engineVolume}
                      onChange={(e) =>
                        runtimeRef.current?.updateSettings({
                          audio: { ...settings.audio, engineVolume: parseFloat(e.target.value) },
                        })
                      }
                      className="w-40 accent-amber-400"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-4">
                    <span className="text-slate-300 font-semibold">Road &amp; Wind Volume</span>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={settings.audio.environmentVolume}
                      onChange={(e) =>
                        runtimeRef.current?.updateSettings({
                          audio: {
                            ...settings.audio,
                            environmentVolume: parseFloat(e.target.value),
                          },
                        })
                      }
                      className="w-40 accent-sky-400"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-4">
                    <span className="text-slate-300 font-semibold">Reduced Motion</span>
                    <input
                      type="checkbox"
                      checked={settings.reducedMotion}
                      onChange={(e) =>
                        runtimeRef.current?.updateSettings({ reducedMotion: e.target.checked })
                      }
                      className="w-4 h-4 accent-amber-400"
                    />
                  </label>
                </div>
              </div>
            )}

            <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>Keys: W/S Pedals · C Clutch · 1-5/N/R Gears · E Ignition · Space P-Brake · V Cam</span>
            </div>
          </div>
        )}

        {/* PAUSE MODAL */}
        {hud && hud.screen === 'paused' && (
          <div className="absolute inset-0 z-25 flex items-center justify-center bg-[#0b0f14]/82 p-5">
            <div className="w-full max-w-sm rounded-2xl border border-slate-700/80 bg-[#151c24] lg:p-6 p-4 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="cm-font-display text-3xl font-extrabold uppercase text-white">
                  Paused
                </h2>
                <span className="text-xs font-semibold text-slate-400">{hud.challengeTitle}</span>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => runtimeRef.current?.togglePause()}
                  className="w-full rounded-xl bg-amber-400 hover:bg-amber-300 py-3 text-sm font-extrabold uppercase text-[#0b0f14] cursor-pointer"
                >
                  Resume Driving
                </button>
                <button
                  type="button"
                  onClick={() => runtimeRef.current?.restartChallenge()}
                  className="w-full rounded-xl border border-slate-700 bg-[#202a35] hover:bg-slate-700 py-2.5 text-sm font-bold text-white cursor-pointer"
                >
                  Restart Challenge
                </button>
                {hud.mode === 'free-drive' && (
                  <button
                    type="button"
                    onClick={() => runtimeRef.current?.finishFreeDrive()}
                    className="w-full rounded-xl border border-emerald-500/40 bg-emerald-500/15 py-2.5 text-sm font-bold text-emerald-300 cursor-pointer"
                  >
                    Finish &amp; View Driving Report
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => runtimeRef.current?.updateSettings({ laneAssist: !settings.laneAssist })}
                  className="w-full rounded-xl border border-slate-700 bg-[#0b0f14] py-2.5 text-xs font-bold text-slate-300 cursor-pointer"
                >
                  Steering: {settings.laneAssist ? 'Lane Assist ON' : 'Full Manual Steering'}
                </button>
                <button
                  type="button"
                  onClick={() => runtimeRef.current?.returnToMenu()}
                  className="w-full rounded-xl border border-slate-700/80 py-2.5 text-xs font-bold uppercase text-slate-400 hover:text-white cursor-pointer"
                >
                  Main Menu
                </button>
              </div>
            </div>
          </div>
        )}

        {/* RESULTS TELEMETRY REPORT */}
        {hud && hud.screen === 'results' && hud.results && (
          <div className="absolute inset-0 z-25 flex items-center justify-center bg-[#0b0f14]/88 p-4 overflow-y-auto">
            <div className="w-full max-w-lg rounded-2xl border border-slate-700/85 bg-[#151c24] p-5 sm:p-6 shadow-2xl space-y-4">
              <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-amber-400">
                    <Flag className="w-3.5 h-3.5" />
                    {hud.results.breakdown.passed ? 'Challenge Complete' : 'Needs Practice'}
                  </span>
                  <h2 className="cm-font-display text-2xl sm:text-3xl font-extrabold uppercase text-white mt-0.5">
                    {hud.challengeTitle}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Rank: <strong className="text-white">{progress.rank}</strong>
                    {hud.results.isNewBest && (
                      <span className="ml-2 text-emerald-400 font-bold">· NEW PERSONAL BEST!</span>
                    )}
                  </p>
                </div>

                <div className="flex flex-col items-center rounded-xl border border-amber-400/45 bg-[#0b0f14] px-4 py-2 shrink-0">
                  <span className="cm-font-telemetry text-3xl font-extrabold text-amber-400 leading-none">
                    {hud.results.breakdown.finalScore}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-0.5">
                    Grade {hud.results.breakdown.grade}
                  </span>
                </div>
              </div>

              {hud.results.unlockedVehicleName && (
                <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-bold text-emerald-300 flex items-center gap-2">
                  <Car className="w-4 h-4 shrink-0" />
                  <span>Unlocked New Garage Vehicle: {hud.results.unlockedVehicleName}!</span>
                </div>
              )}

              {showDetailedReport && (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      { label: 'Clutch Control', val: hud.results.breakdown.clutchControl },
                      { label: 'Gear Shifting', val: hud.results.breakdown.gearShifting },
                      { label: 'Smoothness', val: hud.results.breakdown.drivingSmoothness },
                      { label: 'Efficiency', val: hud.results.breakdown.efficiency },
                    ].map((row) => (
                      <div key={row.label} className="rounded-xl bg-[#0b0f14]/80 border border-slate-800 p-2.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-400 font-semibold">{row.label}</span>
                          <span className="cm-font-telemetry font-bold text-white">{row.val}</span>
                        </div>
                        <div className="mt-1.5 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400"
                            style={{ width: `${row.val}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-center rounded-xl bg-[#0b0f14]/70 border border-slate-800 p-2.5 text-xs">
                    <div>
                      <p className="text-[10px] uppercase text-slate-500">Time</p>
                      <p className="cm-font-telemetry font-bold text-white">
                        {hud.results.elapsedS.toFixed(1)}s
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-slate-500">Stalls</p>
                      <p className="cm-font-telemetry font-bold text-white">{hud.results.stalls}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-slate-500">Max Rollback</p>
                      <p className="cm-font-telemetry font-bold text-white">
                        {hud.results.maxRollbackM.toFixed(2)}m
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-slate-500">Shifts</p>
                      <p className="cm-font-telemetry font-bold text-white">{hud.results.shiftCount}</p>
                    </div>
                  </div>
                </>
              )}

              <div className="rounded-xl border border-sky-400/25 bg-sky-500/5 p-3 text-xs text-slate-200 leading-relaxed">
                <strong className="text-sky-300 uppercase tracking-wider text-[10px] block mb-0.5">
                  Telemetry Coach Note (Entertainment Simulation)
                </strong>
                {hud.results.breakdown.tip}
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => runtimeRef.current?.restartChallenge()}
                  className="cm-font-display flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 py-3 px-4 text-lg font-extrabold uppercase text-[#0b0f14] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  DRIVE AGAIN
                </button>
                <button
                  type="button"
                  onClick={() => launchChallenge(nextChallengeId)}
                  className="cm-font-display flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#202a35] hover:bg-slate-700 border border-slate-600 py-3 px-4 text-lg font-bold uppercase text-white cursor-pointer"
                >
                  <span>NEXT CHALLENGE</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {hud.challengeId !== 'free-drive-1' && (
                <button
                  type="button"
                  onClick={() => runtimeRef.current?.continueFreeDrive()}
                  className="cm-font-display w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/50 py-2.5 px-4 text-base font-extrabold uppercase text-emerald-200 cursor-pointer"
                >
                  <Mountain className="w-4 h-4 text-emerald-300" />
                  KEEP DRIVING (FREE ROAM)
                </button>
              )}

              <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
                <button
                  type="button"
                  onClick={() => setShowDetailedReport((v) => !v)}
                  className="hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Gauge className="w-3.5 h-3.5" />
                  {showDetailedReport ? 'Hide Telemetry Breakdown' : 'View Driving Report'}
                </button>
                <button
                  type="button"
                  onClick={() => runtimeRef.current?.returnToMenu()}
                  className="hover:text-white font-semibold cursor-pointer"
                >
                  Main Menu
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
