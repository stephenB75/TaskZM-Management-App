import { useEffect, useMemo, useState } from 'react';
import { MILLISECONDS_PER_MINUTE } from '../lib/business-constants';
import { TIMING_CONSTANTS } from '../lib/timing-constants';
import { getDateString } from '../lib/utils';
import type { Task } from '../types';

const startOf = (task: Task): number => new Date(task.scheduledDate as string).getTime();

/** The task happening now, or the next one to start. */
function findUpNext(tasks: Task[], now: Date): Task | null {
  const nowMs = now.getTime();
  return (
    tasks
      .filter((task) => task.status !== 'done' && task.scheduledDate)
      .filter((task) => startOf(task) + (task.estimatedTime ?? 0) * MILLISECONDS_PER_MINUTE >= nowMs)
      .sort((a, b) => startOf(a) - startOf(b))[0] ?? null
  );
}

/** What the timeline leads with, and the day it is on (`YYYY-MM-DD`). Moves on as tasks change and time passes. */
export function useUpNext(tasks: Task[]): { now: Date; upNext: Task | null; dayKey: string } {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => setTick((value) => value + 1), TIMING_CONSTANTS.intervals.timeUpdate);
    return () => clearInterval(interval);
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => new Date(), [tasks, tick]);
  const upNext = useMemo(() => findUpNext(tasks, now), [tasks, now]);
  // A task that began yesterday and is still running belongs to today.
  const day = upNext && startOf(upNext) > now.getTime() ? new Date(startOf(upNext)) : now;
  return { now, upNext, dayKey: getDateString(day) };
}
