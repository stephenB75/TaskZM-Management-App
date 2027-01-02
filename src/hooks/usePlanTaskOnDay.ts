import { useCallback } from 'react';
import { useTasks } from '../contexts/TaskContext';
import { triggerSuccessHaptic } from '../lib/native-haptics';
import { categoryWindows, DEFAULT_TASK_WINDOW, nextFreeStart } from '../lib/schedule-guard';
import { toConflictCalendarEvents, type ConflictCalendarEvent } from '../lib/time-conflict';
import { MINUTES_PER_HOUR } from '../lib/business-constants';
import type { Task } from '../types';

/** Puts a task on a day at its first time that is clear of other tasks and calendar events, or returns null when the day is full. */
export function usePlanTaskOnDay() {
  const { tasks, updateTask, hoursSettings } = useTasks();

  return useCallback(async (task: Task, day: Date, events: ConflictCalendarEvent[]): Promise<Date | null> => {
    const windowFor = categoryWindows(hoursSettings);
    const opensAt = (windowFor(task, day) ?? DEFAULT_TASK_WINDOW).start;
    const opening = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(opensAt / MINUTES_PER_HOUR), opensAt % MINUTES_PER_HOUR);
    const now = new Date();
    const slot = nextFreeStart(task, opening > now ? opening : now, {
      tasks,
      events: toConflictCalendarEvents(events),
      // The user picked this day, so a full day gives null instead of moving on to the next one.
      until: day,
      windowFor,
    });
    if (!slot) return null;
    await updateTask(task.id, { scheduledDate: slot.toISOString() });
    void triggerSuccessHaptic();
    return slot;
  }, [hoursSettings, tasks, updateTask]);
}
