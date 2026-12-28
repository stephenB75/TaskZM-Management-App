import { useSyncExternalStore } from 'react';
import { getWorkspaces, subscribeToWorkspaces, type Workspace } from '../lib/workspace-session';

/** The user's workspaces, the open one first. */
export function useWorkspaces(): { workspaces: Workspace[]; activeWorkspace: Workspace | undefined } {
  const workspaces = useSyncExternalStore(subscribeToWorkspaces, getWorkspaces);
  return { workspaces, activeWorkspace: workspaces[0] };
}
