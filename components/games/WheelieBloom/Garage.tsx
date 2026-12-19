import { useEffect, useRef, useState } from 'react';
import { Check, Flag, LockKeyhole, X } from 'lucide-react';
import { bikes, missionsFor, routes, rankFor, unlocks, type GarageTab } from '@/lib/games/wheelie-bloom/career';
import type { WheelieBloomHudSnapshot } from '@/lib/games/wheelie-bloom/types';

export function RideProgress({ hud }: { hud: WheelieBloomHudSnapshot }) {
  const { xp } = hud.career;
  const nextUnlock = unlocks.find(u => u.xp > xp);
  const justUnlocked = unlocks.filter(u => u.xp > xp - hud.earnedXp && u.xp <= xp);
  const { current, next } = rankFor(hud.score);
  return (
    <div className="wb-reward">
      <div className="flex items-center justify-between gap-2">
        <strong className="wb-display text-lg text-[#ffd34e]">{current.name} rider</strong>
        <span className="font-bold text-[#72f8cd]">+{hud.earnedXp} XP</span>
      </div>
      {next ? (next.points - hud.score).toLocaleString() + ' points to ' + next.name : 'Top rank reached!'}
      <div className="wb-meter"><div style={{width: (nextUnlock ? xp / nextUnlock.xp * 100 : 100) + '%'}} /></div>
      {justUnlocked.length ? 'Unlocked ' + justUnlocked.map(u => u.name).join(' & ') :
        nextUnlock ? (nextUnlock.xp - xp) + ' XP to ' + nextUnlock.name : 'All garage items unlocked'}
      {hud.diamonds > 0 && <span className="float-right text-[#73e9ff]">◆ {hud.diamonds}</span>}
    </div>
  );
}

export default function Garage({ hud, equip, close }: {
  hud: WheelieBloomHudSnapshot;
  equip: (slot: GarageTab, index: number) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [slot, setSlot] = useState<GarageTab>('bike');
  const { career, day } = hud;
  const items = slot === 'bike' ? bikes : routes;
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} data-wb-ui="true" className="wb-dialog" aria-label="Garage and missions" onClose={close}>
      <div className="flex items-center justify-between">
        <h2 className="wb-display text-3xl text-[#ffd34e]">Garage</h2>
        <span className="wb-display ml-auto text-lg text-[#6ff7da]">{career.xp} XP</span>
        <button type="button" className="wb-icon" onClick={close} aria-label="Close garage"><X size={19} /></button>
      </div>
      <div className="my-3 flex gap-2">
        {(['bike', 'route'] as const).map(type => (
          <button key={type} className="wb-control wb-display flex-1" aria-pressed={type === slot}
            onClick={() => setSlot(type)}>{type === 'bike' ? 'Bikes' : 'Routes'}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {items.map((item, i) => {
          const locked = item.xp > career.xp;
          const equipped = career[slot] === i;
          const color = 'colors' in item ? item.colors.bikeRed : item.light;
          return <button key={item.name} className="wb-item" aria-pressed={equipped} disabled={locked}
            onClick={() => equip(slot, i)}>
            <span className="wb-swatch" style={{ background: 'colors' in item ?
              'linear-gradient(120deg,' + color + ' 55%,' + item.colors.bikeRedLight + ' 56% 68%,' + item.colors.bikeRedDark + ' 69%)' :
              'linear-gradient(' + item.sky + ',' + item.horizon + ',' + color + ')' }} />
            <span className="wb-display">{item.name}</span>
            <small>{locked ? <><LockKeyhole size={11} /> {item.xp} XP</> :
              equipped ? <><Check size={12} /> Equipped</> : 'Equip'}</small>
          </button>;
        })}
      </div>
      <h3 className="wb-display mb-2 mt-4 flex items-center gap-2 text-xl"><Flag size={16} /> Daily missions</h3>
      {missionsFor(day).map(goal => {
        const done = career.day === day && career.completed.includes(goal.key);
        return <div className="wb-goal" key={goal.key}>
          <span>{goal.text}</span><strong>{done ? 'Done' : '+75 XP'}</strong>
        </div>;
      })}
      <p className="mt-3 text-xs leading-relaxed text-[#b9c6e3]">Finish a ride for 50 XP plus 4 XP per hit, up to 100 extra. Each diamond adds 25 XP. Missions reset at midnight UTC. All upgrades are cosmetic.</p>
    </dialog>
  );
}
