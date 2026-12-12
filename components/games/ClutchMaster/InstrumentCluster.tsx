'use client';

import type { HudSnapshot, VehicleSpec } from '@/game/clutchmaster/types';

interface InstrumentClusterProps {
  hud: HudSnapshot;
  spec: VehicleSpec;
}

export default function InstrumentCluster({ hud, spec }: InstrumentClusterProps) {
  const { engine, transmission, vehicle, clutch, assistLevel } = hud;
  const maxRpm = spec.redlineRpm + 500;
  const rpmNorm = Math.min(1, Math.max(0, engine.rpm / maxRpm));
  const redlineFrac = spec.redlineRpm / maxRpm;

  // Semicircular SVG arc parameters (-125 deg .. +125 deg)
  const totalSweep = 240;
  const startAngleDeg = -210;
  const radius = 26;
  const cx = 36;
  const cy = 34;

  const polar = (frac: number, r = radius) => {
    const rad = ((startAngleDeg + frac * totalSweep) * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  const arcPath = (fromFrac: number, toFrac: number) => {
    const a = polar(fromFrac);
    const b = polar(toFrac);
    const largeArc = (toFrac - fromFrac) * totalSweep > 180 ? 1 : 0;
    return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} A ${radius} ${radius} 0 ${largeArc} 1 ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  };

  const needleTip = polar(rpmNorm, 21);
  const absSpeed = Math.round(Math.abs(vehicle.speedKmh));
  const showShiftCue =
    assistLevel === 'assisted' &&
    engine.running &&
    transmission.gear !== 'N' &&
    transmission.recommendedGear !== transmission.gear &&
    !(transmission.gear === 'R' && Math.abs(vehicle.speedKmh) < 2);

  return (
    <div className="cm-cluster" aria-label="Digital instrument cluster">
      {/* Hybrid Semicircular RPM Tachometer */}
      <div className="flex flex-col items-center">
        <svg width="72" height="52" viewBox="0 0 72 52" aria-hidden="true">
          <path d={arcPath(0, 1)} fill="none" stroke="#283546" strokeWidth="5.5" strokeLinecap="round" />
          <path d={arcPath(redlineFrac, 1)} fill="none" stroke="rgba(239,68,68,0.55)" strokeWidth="5.5" strokeLinecap="round" />
          {rpmNorm > 0.01 && (
            <path
              d={arcPath(0, rpmNorm)}
              fill="none"
              stroke={engine.rpm >= spec.redlineRpm ? '#ef4444' : '#ffb547'}
              strokeWidth="5.5"
              strokeLinecap="round"
            />
          )}
          <line
            x1={cx}
            y1={cy}
            x2={needleTip.x}
            y2={needleTip.y}
            stroke={engine.rpm >= spec.redlineRpm ? '#fca5a5' : '#ffb547'}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx={cx} cy={cy} r="3.4" fill="#e2e8f0" />
        </svg>
        <div className="-mt-1.5 flex items-baseline gap-1">
          <span className="cm-font-telemetry text-xs font-bold text-slate-100">
            {Math.round(engine.rpm / 10) * 10}
          </span>
          <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
            RPM
          </span>
        </div>
      </div>

      {/* Center Prominent Gear Indicator */}
      <div className="flex flex-col items-center">
        <div className="cm-gear-box" data-stalled={engine.stalled ? 'true' : 'false'}>
          <span
            className={`cm-font-display text-[28px] leading-none font-extrabold ${
              engine.stalled
                ? 'text-red-400'
                : transmission.gear === 'R'
                ? 'text-sky-400'
                : transmission.gear === 'N'
                ? 'text-slate-300'
                : 'text-amber-400'
            }`}
          >
            {transmission.shifting ? '·' : String(transmission.gear)}
          </span>
          <span className="text-[9px] font-bold uppercase tracking-widest text-slate-400">
            GEAR
          </span>
          {showShiftCue && (
            <span className="absolute -top-2 -right-2 px-1.5 py-0.5 rounded bg-sky-500 text-[#071018] text-[9px] font-black leading-none shadow">
              →{transmission.recommendedGear}
            </span>
          )}
        </div>
      </div>

      {/* Digital Speedometer + Live Bite / Slope Status */}
      <div className="flex flex-col items-end min-w-[66px]">
        <div className="flex items-baseline gap-1">
          <span className="cm-font-telemetry text-[28px] leading-none font-bold text-slate-100">
            {absSpeed}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            KM/H
          </span>
        </div>
        <div className="mt-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
          {engine.stalled ? (
            <span className="text-red-400">STALLED</span>
          ) : !engine.running ? (
            <span className="text-slate-400">{engine.cranking ? 'CRANKING' : 'ENGINE OFF'}</span>
          ) : clutch.inBiteZone && transmission.gear !== 'N' ? (
            <span className="text-amber-400">BITE ZONE</span>
          ) : Math.abs(vehicle.slopeGradePct) >= 3 ? (
            <span className={vehicle.slopeGradePct > 0 ? 'text-amber-300' : 'text-sky-300'}>
              {vehicle.slopeGradePct > 0 ? '↗' : '↘'} {Math.abs(Math.round(vehicle.slopeGradePct))}% GRADE
            </span>
          ) : hud.livePoints > 0 ? (
            <span className="text-amber-300">
              {hud.livePoints.toLocaleString()} PTS
              {hud.streak > 1 ? ` ×${hud.streak}` : ''}
            </span>
          ) : (
            <span className="text-emerald-400">READY</span>
          )}
        </div>
      </div>
    </div>
  );
}
