import { useTasks } from '../contexts/TaskContext';
import { usePermissions } from './usePermissions';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../lib/native-haptics';
import type { Task } from '../types';

/** Completion check shared by the planner's task rows and week blocks. */
export function useToggleTaskDone(task: Task): { done: boolean; canToggle: boolean; toggle: () => void } {
  const { updateTask } = useTasks();
  const { canEditTask } = usePermissions();
  const done = task.status === 'done';

  const toggle = () => {
    if (!canEditTask) return;
    if (done) {
      void triggerSelectionHaptic();
      void updateTask(task.id, { status: 'todo', completedAt: null });
      return;
    }
    void triggerSuccessHaptic();
    void updateTask(task.id, { status: 'done', completedAt: new Date().toISOString() });
  };

  return { done, canToggle: canEditTask, toggle };
}
