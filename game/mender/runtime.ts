import { actors, scenery } from './art';
import type { Milestone, ToolTarget } from './chapter';
import { project, viewProjection } from './geometry';
import { Controls } from './input';
import { bindOrbit } from './orbit';
import { crossing, decodeProgress, encodeProgress, SAVE_KEY, type V3 } from './level';
import { createRenderer } from './renderer';
import { firstHit, Playground, STEP, type Signal } from './simulation';

export type Mode = 'intro' | 'playing' | 'paused' | 'complete';
export interface Hud {
  mode: Mode;
  checkpoint: number;
  milestone: Milestone;
  tool: ToolTarget | null;
  attached: boolean;
  inRange: boolean;
  bridgeSeated: boolean;
  atShrine: boolean;
  tension: number;
  title: string;
  kicker: string;
  hint: string;
}

export function startRuntime(
  canvas: HTMLCanvasElement,
  marker: HTMLButtonElement,
  publish: (hud: Hud) => void,
) {
  let saved = { checkpoint: 0, milestone: 'broken' as Milestone };
  try {
    saved = decodeProgress(localStorage.getItem(SAVE_KEY), crossing);
  } catch {}
  const game = new Playground(crossing, saved.checkpoint, saved.milestone),
    controls = new Controls(),
    renderer = createRenderer(canvas);
  renderer.staticScene(scenery(crossing));
  let mode: Mode = 'intro',
    time = 0,
    lastStamp = 0,
    debt = 0,
    raf = 0,
    failures = 0,
    notice = '',
    noticeUntil = 0;
  let disposed = false,
    dirty = true,
    lastHud = '',
    cameraYaw = 0;
  const follow: V3 = [...game.p];
  const listeners = new AbortController(),
    opts = { signal: listeners.signal };
  const look = bindOrbit(canvas, () => mode === 'playing', listeners.signal);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function objectiveMeta(): { kicker: string; title: string } {
    const m = game.chapter.milestone;
    if (m === 'restored') return { kicker: 'Chapter 1 Complete', title: 'Lantern Shrine' };
    if (m === 'rescued') return { kicker: 'Pip is with you', title: 'The Lantern Shrine' };
    if (m === 'tied') return { kicker: 'Bridge secured', title: 'Rescue Pip' };
    if (game.checkpoint >= 1) return { kicker: 'Crossing complete', title: 'The Fallen Bridge' };
    return { kicker: 'The Broken Path', title: 'Cross the gap' };
  }

  function hint() {
    if (notice && time < noticeUntil) return notice;
    const m = game.chapter.milestone;
    if (m === 'restored') {
      return 'The shrine lantern burns bright across the ruins.';
    }
    if (game.checkpoint === 0) {
      if (game.rope) return 'Steer forward. Release as Milo rises toward the terrace.';
      if (!game.grounded && game.canAttach()) return 'Catch the golden ring.';
      return game.canAttach() ? 'Jump toward the ring, then cast your thread.' : 'Walk to the mossy edge.';
    }
    if (m === 'broken') {
      if (game.chapter.tool === 'bridge') {
        return game.chapter.bridge.seated
          ? 'Bridge aligned! Press Tie (Q) to knot it into the socket.'
          : 'Hold Pull (F) to lower the bridge panel into alignment.';
      }
      return game.canAttach()
        ? 'Attach to the bridge ring (E), then hold Pull (F) to lower it.'
        : 'Walk toward the fallen bridge edge on Lantern Terrace.';
    }
    if (m === 'tied') {
      if (game.checkpoint < 2) return 'Walk across your repaired bridge to Lantern House.';
      if (game.chapter.tool === 'latch') return 'Hold Pull (F) to lift the cage latch and free Pip.';
      return game.canAttach()
        ? 'Attach to the cage latch (E), then hold Pull (F) to free Pip.'
        : 'Approach the lantern cage beside the path.';
    }
    // m === 'rescued'
    if (game.atShrine) return 'Press Interact (Enter) to ignite the Lantern Shrine.';
    if (game.rope) return 'Steer forward and release as Milo rises toward the shrine.';
    if (game.checkpoint < 3) {
      return game.canAttach()
        ? 'Jump and cast toward the final golden ring to reach the shrine.'
        : 'Head north past the cage toward the final crossing.';
    }
    return 'Walk up to the Lantern Shrine.';
  }

  function report() {
    const meta = objectiveMeta();
    const hud: Hud = {
      mode,
      checkpoint: game.checkpoint,
      milestone: game.chapter.milestone,
      tool: game.chapter.tool,
      attached: game.attached,
      inRange: game.canAttach(),
      bridgeSeated: game.chapter.bridge.seated,
      atShrine: game.atShrine,
      tension: Math.round(game.tension / 12.5),
      title: meta.title,
      kicker: meta.kicker,
      hint: hint(),
    };
    const key = JSON.stringify(hud);
    if (key !== lastHud) {
      publish(hud);
      lastHud = key;
    }
  }

  function save() {
    try {
      localStorage.setItem(SAVE_KEY, encodeProgress(game.checkpoint, game.chapter.milestone, crossing));
      return true;
    } catch {
      return false;
    }
  }

  function event(e: Signal) {
    if (e === 'checkpoint') {
      const label =
        game.checkpoint === 1
          ? 'Lantern Terrace'
          : game.checkpoint === 2
            ? 'Lantern House'
            : 'Shrine Island';
      notice = save()
        ? `${label} · checkpoint saved on this device.`
        : `${label} · checkpoint reached for this session.`;
      noticeUntil = time + 4.5;
    } else if (e === 'tied') {
      save();
      notice = 'Bridge knotted to the socket! Cross to Lantern House.';
      noticeUntil = time + 4.5;
    } else if (e === 'misaligned') {
      notice = 'Hold Pull (F) until the bridge lowers onto the socket before tying.';
      noticeUntil = time + 3;
    } else if (e === 'rescued') {
      save();
      notice = 'Pip: "Thank you! My light is yours — let’s reach the shrine."';
      noticeUntil = time + 5;
    } else if (e === 'restored') {
      save();
      notice = 'The Lantern Shrine awakens!';
      noticeUntil = time + 4;
      setMode('complete');
    } else if (e === 'return') {
      controls.reset();
      look.reset();
      follow.splice(0, 3, ...game.p);
      failures++;
      notice =
        failures > 1
          ? 'Jump near the edge, attach in midair, then keep moving forward.'
          : 'Back at your checkpoint. Try again.';
      noticeUntil = time + 3;
    } else if (e === 'blocked') {
      notice = 'Move closer with a clear view of the golden ring.';
      noticeUntil = time + 1.5;
    } else if (e === 'attach' || e === 'release') {
      notice = '';
    }
  }

  function setMode(next: Mode) {
    controls.reset();
    look.endDrag();
    debt = 0;
    lastStamp = 0;
    mode = next;
    dirty = true;
    report();
    if (next === 'playing') canvas.focus({ preventScroll: true });
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, rect.width < 650 ? 1.35 : 1.75);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    dirty = true;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  function draw(dt: number) {
    const aspect = canvas.width / canvas.height,
      portrait = aspect < 0.83;
    const smoothing = reduced ? 1 : 1 - Math.exp(-7 * dt);
    for (const i of [0, 1, 2] as const) follow[i] += (game.p[i] - follow[i]) * smoothing;
    const intro = mode === 'intro';
    const turn = intro ? 0 : look.orbit.yaw;
    const yaw = intro ? (portrait ? 0.29 : 0.63) : 0.11 + turn;
    const radius = intro ? (portrait ? 7.8 : 8.9) : portrait ? 7.8 : 5.7;
    const height = intro ? 3.3 : 2.45;
    const length = Math.hypot(radius, height);
    const pitch = Math.atan2(height, radius) + (intro ? 0 : look.orbit.tilt);
    const reach = length * Math.cos(pitch);
    const aim: V3 = [
      follow[0] - (intro ? (portrait ? 0 : 2.3) : 1.3 * Math.sin(turn)),
      Math.max(-1.5, follow[1]) + (intro ? 1.1 : 1.65),
      follow[2] - (intro ? 2.3 : 1.3 * Math.cos(turn)),
    ];
    const pivot: V3 = [follow[0], Math.max(-1.5, follow[1]) + 0.9, follow[2]];
    const desired: V3 = [
      pivot[0] + Math.sin(yaw) * reach,
      pivot[1] + length * Math.sin(pitch),
      pivot[2] + Math.cos(yaw) * reach,
    ];
    let boom = 1;
    for (const s of game.solids)
      boom = Math.min(boom, Math.max(0.05, firstHit(pivot, desired, s, 0.1) - 0.02));
    const eye: V3 = [
      pivot[0] + (desired[0] - pivot[0]) * boom,
      pivot[1] + (desired[1] - pivot[1]) * boom,
      pivot[2] + (desired[2] - pivot[2]) * boom,
    ];
    cameraYaw = Math.atan2(eye[0] - aim[0], eye[2] - aim[2]);
    const view = viewProjection(eye, aim, aspect, portrait ? 1.02 : 0.89);
    renderer.draw(view, actors(game, time, intro));
    const uv = project(view, game.targetPoint);
    marker.style.left = uv.x * 100 + '%';
    marker.style.top = uv.y * 100 + '%';
    marker.hidden =
      mode !== 'playing' ||
      !uv.visible ||
      uv.x < 0 ||
      uv.x > 1 ||
      uv.y < 0 ||
      uv.y > 1 ||
      !game.canAttach();
  }

  function frame(stamp: number) {
    if (disposed) return;
    const dt = lastStamp ? Math.min(0.09, (stamp - lastStamp) / 1000) : 0;
    lastStamp = stamp;
    if (!document.hidden && (mode !== 'paused' || dirty)) {
      if (mode === 'playing') {
        debt += dt;
        while (debt >= STEP) {
          for (const e of game.step(controls.sample(cameraYaw))) event(e);
          debt -= STEP;
        }
      }
      time += dt;
      draw(dt);
      report();
      dirty = false;
    }
    raf = requestAnimationFrame(frame);
  }
  report();
  raf = requestAnimationFrame(frame);

  window.addEventListener(
    'keydown',
    (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.target instanceof HTMLInputElement) return;
      if (e.code === 'Escape' && (mode === 'playing' || mode === 'paused')) {
        e.preventDefault();
        if (!e.repeat) setMode(mode === 'playing' ? 'paused' : 'playing');
        return;
      }
      if (
        mode === 'playing' &&
        !((e.code === 'Space' || e.code === 'Enter') && e.target instanceof HTMLButtonElement) &&
        controls.key(e.code, true, e.repeat)
      )
        e.preventDefault();
    },
    opts,
  );
  window.addEventListener(
    'keyup',
    (e) => {
      controls.key(e.code, false);
    },
    opts,
  );
  function suspend() {
    if (mode === 'playing') setMode('paused');
  }
  window.addEventListener('blur', suspend, opts);
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) suspend();
      lastStamp = 0;
    },
    opts,
  );

  return {
    controls,
    setMode,
    restart(fromStart = false) {
      if (fromStart) {
        game.checkpoint = 0;
        game.chapter.milestone = 'broken';
        save();
      }
      game.respawn();
      look.reset();
      notice = '';
      follow.splice(0, 3, ...game.p);
      setMode('playing');
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      listeners.abort();
      renderer.dispose();
    },
  };
}
