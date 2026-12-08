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
import { seaOfMemories } from './sea';
import { firstHit, Playground, STEP, type Signal } from './simulation';
import { stormboundIsles } from './storm';
import { forgottenWorks } from './works';
import { lastThreadFinale } from './finale';
import {
  aeralArchipelago,
  OPEN_BEACONS,
  OPEN_SPARKS,
} from './openworld';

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
  atTravelerShelter: boolean;
  atArchiveSeal: boolean;
  atOverloadClamp: boolean;
  atFlexRelay: boolean;
  atOpenBeacon: boolean;
  atOpenLore: boolean;
  openBeaconName: string;
  openSparks: number;
  openBeacons: number;
  openLore: number;
  openSparksTotal: number;
  openBeaconsTotal: number;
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
    stormboundIsles.checkpoints.length,
    seaOfMemories.checkpoints.length,
    lastThreadFinale.checkpoints.length,
    aeralArchipelago.checkpoints.length,
  );
  try {
    savedCh1 = decodeProgress(localStorage.getItem(SAVE_KEY), crossing);
    campaign = decodeCampaign(
      localStorage.getItem(CAMPAIGN_KEY),
      whisperingGrove.checkpoints.length,
      forgottenWorks.checkpoints.length,
      stormboundIsles.checkpoints.length,
      seaOfMemories.checkpoints.length,
      lastThreadFinale.checkpoints.length,
      aeralArchipelago.checkpoints.length,
    );
    if (savedCh1.milestone === 'restored' && campaign.unlockedChapter < 2) {
      campaign.unlockedChapter = 2;
    }
    if (campaign.ch2Milestone === 'revived' && campaign.unlockedChapter < 3) {
      campaign.unlockedChapter = 3;
    }
    if (campaign.ch3Milestone === 'water_restored' && campaign.unlockedChapter < 4) {
      campaign.unlockedChapter = 4;
    }
    if (campaign.ch4Milestone === 'calm_restored' && campaign.unlockedChapter < 5) {
      campaign.unlockedChapter = 5;
    }
    if (campaign.ch5Milestone === 'door_opened' && campaign.unlockedChapter < 6) {
      campaign.unlockedChapter = 6;
    }
    if (campaign.ch6Milestone === 'world_rewoven' && campaign.unlockedChapter < 7) {
      campaign.unlockedChapter = 7;
    }
  } catch {}

  const levelFor = (id: ChapterId): Crossing =>
    id === 7
      ? aeralArchipelago
      : id === 6
      ? lastThreadFinale
      : id === 5
      ? seaOfMemories
      : id === 4
      ? stormboundIsles
      : id === 3
      ? forgottenWorks
      : id === 2
      ? whisperingGrove
      : crossing;
  const initChapter = campaign.activeChapter;
  let game = new Playground(
    levelFor(initChapter),
    initChapter === 7
      ? campaign.openCheckpoint
      : initChapter === 6
      ? campaign.ch6Checkpoint
      : initChapter === 5
      ? campaign.ch5Checkpoint
      : initChapter === 4
      ? campaign.ch4Checkpoint
      : initChapter === 3
      ? campaign.ch3Checkpoint
      : initChapter === 2
      ? campaign.ch2Checkpoint
      : savedCh1.checkpoint,
    initChapter === 7
      ? campaign.openMilestone
      : initChapter === 6
      ? campaign.ch6Milestone
      : initChapter === 5
      ? campaign.ch5Milestone
      : initChapter === 4
      ? campaign.ch4Milestone
      : initChapter === 3
      ? campaign.ch3Milestone
      : initChapter === 2
      ? campaign.ch2Milestone
      : savedCh1.milestone,
  );
  if (initChapter === 2) {
    game.chapter.memoryRead = campaign.ch2MemoryRead;
  } else if (initChapter === 3) {
    game.chapter.memoryRead = campaign.ch3MemoryRead;
  } else if (initChapter === 4) {
    game.chapter.memoryRead = campaign.ch4MemoryRead;
  } else if (initChapter === 5) {
    game.chapter.memoryRead = campaign.ch5MemoryRead;
  } else if (initChapter === 6) {
    game.chapter.memoryRead = campaign.ch6MemoryRead;
  } else if (initChapter === 7) {
    game.hydrateOpenWorld(
      campaign.openSparks,
      campaign.openBeacons,
      campaign.openLore,
      campaign.openBridgeTied,
    );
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
    if (ch === 7) {
      const cpId = game.level.checkpoints[game.checkpoint]?.id ?? 'workshop-hub';
      const titleMap: Record<string, string> = {
        'workshop-hub': 'Workshop Plaza',
        'whispering-glade': 'North: Whispering Glade',
        'mossy-bough': 'NW: Mossy Branch',
        'seed-conservatory': 'North: Seed Conservatory',
        'turbine-deck': 'East: Mill Turbine Deck',
        'cascade-mill': 'East: Cascade Aqueduct',
        'lantern-shoal': 'West: Lantern Shoal',
        watchtower: 'West: Astronomer Tower',
        'sunlit-pier': 'South: Sunlit Harbor Pier',
        'haven-courtyard': 'South: Haven Courtyard',
        'sun-spire-peak': 'NE Peak: Sun Spire Crown',
      };
      return {
        kicker: m === 'aeral_united' ? 'Open World · Aeral United' : 'Open World · Aeral Archipelago',
        title: titleMap[cpId] ?? 'Aeral Archipelago',
      };
    }
    if (ch === 6) {
      if (m === 'world_rewoven') return { kicker: 'Chapter 6 Complete', title: 'A World Rewoven' };
      if (m === 'trial_aligned') return { kicker: 'Flexible Network Woven', title: 'Final Loom Crossing' };
      if (m === 'rewoven_bridge') return { kicker: 'Loom Bridge Woven', title: "The Keeper's Trial" };
      if (m === 'unloaded') return { kicker: 'Overload Released', title: 'Lower the Loom Bridge' };
      if (game.checkpoint >= 1) return { kicker: 'Loom Gap Crossed', title: 'Overloaded Core' };
      return { kicker: 'The Last Thread', title: 'Fractured Loom' };
    }
    if (ch === 5) {
      if (m === 'door_opened') return { kicker: 'Chapter 5 Complete', title: "The Keeper's Door Open" };
      if (m === 'archive_unsealed') return { kicker: 'Archive Unsealed', title: "The Keeper's Door" };
      if (m === 'vault_bridged') return { kicker: 'Vault Bridged', title: 'Inner Archive' };
      if (m === 'first_linked') return { kicker: 'West Bell Linked', title: 'Echo Vault Bridge' };
      if (game.checkpoint >= 1) return { kicker: 'Lantern Sea Crossed', title: 'Echo Vault' };
      return { kicker: 'The Sea of Memories', title: 'Lost Lanterns' };
    }
    if (ch === 4) {
      if (m === 'calm_restored') return { kicker: 'Chapter 4 Complete', title: 'Eye of the Storm Calmed' };
      if (m === 'travelers_freed') return { kicker: 'Travelers Freed', title: 'Eye of the Storm' };
      if (m === 'stabilized') return { kicker: 'Skyway Stabilized', title: "Traveler's Roost" };
      if (game.checkpoint >= 1) return { kicker: 'Gale Gap Crossed', title: 'Lightning Relay' };
      return { kicker: 'The Stormbound Isles', title: 'Windward Cliffs' };
    }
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
    if (ch === 7) {
      const openBeacon = game.atOpenBeacon;
      if (openBeacon) {
        return `Press Interact (Enter / Light Beacon) to weave the ${openBeacon.name}!`;
      }
      const openLore = game.atOpenLore;
      if (openLore) {
        return `Press Interact (Enter / Read Story) to hear ${openLore.title}.`;
      }
      if (game.chapter.tool === 'bridge') {
        return game.chapter.bridge.seated
          ? 'Vine Bridge aligned! Press Tie (Q) to weave a shortcut between N1 & N2.'
          : 'Hold Pull (F) to pull the Living Vine Bridge down.';
      }
      if (game.rope) {
        return 'Drag camera to aim any direction and release on the upswing!';
      }
      if (game.canAttach()) {
        return game.targetKind === 'bridge'
          ? 'Attach (E) and Pull (F) to weave the optional North Vine Shortcut.'
          : 'Face any golden sky-ring and press Thread (E) to swing across wings!';
      }
      const remSparks = OPEN_SPARKS.length - game.openSparks.size;
      const remBeacons = OPEN_BEACONS.length - game.openBeacons.size;
      if (remBeacons === 0 && remSparks === 0) {
        return 'All 4 Biome Beacons and 10 Sparks woven! Roam freely across the skies of Aeral.';
      }
      return `Free-roam N (Grove), E (Mill), W (Tower), S (Harbor) — ${remSparks} Sparks & ${remBeacons} Beacons left.`;
    }
    if (ch === 6) {
      if (m === 'world_rewoven') {
        return 'A World Rewoven: golden threads flex like living branches while survivors reunite in Aeral.';
      }
      if (game.checkpoint === 0) {
        if (game.rope) return 'Ride the swaying Loom fragment and release on the forward upswing!';
        return game.canAttach()
          ? 'Time your jump toward the drifting Fractured Loom ring and cast (E).'
          : 'Walk north to the Fractured Loom edge and watch the swaying Loom anchor.';
      }
      if (m === 'overloaded') {
        if (game.atOverloadClamp) {
          return 'Press Interact (Enter / Release Link) to unhook the rigid crimson overload clamp!';
        }
        return 'Walk left on Overloaded Core to the trembling crimson Overload Clamp and release it safely (Enter)!';
      }
      if (m === 'unloaded') {
        if (game.chapter.tool === 'bridge') {
          return game.chapter.bridge.seated
            ? 'Flexible Loom bridge lowered! Press Tie (Q) to knot it into the sockets.'
            : 'Hold Pull (F) to draw the flexible Loom bridge down into place.';
        }
        return game.canAttach()
          ? 'Attach to the raised Loom bridge ring (E), then hold Pull (F).'
          : 'Overload cleared! Walk north to the edge and attach to the Loom bridge ring (E).';
      }
      if (m === 'rewoven_bridge') {
        if (game.checkpoint < 2) {
          return "Walk across your woven Loom bridge onto The Keeper's Trial.";
        }
        if (game.atMemoryStone) {
          return "Press Interact (Enter / Listen) to hear the Keeper's final confession.";
        }
        if (game.atFlexRelay) {
          return 'Press Interact (Enter / Weave Network) to balance the flexible relay!';
        }
        return "Weave the Flexible Network Relay left (or inspect Keeper's Heart Memory right).";
      }
      // m === 'trial_aligned'
      if (game.atShrine) {
        return 'Press Interact (Enter / Reweave Home) to weave the Restored World!';
      }
      if (game.atMemoryStone) {
        return "Press Interact (Enter / Listen) to hear the Keeper's final confession.";
      }
      if (game.rope) {
        return 'Swing forward with the golden thread and catch the second cathedral ring midair!';
      }
      if (game.checkpoint < 3) {
        return game.canAttach()
          ? 'Chain-swing across the final Loom chasm toward Restored Home!'
          : 'Head north past the balanced relay toward the final golden Loom crossing.';
      }
      return 'Step onto the Heart of the Rewoven Loom Shrine to finish the journey.';
    }
    if (ch === 5) {
      if (m === 'door_opened') {
        return "The Keeper's Door parts into the dawn — the fractured Loom itself lies ahead.";
      }
      if (game.checkpoint === 0) {
        if (game.rope) return 'Steer forward over the misty lantern sea and release on the upswing!';
        return game.canAttach()
          ? 'Jump toward the Lost Lanterns gantry ring and cast your thread (E).'
          : 'Walk to the Lost Lanterns dock edge facing the misty sea ring.';
      }
      if (m === 'shrouded') {
        if (game.chapter.tool === 'bell_west') {
          return game.chapter.counterweight.seated
            ? 'Memory Bell lowered! Press Tie (Q) to chime the first Vault link.'
            : 'Hold Pull (F) to haul the hanging West Memory Bell into its cradle.';
        }
        return game.canAttach()
          ? 'Attach to the West Memory Bell ring (E), then hold Pull (F).'
          : 'Look left on Echo Vault Terrace for the suspended West Memory Bell.';
      }
      if (m === 'first_linked') {
        if (game.chapter.tool === 'bridge') {
          return game.chapter.bridge.seated
            ? 'Vault Draw-Bridge aligned! Press Tie (Q) to lock the twin link.'
            : 'Hold Pull (F) to draw down the Echo Vault bridge.';
        }
        return game.canAttach()
          ? 'West Bell resonated! Now attach to the north Vault Bridge ring (E) and pull (F).'
          : 'Walk north to the Echo Vault edge facing the raised draw-bridge.';
      }
      if (m === 'vault_bridged') {
        if (game.checkpoint < 2) {
          return 'Walk across your Vault Draw-Bridge onto the Inner Archive island.';
        }
        if (game.atMemoryStone) {
          return "Press Interact (Enter / Listen) to uncover the Keeper's deepest fear.";
        }
        if (game.atArchiveSeal) {
          return 'Press Interact (Enter / Attune Seals) to resonate with the Archive Lock!';
        }
        return "Attune the Archive Seal Pedestal right (or read the Keeper's Fragment left).";
      }
      // m === 'archive_unsealed'
      if (game.atShrine) {
        return "Press Interact (Enter / Open Door) to part the twin leaves of the Keeper's Door!";
      }
      if (game.atMemoryStone) {
        return "Press Interact (Enter / Listen) to uncover the Keeper's deepest fear.";
      }
      if (game.rope) {
        return 'Release on the upswing and catch the second Vault Chasm ring!';
      }
      if (game.checkpoint < 3) {
        return game.canAttach()
          ? "Chain-swing across the Vault Chasm toward The Keeper's Door!"
          : 'Head north past the unsealed plinth toward the Vault Chasm rings.';
      }
      return "Step up to The Keeper's Door Altar to part the twin doors.";
    }
    if (ch === 4) {
      if (m === 'calm_restored') {
        return 'Golden skybeams quiet the storm while freed travelers celebrate around the Eye Beacon.';
      }
      if (game.checkpoint === 0) {
        if (game.rope) return 'Ride the swaying gantry anchor and release on the forward upswing!';
        return game.canAttach()
          ? 'Time your jump toward the moving storm ring and cast your thread (E).'
          : 'Walk north to the Windward Cliffs edge and watch the sliding gantry anchor.';
      }
      if (m === 'stormy') {
        if (game.chapter.tool === 'stabilizer') {
          return game.chapter.bridge.seated
            ? 'Skyway stabilized! Press Tie (Q) to brace the windward cables.'
            : 'Hold Pull (F) against the gale to haul the skyway mast flat onto the braces.';
        }
        return game.canAttach()
          ? 'Attach to the wind-tilted skyway ring (E), then hold Pull (F) to stabilize it.'
          : 'Walk north on Lightning Relay facing the lifted storm skyway.';
      }
      if (m === 'stabilized') {
        if (game.checkpoint < 2) {
          return "Walk across your stabilized skyway onto Traveler's Roost.";
        }
        if (game.atMemoryStone) {
          return 'Press Interact (Enter / Listen) to uncover how the old Loom failed.';
        }
        if (game.atTravelerShelter) {
          return 'Press Interact (Enter / Free Travelers) to open the storm shelter!';
        }
        return "Free the Stranded Travelers on the left (or inspect the Old Loom Memory right).";
      }
      // m === 'travelers_freed'
      if (game.atShrine) {
        return 'Press Interact (Enter / Calm the Eye) to ground the storm surge!';
      }
      if (game.atMemoryStone) {
        return 'Press Interact (Enter / Listen) to uncover how the old Loom failed.';
      }
      if (game.rope) {
        return 'Swing forward with the wind and catch the second moving storm ring midair!';
      }
      if (game.checkpoint < 3) {
        return game.canAttach()
          ? 'Time the dual moving gantry rings across the Eye Gorge!'
          : 'Head north past the rescued travelers toward the Eye Gorge.';
      }
      return 'Step onto the Eye Beacon Altar to quiet the storm.';
    }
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
        game.chapter.tool === 'counterweight' || game.chapter.tool === 'bell_west'
          ? game.chapter.counterweight.seated
          : game.chapter.tool === 'rotator'
          ? game.chapter.rotator.seated
          : game.chapter.bridge.seated,
      atShrine: game.atShrine,
      atSeedPedestal: game.atSeedPedestal,
      atMemoryStone: game.atMemoryStone,
      atPowerConduit: game.atPowerConduit,
      atTravelerShelter: game.atTravelerShelter,
      atArchiveSeal: game.atArchiveSeal,
      atOverloadClamp: game.atOverloadClamp,
      atFlexRelay: game.atFlexRelay,
      atOpenBeacon: Boolean(game.atOpenBeacon),
      atOpenLore: Boolean(game.atOpenLore),
      openBeaconName: game.atOpenBeacon?.name ?? '',
      openSparks: game.openSparks.size,
      openBeacons: game.openBeacons.size,
      openLore: game.openLore.size,
      openSparksTotal: OPEN_SPARKS.length,
      openBeaconsTotal: OPEN_BEACONS.length,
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
      } else if (chId === 3) {
        campaign.ch3Checkpoint = game.checkpoint;
        campaign.ch3Milestone = game.chapter.milestone;
        campaign.ch3MemoryRead = game.chapter.memoryRead;
        if (campaign.unlockedChapter < 3) campaign.unlockedChapter = 3;
        if (game.chapter.milestone === 'water_restored' && campaign.unlockedChapter < 4) {
          campaign.unlockedChapter = 4;
        }
      } else if (chId === 4) {
        campaign.ch4Checkpoint = game.checkpoint;
        campaign.ch4Milestone = game.chapter.milestone;
        campaign.ch4MemoryRead = game.chapter.memoryRead;
        if (campaign.unlockedChapter < 4) campaign.unlockedChapter = 4;
        if (game.chapter.milestone === 'calm_restored' && campaign.unlockedChapter < 5) {
          campaign.unlockedChapter = 5;
        }
      } else if (chId === 5) {
        campaign.ch5Checkpoint = game.checkpoint;
        campaign.ch5Milestone = game.chapter.milestone;
        campaign.ch5MemoryRead = game.chapter.memoryRead;
        if (campaign.unlockedChapter < 5) campaign.unlockedChapter = 5;
        if (game.chapter.milestone === 'door_opened' && campaign.unlockedChapter < 6) {
          campaign.unlockedChapter = 6;
        }
      } else if (chId === 6) {
        campaign.ch6Checkpoint = game.checkpoint;
        campaign.ch6Milestone = game.chapter.milestone;
        campaign.ch6MemoryRead = game.chapter.memoryRead;
        if (campaign.unlockedChapter < 6) campaign.unlockedChapter = 6;
        if (game.chapter.milestone === 'world_rewoven' && campaign.unlockedChapter < 7) {
          campaign.unlockedChapter = 7;
        }
      } else {
        campaign.openCheckpoint = game.checkpoint;
        campaign.openMilestone = game.chapter.milestone;
        campaign.openSparks = [...game.openSparks];
        campaign.openBeacons = [...game.openBeacons];
        campaign.openLore = [...game.openLore];
        campaign.openBridgeTied = game.chapter.openBridgeTied;
        campaign.unlockedChapter = 7;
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
    } else if (e === 'spark_found') {
      menderAudio.spark();
      save();
      notice = `${game.lastOpenSparkFound?.label ?? 'Golden Spark'} collected (${game.openSparks.size}/${OPEN_SPARKS.length})!`;
      noticeUntil = time + 3.8;
    } else if (e === 'beacon_lit') {
      menderAudio.routed();
      save();
      notice = game.lastOpenBeaconLit?.message ?? 'Biome Beacon woven toward the Spire!';
      noticeUntil = time + 5.5;
    } else if (e === 'lore_read') {
      menderAudio.memory();
      save();
      notice = game.lastOpenLoreRead?.quote ?? 'Story fragment discovered!';
      noticeUntil = time + 7.5;
    } else if (e === 'aeral_united') {
      menderAudio.restored();
      campaign.unlockedChapter = 7;
      save();
      incrementGamePlayCount('project-mender');
      setGameBestScore('project-mender', 24);
      notice = 'All 4 Biome Beacons woven! Skybeams unite the Aeral Archipelago!';
      noticeUntil = time + 6;
      setMode('complete');
    } else if (
      e === 'tied' ||
      e === 'bridged' ||
      e === 'rotated' ||
      e === 'stabilized' ||
      e === 'first_linked' ||
      e === 'vault_bridged' ||
      e === 'rewoven_bridge'
    ) {
      menderAudio.tie();
      save();
      notice =
        e === 'rewoven_bridge'
          ? "Flexible Loom bridge woven! Cross onto The Keeper's Trial."
          : e === 'vault_bridged'
          ? 'Echo Vault Draw-Bridge unlocked! Cross onto Inner Archive.'
          : e === 'first_linked'
          ? 'West Memory Bell tuned! Now draw down the Vault Bridge north.'
          : e === 'stabilized'
          ? "Skyway cables braced against the gale! Cross onto Traveler's Roost."
          : e === 'rotated'
          ? 'Gear-bridge pawls locked! Cross the gears to Heart of the Mill.'
          : e === 'bridged'
          ? game.level.chapterId === 7
            ? 'Living Vine Bridge woven! North Grove shortcut linked.'
            : 'Living Bough woven across the chasm! Cross to Hollow Heart.'
          : 'Bridge knotted to the socket! Cross to Lantern House.';
      noticeUntil = time + 4.5;
    } else if (e === 'unloaded') {
      menderAudio.linkCut();
      save();
      notice = 'Overloaded rigid clamp released safely! Now draw down the flexible Loom bridge.';
      noticeUntil = time + 5;
    } else if (e === 'archive_unsealed') {
      menderAudio.routed();
      save();
      notice = "Archive Seals attuned! Chain-swing north to part The Keeper's Door.";
      noticeUntil = time + 5;
    } else if (e === 'trial_aligned') {
      menderAudio.routed();
      save();
      notice = 'Flexible Network balanced! Cross the golden Loom threads to finish weaving.';
      noticeUntil = time + 5;
    } else if (e === 'travelers_freed') {
      menderAudio.travelersFreed();
      save();
      notice = 'Travelers freed! Twin Eye Gorge storm-anchors are open — ride them across.';
      noticeUntil = time + 5;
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
          : game.chapter.tool === 'counterweight' || game.chapter.tool === 'bell_west'
          ? 'Hold Pull (F) until the weight seats onto its base cradle before tying.'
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
        game.level.chapterId === 6
          ? 'Keeper Heart: "If threads can stretch and yield, nothing breaks when islands drift. Show me a home that bends without snapping."'
          : game.level.chapterId === 5
          ? 'Keeper Fragment: "Every celebration ended in farewells. I forged a thousand brass threads so nobody in Aeral would ever drift apart."'
          : game.level.chapterId === 4
          ? 'Keeper Memory II: "When gale-winds snapped the outer relays, the old Loom poured ten valleys’ voltage through a single rigid spine—and sheared the sky-anchors clean in two."'
          : game.level.chapterId === 3
          ? 'Keeper Memory I: "The millwheels sang for three valleys. When one harvest failed, I swore I would lock the gates forever—and wound the main gear tighter."'
          : 'Keeper Memory: "When the river shifted, I bound the roots tight—yet only bending branches survive."';
      noticeUntil = time + 7.5;
    } else if (
      e === 'restored' ||
      e === 'revived' ||
      e === 'water_restored' ||
      e === 'calm_restored' ||
      e === 'door_opened' ||
      e === 'world_rewoven'
    ) {
      menderAudio.restored();
      if (e === 'world_rewoven') campaign.unlockedChapter = 7;
      else if (e === 'door_opened' && campaign.unlockedChapter < 6) campaign.unlockedChapter = 6;
      else if (e === 'calm_restored' && campaign.unlockedChapter < 5) campaign.unlockedChapter = 5;
      else if (e === 'water_restored' && campaign.unlockedChapter < 4) campaign.unlockedChapter = 4;
      else if (e === 'revived' && campaign.unlockedChapter < 3) campaign.unlockedChapter = 3;
      else if (campaign.unlockedChapter < 2) campaign.unlockedChapter = 2;
      save();
      incrementGamePlayCount('project-mender');
      setGameBestScore(
        'project-mender',
        e === 'world_rewoven'
          ? 18
          : e === 'door_opened'
          ? 15
          : e === 'calm_restored'
          ? 12
          : e === 'water_restored'
          ? 9
          : e === 'revived'
          ? 6
          : 3,
      );
      notice =
        e === 'world_rewoven'
          ? 'The Last Thread holds gentle and alive — Aeral blooms as A World Rewoven!'
          : e === 'door_opened'
          ? "The Keeper's Door parts in golden stillness — enter the heart of the Fractured Loom!"
          : e === 'calm_restored'
          ? 'The storm breaks into clear golden light — every traveler reaches the Eye safely!'
          : e === 'water_restored'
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
      } else if (nextChapter === 3) {
        campaign.ch3Checkpoint = 0;
        campaign.ch3Milestone = 'stopped';
        campaign.ch3MemoryRead = false;
      } else if (nextChapter === 4) {
        campaign.ch4Checkpoint = 0;
        campaign.ch4Milestone = 'stormy';
        campaign.ch4MemoryRead = false;
      } else if (nextChapter === 5) {
        campaign.ch5Checkpoint = 0;
        campaign.ch5Milestone = 'shrouded';
        campaign.ch5MemoryRead = false;
      } else if (nextChapter === 6) {
        campaign.ch6Checkpoint = 0;
        campaign.ch6Milestone = 'overloaded';
        campaign.ch6MemoryRead = false;
      } else {
        campaign.openCheckpoint = 0;
        campaign.openMilestone = 'exploring';
        campaign.openSparks = [];
        campaign.openBeacons = [];
        campaign.openLore = [];
        campaign.openBridgeTied = false;
      }
    }
    const cp =
      nextChapter === 7
        ? campaign.openCheckpoint
        : nextChapter === 6
        ? campaign.ch6Checkpoint
        : nextChapter === 5
        ? campaign.ch5Checkpoint
        : nextChapter === 4
        ? campaign.ch4Checkpoint
        : nextChapter === 3
        ? campaign.ch3Checkpoint
        : nextChapter === 2
        ? campaign.ch2Checkpoint
        : savedCh1.checkpoint;
    const ms =
      nextChapter === 7
        ? campaign.openMilestone
        : nextChapter === 6
        ? campaign.ch6Milestone
        : nextChapter === 5
        ? campaign.ch5Milestone
        : nextChapter === 4
        ? campaign.ch4Milestone
        : nextChapter === 3
        ? campaign.ch3Milestone
        : nextChapter === 2
        ? campaign.ch2Milestone
        : savedCh1.milestone;
    game = new Playground(targetLevel, cp, ms);
    if (nextChapter === 2) game.chapter.memoryRead = campaign.ch2MemoryRead;
    if (nextChapter === 3) game.chapter.memoryRead = campaign.ch3MemoryRead;
    if (nextChapter === 4) game.chapter.memoryRead = campaign.ch4MemoryRead;
    if (nextChapter === 5) game.chapter.memoryRead = campaign.ch5MemoryRead;
    if (nextChapter === 6) game.chapter.memoryRead = campaign.ch6MemoryRead;
    if (nextChapter === 7) {
      game.hydrateOpenWorld(
        campaign.openSparks,
        campaign.openBeacons,
        campaign.openLore,
        campaign.openBridgeTied,
      );
    }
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
        } else if (ch === 3) {
          game.chapter.milestone = 'stopped';
          game.chapter.memoryRead = false;
        } else if (ch === 4) {
          game.chapter.milestone = 'stormy';
          game.chapter.memoryRead = false;
        } else if (ch === 5) {
          game.chapter.milestone = 'shrouded';
          game.chapter.memoryRead = false;
        } else if (ch === 6) {
          game.chapter.milestone = 'overloaded';
          game.chapter.memoryRead = false;
        } else {
          game.chapter.milestone = 'exploring';
          game.openSparks.clear();
          game.openBeacons.clear();
          game.openLore.clear();
          game.chapter.openBridgeTied = false;
          game.chapter.reset();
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
