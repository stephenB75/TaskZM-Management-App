import { useSyncExternalStore } from 'react';
import { useTasks } from '../contexts/TaskContext';
import { getTaskColorsVersion, subscribeTaskColors, taskColor } from '../lib/task-colors';
import type { Task } from '../types';

/** The task's own color, never one used by the user's calendar events. */
export function useTaskColor(task: Task): string {
  const { tasks } = useTasks();
  useSyncExternalStore(subscribeTaskColors, getTaskColorsVersion);
  return taskColor(task, tasks);
}
