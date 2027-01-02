import { useEffect, useMemo, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useTasks } from '../contexts/TaskContext';
import { TWO_WEEKS_DAYS } from '../lib/business-constants';
import { logger } from '../lib/logger';
import { CALENDAR_MOVE_UI_TEXT } from '../lib/notification-constants';
import { formatPlannedWhen } from '../lib/planner-chat';
import { categoryWindows, movesOffCalendarEvents } from '../lib/schedule-guard';
import { toConflictCalendarEvents } from '../lib/time-conflict';
import { TIMING_CONSTANTS } from '../lib/timing-constants';
import { toast } from '../lib/toast-wrapper';
import { dateStringToLocalDate, getDateString } from '../lib/utils';
import { getActiveWorkspace } from '../lib/workspace-session';
import { useCalendarEvents } from './useCalendarEvents';
import { usePermissions } from './usePermissions';

/**
 * Keeps upcoming tasks off calendar events. When an event is synced onto a task, or a task ends up on an event, the
 * task moves to the next free time and the user is told. Tasks that only overlap each other are left alone.
 */
export function useTasksClearOfEvents(): void {
  const { user } = useAuth();
  const { tasks, updateTask, hoursSettings } = useTasks();
  const { canEditTask } = usePermissions();
  const today = getDateString(new Date());
  const { start, end } = useMemo(() => {
    const first = dateStringToLocalDate(today);
    const last = new Date(first);
    last.setDate(last.getDate() + TWO_WEEKS_DAYS);
    return { start: first, end: last };
  }, [today]);
  const { events } = useCalendarEvents(start, end);

  const latest = useRef({ tasks, updateTask });
  latest.current = { tasks, updateTask };
  const running = useRef(false);
  /** Task id to the time it was last moved from, so a move that didn't save isn't tried over and over. */
  const attempted = useRef(new Map<string, string>());

  useEffect(() => {
    if (!canEditTask || events.length === 0) return;
    const timer = window.setTimeout(async () => {
      if (running.current) return;
      const current = latest.current.tasks;
      for (const [id, from] of attempted.current) {
        if (current.find((task) => task.id === id)?.scheduledDate !== from) attempted.current.delete(id);
      }
      const isShared = getActiveWorkspace()?.isOwner === false;
      const moves = movesOffCalendarEvents({
        tasks: current,
        events: toConflictCalendarEvents(events),
        now: new Date(),
        until: end,
        windowFor: categoryWindows(hoursSettings),
        // This is the user's own calendar, so it only moves the user's own tasks.
        canMove: (task) => {
          if (attempted.current.has(task.id)) return false;
          if (task.assignedTo?.length) return Boolean(user?.id && task.assignedTo.includes(user.id));
          return !isShared || task.createdBy === user?.id;
        },
      });
      if (moves.length === 0) return;
      running.current = true;
      try {
        for (const { task, to } of moves) {
          attempted.current.set(task.id, task.scheduledDate as string);
          await latest.current.updateTask(task.id, { scheduledDate: to.toISOString() });
        }
        const [first] = moves;
        toast.warning(
          moves.length === 1 ? CALENDAR_MOVE_UI_TEXT.movedOne(first.task.title, formatPlannedWhen(first.to)) : CALENDAR_MOVE_UI_TEXT.movedMany(moves.length),
          {
            description: moves.length === 1
              ? CALENDAR_MOVE_UI_TEXT.reason(first.eventTitle)
              : moves.map(({ task, to }) => CALENDAR_MOVE_UI_TEXT.listed(task.title, formatPlannedWhen(to))).join('\n'),
          },
        );
      } catch (error) {
        logger.warn('Could not move a task off a calendar event', error);
      } finally {
        running.current = false;
      }
    }, TIMING_CONSTANTS.delays.taskContext);
    return () => window.clearTimeout(timer);
  }, [canEditTask, end, events, hoursSettings, tasks, user?.id]);
}
