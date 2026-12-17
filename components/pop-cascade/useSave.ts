'use client';

import { useCallback, useEffect, useState } from 'react';
import { popAudio } from '@/lib/pop-cascade/audio';
import {
  DEFAULT_SAVE,
  loadPopCascadeSave,
  savePopCascadeSave,
} from '@/lib/pop-cascade/storage';
import type { PopCascadeSaveV1 } from '@/lib/pop-cascade/types';

export function useSave() {
  const [save, setSave] = useState<PopCascadeSaveV1>(() => loadPopCascadeSave());

  useEffect(() => {
    popAudio.setSoundEnabled(save.sound);
  }, [save.sound]);

  const toggleSound = useCallback(() => {
    popAudio.unlock();
    setSave((prev) => {
      const next: PopCascadeSaveV1 = { ...prev, sound: !prev.sound };
      popAudio.setSoundEnabled(next.sound);
      savePopCascadeSave(next);
      return next;
    });
  }, []);

  const recordRunEnd = useCallback(
    (roundsCleared: number, bestDropInRun: number, won: boolean) => {
      setSave((prev) => {
        const next: PopCascadeSaveV1 = {
          bestRound: Math.max(prev.bestRound, roundsCleared),
          bestDrop: Math.max(prev.bestDrop, Math.floor(bestDropInRun)),
          runs: prev.runs + 1,
          wins: prev.wins + (won ? 1 : 0),
          sound: prev.sound,
        };
        savePopCascadeSave(next);
        return next;
      });
    },
    [],
  );

  const resetForSession = useCallback(() => {
    setSave(loadPopCascadeSave() || DEFAULT_SAVE);
  }, []);

  return { save, toggleSound, recordRunEnd, resetForSession };
}
