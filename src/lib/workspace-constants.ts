/** Workspace switching: text and storage names. */

export const WORKSPACE_STORAGE = {
  /** { userId, workspaceId } of the workspace open on this device. */
  active: 'taskzm_active_workspace',
  /** Last known workspace list, so names and roles are there before the first response. */
  list: 'taskzm_workspaces',
  /** Saved copy of an inactive workspace's local data, followed by its id. */
  snapshotPrefix: 'taskzm_workspace_data_',
} as const;

/** Matches WORKSPACE_NAME_MAX_LENGTH in the edge function's workspace-access.ts. */
export const WORKSPACE_NAME_MAX_LENGTH = 60;

export const WORKSPACE_ROLE_LABELS = { admin: 'Admin', member: 'Member', viewer: 'View only' } as const;

export const WORKSPACE_UI_TEXT = {
  title: 'Workspaces',
  description: 'Each workspace has its own tasks, folders, settings and people.',
  switchTo: (name: string) => `Open ${name}`,
  owner: 'Owner',
  current: 'Open now',
  rename: 'Rename',
  leave: 'Leave',
  delete: 'Delete',
  save: 'Save',
  cancel: 'Cancel',
  nameLabel: 'Workspace name',
  newLabel: 'New workspace',
  newPlaceholder: 'For example, Client work',
  create: 'Create',
  createLocked: 'Create with Pro Yearly',
  confirmLeaveTitle: (name: string) => `Leave ${name}?`,
  confirmLeaveBody: "You will lose access to its tasks. An admin can invite you again.",
  confirmDeleteTitle: (name: string) => `Delete ${name}?`,
  confirmDeleteBody: 'Its tasks, folders and teams are deleted for everyone in it. This cannot be undone.',
  offline: 'Connect to the internet to change workspaces',
  unsaved: 'Some changes have not reached the server yet. Try again when they have synced.',
  failed: 'That did not work. Please try again.',
  viewOnlyTitle: 'View-only access',
  viewOnlyBody: 'Ask a workspace admin if you need to make changes here.',
} as const;
