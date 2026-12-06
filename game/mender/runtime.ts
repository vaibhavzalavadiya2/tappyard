import { actors, scenery } from './art';
import { menderAudio } from './audio';
import type { ChapterId, Milestone, ToolTarget } from './chapter';
import { addRecentGameId, incrementGamePlayCount, setGameBestScore } from '@/lib/highScores';
import { project, viewProjection } from './geometry';
import { whisperingGrove } from './grove';
import { Controls } from './input';
import {
  CAMPAIGN_KEY,
  crossing,
  decodeCampaign,
  decodeProgress,
  encodeCampaign,
  encodeProgress,
  SAVE_KEY,
  type CampaignSave,
  type Crossing,
  type V3,
} from './level';
import { bindOrbit } from './orbit';
import { createRenderer } from './renderer';
import { firstHit, Playground, STEP, type Signal } from './simulation';
import { forgottenWorks } from './works';

export type Mode = 'intro' | 'playing' | 'paused' | 'complete';

export interface Hud {
  mode: Mode;
  chapterId: ChapterId;
  unlockedChapter: ChapterId;
  checkpoint: number;
  milestone: Milestone;
  tool: ToolTarget | null;
  attached: boolean;
  inRange: boolean;
  bridgeSeated: boolean;
  atShrine: boolean;
  atSeedPedestal: boolean;
  atMemoryStone: boolean;
  atPowerConduit: boolean;
  memoryRead: boolean;
  muted: boolean;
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
  let savedCh1 = { checkpoint: 0, milestone: 'broken' as Milestone };
  let campaign: CampaignSave = decodeCampaign(
    null,
    whisperingGrove.checkpoints.length,
    forgottenWorks.checkpoints.length,
  );
  try {
    savedCh1 = decodeProgress(localStorage.getItem(SAVE_KEY), crossing);
    campaign = decodeCampaign(
      localStorage.getItem(CAMPAIGN_KEY),
      whisperingGrove.checkpoints.length,
      forgottenWorks.checkpoints.length,
    );
    if (savedCh1.milestone === 'restored' && campaign.unlockedChapter < 2) {
      campaign.unlockedChapter = 2;
    }
    if (campaign.ch2Milestone === 'revived' && campaign.unlockedChapter < 3) {
      campaign.unlockedChapter = 3;
    }
  } catch {}

  const levelFor = (id: ChapterId): Crossing =>
    id === 3 ? forgottenWorks : id === 2 ? whisperingGrove : crossing;
  const initChapter = campaign.activeChapter;
  let game = new Playground(
    levelFor(initChapter),
    initChapter === 3
      ? campaign.ch3Checkpoint
      : initChapter === 2
      ? campaign.ch2Checkpoint
      : savedCh1.checkpoint,
    initChapter === 3
      ? campaign.ch3Milestone
      : initChapter === 2
      ? campaign.ch2Milestone
      : savedCh1.milestone,
  );
  if (initChapter === 2) {
    game.chapter.memoryRead = campaign.ch2MemoryRead;
  } else if (initChapter === 3) {
    game.chapter.memoryRead = campaign.ch3MemoryRead;
  }

  const controls = new Controls(),
    renderer = createRenderer(canvas);
  renderer.staticScene(scenery(game.level));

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
    const ch = game.level.chapterId ?? 1;
    const m = game.chapter.milestone;
    if (ch === 3) {
      if (m === 'water_restored') return { kicker: 'Chapter 3 Complete', title: 'Waters Flow Again' };
      if (m === 'routed') return { kicker: 'Aqueduct Powered', title: 'Reach Village Basin' };
      if (m === 'rotated') return { kicker: 'Gear-Bridge Locked', title: 'Heart of the Mill' };
      if (m === 'weighted') return { kicker: 'Counterweight Set', title: 'Turn the Gear-Bridge' };
      if (game.checkpoint >= 1) return { kicker: 'Millrace Crossed', title: 'The Gear Garden' };
      return { kicker: 'The Forgotten Works', title: 'Silent Mill Crossing' };
    }
    if (ch === 2) {
      if (m === 'revived') return { kicker: 'Chapter 2 Complete', title: 'Heart-Tree Revived' };
      if (m === 'carrying') return { kicker: 'Seed of Light carried', title: 'Canopy Crossing' };
      if (m === 'bridged') return { kicker: 'Living Bough tied', title: 'Hollow Heart' };
      if (game.checkpoint >= 1) return { kicker: 'Root Gorge crossed', title: 'The Whispering Grove' };
      return { kicker: 'The Whispering Grove', title: 'Chain across Hollow Roots' };
    }
    if (m === 'restored') return { kicker: 'Chapter 1 Complete', title: 'Lantern Shrine' };
    if (m === 'rescued') return { kicker: 'Pip is with you', title: 'The Lantern Shrine' };
    if (m === 'tied') return { kicker: 'Bridge secured', title: 'Rescue Pip' };
    if (game.checkpoint >= 1) return { kicker: 'Crossing complete', title: 'The Fallen Bridge' };
    return { kicker: 'The Broken Path', title: 'Cross the gap' };
  }

  function hint() {
    if (notice && time < noticeUntil) return notice;
    const ch = game.level.chapterId ?? 1;
    const m = game.chapter.milestone;
    if (ch === 3) {
      if (m === 'water_restored') {
        return 'Crystal aqueduct water feeds the village reservoir and turns the old wheel.';
      }
      if (game.checkpoint === 0) {
        if (game.rope) return 'Steer forward and release on the upswing toward Gear Garden!';
        return game.canAttach()
          ? 'Jump toward the mill gantry ring and cast your thread (E).'
          : 'Walk toward the Silent Mill edge facing the golden gantry ring.';
      }
      if (m === 'stopped') {
        if (game.chapter.tool === 'counterweight') {
          return game.chapter.counterweight.seated
            ? 'Counterweight seated! Press Tie (Q) to pin it down.'
            : 'Hold Pull (F) to lower the hanging brass counterweight to the plate.';
        }
        return game.canAttach()
          ? 'Attach to the hanging brass counterweight ring (E), then hold Pull (F).'
          : 'Look left on Gear Garden Terrace for the raised brass counterweight.';
      }
      if (m === 'weighted') {
        if (game.chapter.tool === 'rotator') {
          return game.chapter.rotator.seated
            ? 'Gear-bridge aligned! Press Tie (Q) to lock the brass pawls.'
            : 'Hold Pull (F) to rotate the sideways gear turntable 90° north.';
        }
        return game.canAttach()
          ? 'Attach to the sideways gear-bridge ring (E) and pull it into alignment.'
          : 'Walk north to the chasm edge facing the sideways brass gear bridge.';
      }
      if (m === 'rotated') {
        if (game.checkpoint < 2) {
          return 'Walk across the locked gear bridge onto Heart of the Mill.';
        }
        if (game.atMemoryStone) {
          return "Press Interact (Enter / Listen) to hear the Keeper's first memory.";
        }
        if (game.atPowerConduit) {
          return 'Press Interact (Enter / Redirect Power) to energize the upper millrace!';
        }
        return 'Check the glowing Power Conduit switch left (or Memory Stone right).';
      }
      // m === 'routed'
      if (game.atShrine) {
        return 'Press Interact (Enter / Open Sluice) to restore water to the village!';
      }
      if (game.atMemoryStone) {
        return "Press Interact (Enter / Listen) to hear the Keeper's first memory.";
      }
      if (game.rope) {
        return 'Release on the upswing and chain-attach the second millrace ring!';
      }
      if (game.checkpoint < 3) {
        return game.canAttach()
          ? 'Chain-swing across both powered Millrace rings to Village Basin!'
          : 'Head north past the energized conduit toward the upper Millrace chasm.';
      }
      return 'Step onto the Village Basin Sluice Arch to open the waters!';
    }
    if (ch === 2) {
      if (m === 'revived') {
        return 'Golden roots unite the Whispering Grove under living canopies.';
      }
      if (game.checkpoint === 0) {
        if (game.rope) {
          return 'Release on the upswing (E), then catch the second branch ring!';
        }
        if (game.p[2] < -2.2 && game.canAttach()) {
          return 'Catch the second golden ring (E) to cross Root Gorge!';
        }
        return game.canAttach()
          ? 'Jump toward the first branch ring and cast your thread (E).'
          : 'Walk toward Hollow Roots edge; look for the first glowing ring.';
      }
      if (m === 'dormant') {
        if (game.atMemoryStone) {
          return 'Press Interact (Enter) to read the Keeper Memory Stone.';
        }
        if (game.chapter.tool === 'bridge') {
          return game.chapter.bridge.seated
            ? 'Bough lowered! Press Tie (Q) to weave it to the bark sockets.'
            : 'Hold Pull (F) to bend the living bough across the gorge.';
        }
        return game.canAttach()
          ? 'Attach to the rising branch tip (E), then hold Pull (F).'
          : 'Walk to the Bramble Terrace edge facing the fallen bough.';
      }
      if (m === 'bridged') {
        if (game.checkpoint < 2) {
          return 'Walk across the woven bough onto Hollow Heart.';
        }
        if (game.atSeedPedestal) {
          return 'Press Interact (Enter / Take Seed) to carry the Seed of Light.';
        }
        return 'Approach the glowing Seed Cradle beside Hollow Heart.';
      }
      // m === 'carrying'
      if (game.atShrine) {
        return 'Press Interact (Enter / Plant Seed) to awaken the Heart-Tree.';
      }
      if (game.rope) {
        return 'Release on the upswing and chain-attach the final canopy ring!';
      }
      if (game.checkpoint < 3) {
        return game.canAttach()
          ? 'Chain-swing with the Seed across the Canopy rings toward Heart-Tree!'
          : 'Carry the Seed north to the Canopy edge.';
      }
      return 'Step up to the Heart-Tree Shrine to plant the Seed of Light.';
    }

    // Chapter 1 hints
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
      chapterId: game.level.chapterId ?? 1,
      unlockedChapter: campaign.unlockedChapter,
      checkpoint: game.checkpoint,
      milestone: game.chapter.milestone,
      tool: game.chapter.tool,
      attached: game.attached,
      inRange: game.canAttach(),
      bridgeSeated:
        game.chapter.tool === 'counterweight'
          ? game.chapter.counterweight.seated
          : game.chapter.tool === 'rotator'
          ? game.chapter.rotator.seated
          : game.chapter.bridge.seated,
      atShrine: game.atShrine,
      atSeedPedestal: game.atSeedPedestal,
      atMemoryStone: game.atMemoryStone,
      atPowerConduit: game.atPowerConduit,
      memoryRead: game.chapter.memoryRead,
      muted: menderAudio.isMuted(),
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
      const chId = game.level.chapterId ?? 1;
      if (chId === 1) {
        localStorage.setItem(
          SAVE_KEY,
          encodeProgress(game.checkpoint, game.chapter.milestone, crossing),
        );
        if (game.chapter.milestone === 'restored' && campaign.unlockedChapter < 2) {
          campaign.unlockedChapter = 2;
        }
      } else if (chId === 2) {
        campaign.ch2Checkpoint = game.checkpoint;
        campaign.ch2Milestone = game.chapter.milestone;
        campaign.ch2MemoryRead = game.chapter.memoryRead;
        if (campaign.unlockedChapter < 2) campaign.unlockedChapter = 2;
        if (game.chapter.milestone === 'revived' && campaign.unlockedChapter < 3) {
          campaign.unlockedChapter = 3;
        }
      } else {
        campaign.ch3Checkpoint = game.checkpoint;
        campaign.ch3Milestone = game.chapter.milestone;
        campaign.ch3MemoryRead = game.chapter.memoryRead;
        campaign.unlockedChapter = 3;
      }
      campaign.activeChapter = chId;
      localStorage.setItem(CAMPAIGN_KEY, encodeCampaign(campaign));
      return true;
    } catch {
      return false;
    }
  }

  function event(e: Signal) {
    if (e === 'jump') {
      menderAudio.jump();
    } else if (e === 'land') {
      menderAudio.land();
    } else if (e === 'attach') {
      menderAudio.attach();
      notice = '';
    } else if (e === 'release') {
      menderAudio.release();
      notice = '';
    } else if (e === 'checkpoint') {
      const label = game.level.checkpoints[game.checkpoint]?.id ?? 'checkpoint';
      const formatted = label
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      notice = save()
        ? `${formatted} · checkpoint saved on this device.`
        : `${formatted} · checkpoint reached for this session.`;
      noticeUntil = time + 4.5;
    } else if (e === 'tied' || e === 'bridged' || e === 'rotated') {
      menderAudio.tie();
      save();
      notice =
        e === 'rotated'
          ? 'Gear-bridge pawls locked! Cross the gears to Heart of the Mill.'
          : e === 'bridged'
          ? 'Living Bough woven across the chasm! Cross to Hollow Heart.'
          : 'Bridge knotted to the socket! Cross to Lantern House.';
      noticeUntil = time + 4.5;
    } else if (e === 'weighted') {
      menderAudio.weighted();
      save();
      notice = 'Counterweight pinned! Now turn the sideways Gear Bridge across the gap.';
      noticeUntil = time + 4.5;
    } else if (e === 'routed') {
      menderAudio.routed();
      save();
      notice = 'Aqueduct power redirected! Chain-swing across the energized Millrace rings.';
      noticeUntil = time + 5;
    } else if (e === 'misaligned') {
      notice =
        game.chapter.tool === 'rotator'
          ? 'Hold Pull (F) until the gear bridge aligns straight before tying.'
          : game.chapter.tool === 'counterweight'
          ? 'Hold Pull (F) until the counterweight reaches the base plate before tying.'
          : 'Hold Pull (F) until the span lowers onto the sockets before tying.';
      noticeUntil = time + 3;
    } else if (e === 'rescued') {
      menderAudio.rescued();
      save();
      notice = 'Pip: "Thank you! My light is yours — let’s reach the shrine."';
      noticeUntil = time + 5;
    } else if (e === 'seed') {
      menderAudio.seedTake();
      save();
      notice = 'Seed of Light carried! Chain-swing across Canopy Crossing to the Heart-Tree.';
      noticeUntil = time + 5;
    } else if (e === 'memory') {
      menderAudio.memory();
      save();
      notice =
        game.level.chapterId === 3
          ? 'Keeper Memory I: "The millwheels sang for three valleys. When one harvest failed, I swore I would lock the gates forever—and wound the main gear tighter."'
          : 'Keeper Memory: "When the river shifted, I bound the roots tight—yet only bending branches survive."';
      noticeUntil = time + 7.5;
    } else if (e === 'restored' || e === 'revived' || e === 'water_restored') {
      menderAudio.restored();
      if (campaign.unlockedChapter < (e === 'water_restored' ? 3 : 2)) {
        campaign.unlockedChapter = e === 'water_restored' ? 3 : 2;
      }
      if (e === 'revived' && campaign.unlockedChapter < 3) campaign.unlockedChapter = 3;
      save();
      incrementGamePlayCount('project-mender');
      setGameBestScore('project-mender', e === 'water_restored' ? 9 : e === 'revived' ? 6 : 3);
      notice =
        e === 'water_restored'
          ? 'Sluices open — cool aqueduct waters bring the Silent Mill and village back to life!'
          : e === 'revived'
          ? 'The Seed of Light blooms — the Whispering Grove lives again!'
          : 'The Lantern Shrine awakens!';
      noticeUntil = time + 5;
      setMode('complete');
    } else if (e === 'return') {
      controls.reset();
      look.reset();
      follow.splice(0, 3, ...game.p);
      failures++;
      notice =
        failures > 1
          ? 'Jump near the edge, attach in midair, release on the upswing.'
          : 'Back at your checkpoint. Try again.';
      noticeUntil = time + 3;
    } else if (e === 'blocked') {
      notice = 'Move closer with a clear view of the golden ring.';
      noticeUntil = time + 1.5;
    }
  }

  function setMode(next: Mode) {
    menderAudio.unlock();
    controls.reset();
    look.endDrag();
    debt = 0;
    lastStamp = 0;
    mode = next;
    dirty = true;
    report();
    if (next === 'playing') {
      addRecentGameId('project-mender');
      canvas.focus({ preventScroll: true });
    }
  }

  function switchChapter(nextChapter: ChapterId, fromStart = false) {
    menderAudio.unlock();
    const targetLevel = levelFor(nextChapter);
    if (fromStart) {
      if (nextChapter === 1) {
        savedCh1 = { checkpoint: 0, milestone: 'broken' };
        try {
          localStorage.setItem(SAVE_KEY, encodeProgress(0, 'broken', crossing));
        } catch {}
      } else if (nextChapter === 2) {
        campaign.ch2Checkpoint = 0;
        campaign.ch2Milestone = 'dormant';
        campaign.ch2MemoryRead = false;
      } else {
        campaign.ch3Checkpoint = 0;
        campaign.ch3Milestone = 'stopped';
        campaign.ch3MemoryRead = false;
      }
    }
    const cp =
      nextChapter === 3
        ? campaign.ch3Checkpoint
        : nextChapter === 2
        ? campaign.ch2Checkpoint
        : savedCh1.checkpoint;
    const ms =
      nextChapter === 3
        ? campaign.ch3Milestone
        : nextChapter === 2
        ? campaign.ch2Milestone
        : savedCh1.milestone;
    game = new Playground(targetLevel, cp, ms);
    if (nextChapter === 2) game.chapter.memoryRead = campaign.ch2MemoryRead;
    if (nextChapter === 3) game.chapter.memoryRead = campaign.ch3MemoryRead;
    campaign.activeChapter = nextChapter;
    save();
    renderer.staticScene(scenery(game.level));
    follow.splice(0, 3, ...game.p);
    look.reset();
    notice = '';
    setMode('playing');
  }

  function toggleMute() {
    menderAudio.setMuted(!menderAudio.isMuted());
    if (!menderAudio.isMuted()) menderAudio.unlock();
    dirty = true;
    report();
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
      menderAudio.unlock();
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
    switchChapter,
    toggleMute,
    restart(fromStart = false) {
      if (fromStart) {
        const ch = game.level.chapterId ?? 1;
        game.checkpoint = 0;
        if (ch === 1) {
          game.chapter.milestone = 'broken';
        } else if (ch === 2) {
          game.chapter.milestone = 'dormant';
          game.chapter.memoryRead = false;
        } else {
          game.chapter.milestone = 'stopped';
          game.chapter.memoryRead = false;
        }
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
