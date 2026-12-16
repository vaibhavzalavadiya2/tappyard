'use client';

import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { Power, ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import type { ClutchMasterRuntime } from '@/game/clutchmaster/runtime';
import type { Gear, HudSnapshot, VehicleSpec } from '@/game/clutchmaster/types';

interface DriveControlsDeckProps {
  hud: HudSnapshot;
  spec: VehicleSpec;
  getRuntime: () => ClutchMasterRuntime | null;
}

const H_SLOTS: { gear: Gear; xPct: number; yPct: number; label: string }[] = [
  { gear: 1, xPct: 20, yPct: 20, label: '1' },
  { gear: 3, xPct: 50, yPct: 20, label: '3' },
  { gear: 5, xPct: 80, yPct: 20, label: '5' },
  { gear: 'N', xPct: 50, yPct: 50, label: 'N' },
  { gear: 2, xPct: 20, yPct: 80, label: '2' },
  { gear: 4, xPct: 50, yPct: 80, label: '4' },
  { gear: 'R', xPct: 80, yPct: 80, label: 'R' },
];

export default function DriveControlsDeck({ hud, spec, getRuntime }: DriveControlsDeckProps) {
  const clutchTrackRef = useRef<HTMLDivElement>(null);
  const brakeTrackRef = useRef<HTMLDivElement>(null);
  const gasTrackRef = useRef<HTMLDivElement>(null);
  const shifterRef = useRef<HTMLDivElement>(null);

  const clutchPointerId = useRef<number | null>(null);
  const brakePointerId = useRef<number | null>(null);
  const gasPointerId = useRef<number | null>(null);
  const shifterPointerId = useRef<number | null>(null);
  const steerLeftPtr = useRef<number | null>(null);
  const steerRightPtr = useRef<number | null>(null);
  const brakeDownY = useRef<number>(0);
  const gasDownY = useRef<number>(0);
  const brakeDragged = useRef<boolean>(false);
  const gasDragged = useRef<boolean>(false);

  const tutorialTarget = hud.tutorial.active ? hud.tutorial.highlightControl : 'none';

  const ratioFromVerticalTrack = (el: HTMLDivElement | null, clientY: number): number => {
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    if (rect.height <= 1) return 0;
    // Top = 0 (released), Bottom = 1 (fully depressed)
    return Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
  };

  // ---- CLUTCH ANALOG SLIDER (Left Thumb) ----
  const onClutchDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    clutchPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const val = ratioFromVerticalTrack(clutchTrackRef.current, e.clientY);
    getRuntime()?.setAnalogClutch(val);
  };

  const onClutchMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (clutchPointerId.current !== e.pointerId) return;
    const val = ratioFromVerticalTrack(clutchTrackRef.current, e.clientY);
    getRuntime()?.setAnalogClutch(val);
  };

  const onClutchUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (clutchPointerId.current !== e.pointerId) return;
    clutchPointerId.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const val = ratioFromVerticalTrack(clutchTrackRef.current, e.clientY);
    // Keep held down if intentionally parked at shift floor (>= 0.65) or poised inside bite point so single-pointer
    // mouse users & single-thumb users can reach the shifter cleanly; release upward past bite (< 0.28) returns smoothly to 0.
    if (val < 0.28) {
      getRuntime()?.setAnalogClutch(null);
    }
  };

  // ---- SPRING-RETURN PEDALS (BRAKE & GAS) ----
  // Clicking or holding anywhere on the pedal delivers instant 82% punchy actuation;
  // sliding up/down past 6px unlocks full continuous 15%–100% analog feathering!
  const onBrakeDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    brakePointerId.current = e.pointerId;
    brakeDownY.current = e.clientY;
    brakeDragged.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = ratioFromVerticalTrack(brakeTrackRef.current, e.clientY);
    getRuntime()?.setAnalogBrake(Math.max(0.82, r));
  };

  const onBrakeMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (brakePointerId.current !== e.pointerId) return;
    const dy = e.clientY - brakeDownY.current;
    if (!brakeDragged.current && Math.abs(dy) < 7) return;
    brakeDragged.current = true;
    getRuntime()?.setAnalogBrake(Math.min(1, Math.max(0.15, 0.82 + dy / 70)));
  };

  const onBrakeUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (brakePointerId.current !== e.pointerId) return;
    brakePointerId.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    getRuntime()?.setAnalogBrake(0);
  };

  const onGasDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    gasPointerId.current = e.pointerId;
    gasDownY.current = e.clientY;
    gasDragged.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = ratioFromVerticalTrack(gasTrackRef.current, e.clientY);
    getRuntime()?.setAnalogThrottle(Math.max(0.82, r));
  };

  const onGasMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (gasPointerId.current !== e.pointerId) return;
    const dy = e.clientY - gasDownY.current;
    if (!gasDragged.current && Math.abs(dy) < 7) return;
    gasDragged.current = true;
    getRuntime()?.setAnalogThrottle(Math.min(1, Math.max(0.15, 0.82 + dy / 70)));
  };

  const onGasUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (gasPointerId.current !== e.pointerId) return;
    gasPointerId.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    getRuntime()?.setAnalogThrottle(0);
  };

  // ---- INTERACTIVE H-PATTERN SHIFTER ----
  const resolveGearFromGatePoint = (clientX: number, clientY: number): Gear | null => {
    const el = shifterRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const nx = (clientX - rect.left) / Math.max(1, rect.width);
    const ny = (clientY - rect.top) / Math.max(1, rect.height);

    if (ny >= 0.37 && ny <= 0.63) return 'N';
    if (ny < 0.37) {
      if (nx < 0.35) return 1;
      if (nx < 0.65) return 3;
      return 5;
    }
    if (nx < 0.35) return 2;
    if (nx < 0.65) return 4;
    return 'R';
  };

  const onShifterDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    shifterPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const g = resolveGearFromGatePoint(e.clientX, e.clientY);
    if (g !== null && g !== hud.transmission.targetGear) {
      getRuntime()?.requestGear(g);
    }
  };

  const onShifterMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (shifterPointerId.current !== e.pointerId) return;
    const g = resolveGearFromGatePoint(e.clientX, e.clientY);
    if (g !== null && g !== hud.transmission.targetGear) {
      getRuntime()?.requestGear(g);
    }
  };

  const onShifterUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (shifterPointerId.current !== e.pointerId) return;
    shifterPointerId.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const activeGear = hud.transmission.targetGear;

  const biteTopPct = spec.biteZoneLow * 100;
  const biteHeightPct = (spec.biteZoneHigh - spec.biteZoneLow) * 100;
  const clutchPct = Math.round(hud.controls.clutch * 100);
  const gasPct = Math.round(hud.controls.throttle * 100);
  const brakePct = Math.round(hud.controls.brake * 100);

  return (
    <div className="cm-controls-layer" aria-label="Vehicle driving controls">
      {/* BOTTOM-LEFT: Analog Clutch Slider + Quick Action Switches + Optional Touch Steering */}
      <div className="cm-wing-left">
        <div
          className="cm-pedal-panel"
          data-highlight={
            tutorialTarget === 'clutch' || tutorialTarget === 'bite' ? 'true' : 'false'
          }
          onPointerDown={onClutchDown}
          onPointerMove={onClutchMove}
          onPointerUp={onClutchUp}
          onPointerCancel={onClutchUp}
          role="slider"
          aria-label="Clutch pedal"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={clutchPct}
        >
          <span className="cm-pedal-label text-amber-300">CLUTCH</span>
          <div ref={clutchTrackRef} className="cm-pedal-groove">
            <div
              className="cm-bite-band"
              style={{
                top: `${biteTopPct}%`,
                height: `${biteHeightPct}%`,
                background: hud.clutch.inBiteZone ? 'rgba(245, 158, 11, 0.55)' : undefined,
                boxShadow: hud.clutch.inBiteZone ? '0 0 12px rgba(255, 181, 71, 0.65)' : undefined,
              }}
              title="Bite Zone"
            >
              <span className="block text-center text-[7px] font-black tracking-tighter text-amber-200/90 mt-2">
                BITE
              </span>
            </div>
            <div
              className="cm-pedal-fill"
              style={{
                height: `${clutchPct}%`,
                background: hud.clutch.inBiteZone
                  ? 'linear-gradient(0deg, rgba(245,158,11,0.92), rgba(255,181,71,0.52))'
                  : 'linear-gradient(0deg, rgba(56,189,248,0.58), rgba(56,189,248,0.2))',
              }}
            />
            <div className="cm-pedal-plate" style={{ top: `${Math.max(12, Math.min(88, 12 + clutchPct * 0.76))}%` }}>
              <span />
              <span />
            </div>
          </div>
          <span className="cm-font-telemetry mt-1 text-[10px] font-bold text-amber-200">
            {hud.clutch.inBiteZone ? 'BITE!' : clutchPct >= 65 ? 'PRESSED' : 'LOCKED'}
          </span>
        </div>

        {/* Utility & Steering Stack */}
        <div className="cm-utility-stack">
          <button
            type="button"
            className="cm-action-tile cm-utility-btn-ignition"
            data-running={hud.engine.running ? 'true' : 'false'}
            data-highlight={tutorialTarget === 'ignition' ? 'true' : 'false'}
            onClick={() => getRuntime()?.triggerIgnition()}
            aria-label="Start or stop engine"
          >
            <Power className="w-3.5 h-3.5 shrink-0" />
            <span>{hud.engine.running ? 'STOP' : 'START'}</span>
          </button>

          <button
            type="button"
            className="cm-action-tile cm-utility-btn-pbrake"
            data-active={hud.vehicle.parkingBrake ? 'true' : 'false'}
            onClick={() => getRuntime()?.toggleParkingBrake()}
            aria-label="Toggle parking brake"
          >
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>{hud.vehicle.parkingBrake ? 'P-BRAKE ON' : 'P-BRAKE'}</span>
          </button>

          {!hud.laneAssist && (
            <div className="cm-steer-pair flex gap-1.5">
              <button
                type="button"
                className="cm-action-tile cm-steer-btn cm-steer-left"
                onPointerDown={(e) => {
                  e.preventDefault();
                  steerLeftPtr.current = e.pointerId;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  getRuntime()?.setAnalogSteer(-1);
                }}
                onPointerUp={(e) => {
                  if (steerLeftPtr.current === e.pointerId) {
                    steerLeftPtr.current = null;
                    getRuntime()?.setAnalogSteer(0);
                  }
                }}
                onPointerCancel={() => {
                  steerLeftPtr.current = null;
                  getRuntime()?.setAnalogSteer(0);
                }}
                aria-label="Steer left"
              >
                <ChevronLeft className="w-4 h-4 shrink-0" />
              </button>
              <button
                type="button"
                className="cm-action-tile cm-steer-btn cm-steer-right"
                onPointerDown={(e) => {
                  e.preventDefault();
                  steerRightPtr.current = e.pointerId;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  getRuntime()?.setAnalogSteer(1);
                }}
                onPointerUp={(e) => {
                  if (steerRightPtr.current === e.pointerId) {
                    steerRightPtr.current = null;
                    getRuntime()?.setAnalogSteer(0);
                  }
                }}
                onPointerCancel={() => {
                  steerRightPtr.current = null;
                  getRuntime()?.setAnalogSteer(0);
                }}
                aria-label="Steer right"
              >
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM-RIGHT: H-Pattern Gearbox + Analog Brake & Gas Pedals */}
      <div className="cm-wing-right">
        {/* Interactive H-Pattern Transmission Gate */}
        <div
          className="cm-shifter-panel"
          data-highlight={tutorialTarget === 'gear1' ? 'true' : 'false'}
        >
          <div className="flex items-center justify-between gap-1 mb-1">
            <button
              type="button"
              onClick={() => getRuntime()?.stepSequentialShift(-1)}
              className="min-w-[28px] min-h-[26px] inline-flex items-center justify-center rounded bg-slate-800 hover:bg-slate-700 border border-slate-600/80 text-[10px] font-black text-slate-200 leading-none cursor-pointer"
              aria-label="Shift down"
              title="Shift Down"
            >
              ▼
            </button>
            <span className="cm-font-telemetry text-[10px] font-bold text-amber-300 whitespace-nowrap">
              {activeGear === 'N' ? 'NEUT' : activeGear === 'R' ? 'REV' : `GEAR ${activeGear}`}
            </span>
            <button
              type="button"
              onClick={() => getRuntime()?.stepSequentialShift(1)}
              className="min-w-[28px] min-h-[26px] inline-flex items-center justify-center rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/60 text-[10px] font-black text-amber-300 leading-none cursor-pointer"
              aria-label="Shift up"
              title="Shift Up"
            >
              ▲
            </button>
          </div>

          <div
            ref={shifterRef}
            className="relative flex-1 w-full cursor-pointer select-none"
            onPointerDown={onShifterDown}
            onPointerMove={onShifterMove}
            onPointerUp={onShifterUp}
            onPointerCancel={onShifterUp}
            role="group"
            aria-label="H-pattern manual gear shifter"
          >
            {/* H-gate Channel SVG */}
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              <g stroke="#334155" strokeWidth="5.5" strokeLinecap="round">
                <line x1="20" y1="18" x2="20" y2="82" />
                <line x1="50" y1="18" x2="50" y2="82" />
                <line x1="80" y1="18" x2="80" y2="82" />
                <line x1="20" y1="50" x2="80" y2="50" />
              </g>
            </svg>

            {/* Gate Labels */}
            {H_SLOTS.map((slot) => {
              const isSelected = activeGear === slot.gear;
              return (
                <div
                  key={String(slot.gear)}
                  className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center"
                  style={{ left: `${slot.xPct}%`, top: `${slot.yPct}%` }}
                >
                  {isSelected ? (
                    <div
                      className={`w-7 h-7 rounded-full border-2 flex items-center justify-center shadow-lg transition-all ${
                        slot.gear === 'R'
                          ? 'bg-sky-400 border-white text-[#071018]'
                          : 'bg-amber-400 border-white text-[#0b0f14]'
                      }`}
                    >
                      <span className="cm-font-telemetry text-xs font-extrabold leading-none">
                        {slot.label}
                      </span>
                    </div>
                  ) : (
                    <span
                      className={`cm-font-telemetry text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#0b0f14]/85 ${
                        (slot.gear === 1 && tutorialTarget === 'gear1') ||
                        (hud.assistLevel === 'assisted' &&
                          hud.engine.running &&
                          slot.gear === hud.transmission.recommendedGear &&
                          slot.gear !== 'N' &&
                          !(slot.gear === 'R' && Math.abs(hud.vehicle.speedKmh) < 2))
                          ? 'text-emerald-300 ring-1 ring-emerald-400/90'
                          : slot.gear === 'R'
                          ? 'text-sky-300'
                          : 'text-slate-300'
                      }`}
                    >
                      {slot.label}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Analog Brake & Gas Pedals */}
        <div className="cm-pedals-pair">
          <div
            className="cm-pedal-panel"
            onPointerDown={onBrakeDown}
            onPointerMove={onBrakeMove}
            onPointerUp={onBrakeUp}
            onPointerCancel={onBrakeUp}
            role="slider"
            aria-label="Brake pedal"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={brakePct}
          >
            <span className="cm-pedal-label text-red-400">BRAKE</span>
            <div ref={brakeTrackRef} className="cm-pedal-groove">
              <div
                className="cm-pedal-fill"
                style={{
                  height: `${brakePct}%`,
                  background: 'linear-gradient(0deg, rgba(239,68,68,0.85), rgba(239,68,68,0.35))',
                }}
              />
              <div className="cm-pedal-plate" style={{ top: `${Math.max(12, Math.min(88, 12 + brakePct * 0.76))}%` }}>
                <span />
                <span />
              </div>
            </div>
            <span className="cm-font-telemetry mt-1 text-[10px] font-bold text-slate-300">
              {brakePct}%
            </span>
          </div>

          <div
            className="cm-pedal-panel"
            data-highlight={tutorialTarget === 'throttle' ? 'true' : 'false'}
            onPointerDown={onGasDown}
            onPointerMove={onGasMove}
            onPointerUp={onGasUp}
            onPointerCancel={onGasUp}
            role="slider"
            aria-label="Gas throttle pedal"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={gasPct}
          >
            <span className="cm-pedal-label text-emerald-400">GAS</span>
            <div ref={gasTrackRef} className="cm-pedal-groove">
              <div
                className="cm-pedal-fill"
                style={{
                  height: `${gasPct}%`,
                  background: 'linear-gradient(0deg, rgba(52,211,153,0.88), rgba(52,211,153,0.35))',
                }}
              />
              <div className="cm-pedal-plate" style={{ top: `${Math.max(12, Math.min(88, 12 + gasPct * 0.76))}%` }}>
                <span />
                <span />
              </div>
            </div>
            <span className="cm-font-telemetry mt-1 text-[10px] font-bold text-slate-300">
              {gasPct}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
