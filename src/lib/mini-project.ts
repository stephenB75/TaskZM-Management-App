/**
 * Mini projects on the calendar: each step is its own task, linked to the others by `task.miniProject`.
 * Pure helpers for naming, grouping and ordering those steps.
 */

import { MILLISECONDS_PER_MINUTE } from './business-constants';
import { getTaskSchedulingMinutes } from './daily-hours-utils';
import { MINI_PROJECT_TEXT } from './navigation-constants';
import type { Task } from '../types';

/** "Redo the website · step 2 of 5", or null for an ordinary task. */
export function miniProjectLabel(task: Task): string | null {
  const project = task.miniProject;
  return project ? MINI_PROJECT_TEXT.stepOf(project.title, project.step, project.steps) : null;
}

/** A step's title with its project, for places with no room for a label ("Pack (Japan trip)"). */
export function titleWithProject(task: Task): string {
  return task.miniProject ? `${task.title} (${task.miniProject.title})` : task.title;
}

/** Every saved step of the same mini project, in order. */
export function miniProjectSteps(tasks: Task[], task: Task): Task[] {
  const id = task.miniProject?.id;
  if (!id) return [];
  return tasks
    .filter((item) => item.miniProject?.id === id)
    .sort((a, b) => (a.miniProject?.step ?? 0) - (b.miniProject?.step ?? 0));
}

/**
 * The scheduler places tasks without knowing that steps follow each other. Hand the times it found for one project
 * back out in step order, when every step fits the time it would get.
 */
export function keepStepOrder<T extends { task: Task; scheduledDate: Date }>(plan: T[]): T[] {
  const projects = new Map<string, T[]>();
  for (const item of plan) {
    const id = item.task.miniProject?.id;
    if (id) projects.set(id, [...(projects.get(id) ?? []), item]);
  }
  const next = new Map<T, T>();
  for (const items of projects.values()) {
    const bySlot = [...items].sort((a, b) => a.scheduledDate.getTime() - b.scheduledDate.getTime());
    const byStep = [...items].sort((a, b) => (a.task.miniProject?.step ?? 0) - (b.task.miniProject?.step ?? 0));
    const fits = byStep.every((item, index) => getTaskSchedulingMinutes(item.task, { useCachedAIAnalysis: true }) <= getTaskSchedulingMinutes(bySlot[index].task, { useCachedAIAnalysis: true }));
    if (!fits) continue;
    byStep.forEach((item, index) => {
      const { scheduledDate } = bySlot[index];
      const task = item.task.scheduledDate ? { ...item.task, scheduledDate: scheduledDate.toISOString() } : item.task;
      next.set(item, { ...item, task, scheduledDate });
    });
  }
  return plan.map((item) => next.get(item) ?? item);
}

export function endOfSlot(start: string | Date, minutes: number): Date {
  return new Date(new Date(start).getTime() + minutes * MILLISECONDS_PER_MINUTE);
}
