import { useEffect, useRef, useState } from 'react';
import Storage from 'expo-sqlite/kv-store';
import type { Today } from './ledger';

type Progress = 'new' | 'started' | 'done';
const key = 'tabi.setup.v1';

function readProgress(): Progress {
  try {
    const saved = Storage.getItemSync(key);
    return saved === 'started' || saved === 'done' ? saved : 'new';
  } catch (error) {
    console.warn('Tabi could not read setup progress.', error);
    return 'new';
  }
}

export function useSetupProgress(today: Today | null, loading: boolean) {
  const [progress, setProgress] = useState(readProgress);
  const pendingWrite = useRef(Promise.resolve());

  useEffect(() => {
    if (!today || loading || progress === 'done') return;
    if (progress === 'new') {
      setProgress(today.period || today.fareSchedule ? 'done' : 'started');
    } else if (today.period && today.fareSchedule) {
      setProgress('done');
    }
  }, [today, loading, progress]);

  useEffect(() => {
    if (progress === 'new') return;
    pendingWrite.current = pendingWrite.current.then(() => Storage.setItem(key, progress)).catch((error) => {
      console.warn('Tabi could not save setup progress.', error);
    });
  }, [progress]);

  const step: 'allowance' | 'fare' | null = progress !== 'started' || !today ? null
    : !today.period ? 'allowance' : !today.fareSchedule ? 'fare' : null;
  return { step, skip: () => setProgress('done') };
}
