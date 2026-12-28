/**
 * Which workspace is open on this device.
 *
 * The app keeps one set of local data (tasks, folders, settings, unsent changes). Opening another
 * workspace sets that data aside, restores the other workspace's copy, and reloads the app, so
 * nothing from one workspace can be shown in, or uploaded to, another.
 */
import { freezeLocalStorage } from './utils';
import { logger } from './logger';
import { ROLLOVER_UI_TEXT } from './notification-constants';
import { WORKSPACE_STORAGE, WORKSPACE_UI_TEXT } from './workspace-constants';

export interface Workspace {
  id: string;
  name: string;
  role?: 'admin' | 'member' | 'viewer';
  isOwner?: boolean;
  isPrimary?: boolean;
}

export const PENDING_DELETES_KEY = 'pending_task_deletes';
export const PENDING_SAVES_KEY = 'pending_task_saves';

/** Local data that belongs to the open workspace. */
const WORKSPACE_DATA_KEYS = [
  'tasks',
  'projects',
  'folders',
  'availableTags',
  'hoursSettings',
  'rolloverSettings',
  'taskzm_team_members',
  ROLLOVER_UI_TEXT.lastCheckStorageKey,
  PENDING_DELETES_KEY,
  PENDING_SAVES_KEY,
] as const;

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    logger.warn('Could not store workspace state', error);
  }
}

// ---------------------------------------------------------------------------
// Workspace list
// ---------------------------------------------------------------------------

let workspaces: Workspace[] = readJson<Workspace[]>(WORKSPACE_STORAGE.list) ?? [];
const listeners = new Set<() => void>();

export const getWorkspaces = (): Workspace[] => workspaces;

export function subscribeToWorkspaces(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The open workspace; the list always starts with it. */
export const getActiveWorkspace = (): Workspace | undefined => workspaces[0];

export const isViewOnly = (): boolean => getActiveWorkspace()?.role === 'viewer';

/** Forget everything on sign-out (the stored copy is cleared with the rest of the user's data). */
export function resetWorkspaces(): void {
  publish([]);
}

function publish(next: Workspace[]): void {
  workspaces = next;
  listeners.forEach((listener) => listener());
}

// ---------------------------------------------------------------------------
// Opening a workspace
// ---------------------------------------------------------------------------

type ActiveRecord = { userId: string; workspaceId: string };

function hasUnsentChanges(): boolean {
  return [PENDING_DELETES_KEY, PENDING_SAVES_KEY].some((key) => (readJson<unknown[]>(key) ?? []).length > 0);
}

/** Set the open workspace's local data aside under its id. */
function saveSnapshot(workspaceId: string): void {
  const data = Object.fromEntries(
    WORKSPACE_DATA_KEYS.map((key) => [key, localStorage.getItem(key)]).filter(([, value]) => value !== null),
  );
  const key = `${WORKSPACE_STORAGE.snapshotPrefix}${workspaceId}`;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    // Out of space. The server has everything, unless some changes were never sent.
    localStorage.removeItem(key);
    if (hasUnsentChanges()) throw new Error(WORKSPACE_UI_TEXT.unsaved);
    logger.warn('No room for a local copy of the workspace; it will be downloaded again', error);
  }
}

function restoreSnapshot(workspaceId: string): void {
  const key = `${WORKSPACE_STORAGE.snapshotPrefix}${workspaceId}`;
  const data = readJson<Record<string, string>>(key) ?? {};
  localStorage.removeItem(key);
  for (const dataKey of WORKSPACE_DATA_KEYS) {
    if (typeof data[dataKey] === 'string') localStorage.setItem(dataKey, data[dataKey]);
    else localStorage.removeItem(dataKey);
  }
}

/** Swap local data to another workspace. The caller must reload the page right after. */
function activate(userId: string, workspaceId: string, keepCurrent: boolean): void {
  const current = readJson<ActiveRecord>(WORKSPACE_STORAGE.active);
  if (current?.workspaceId === workspaceId) return;
  if (keepCurrent && current) saveSnapshot(current.workspaceId);
  restoreSnapshot(workspaceId);
  writeJson(WORKSPACE_STORAGE.active, { userId, workspaceId } satisfies ActiveRecord);
  // Saves still in flight, and the save on page unload, belong to the workspace being closed.
  freezeLocalStorage();
}

/** Open another workspace and reload. Throws when unsent changes could not be kept. */
export function openWorkspace(workspaceId: string): void {
  const current = readJson<ActiveRecord>(WORKSPACE_STORAGE.active);
  if (!current || current.workspaceId === workspaceId) return;
  activate(current.userId, workspaceId, true);
  window.location.reload();
}

/** After accepting an invitation: make the joined workspace the one that opens next. */
export function openWorkspaceOnNextLoad(userId: string, workspaceId: string): void {
  const current = readJson<ActiveRecord>(WORKSPACE_STORAGE.active);
  if (current?.userId !== userId) return;
  try {
    activate(userId, workspaceId, true);
  } catch (error) {
    logger.warn('Keeping the current workspace open', error);
  }
}

/** Drop the open workspace's local data (it was left or deleted) and open another one. */
export function closeWorkspace(nextWorkspaceId: string): void {
  const current = readJson<ActiveRecord>(WORKSPACE_STORAGE.active);
  if (!current) return;
  activate(current.userId, nextWorkspaceId, false);
  window.location.reload();
}

export function forgetWorkspaceData(workspaceId: string): void {
  localStorage.removeItem(`${WORKSPACE_STORAGE.snapshotPrefix}${workspaceId}`);
}

/**
 * Take a fresh list from the server and return it with the open workspace first. If the open
 * workspace is gone (removed, left on another device, deleted), its data is dropped and the
 * user's own workspace opens instead.
 */
export function applyServerWorkspaces(list: Workspace[], userId?: string): Workspace[] {
  if (list.length === 0) return list;
  const current = readJson<ActiveRecord>(WORKSPACE_STORAGE.active);
  const belongsToUser = Boolean(current && userId && current.userId === userId);

  if (userId && !belongsToUser) {
    writeJson(WORKSPACE_STORAGE.active, { userId, workspaceId: list[0].id } satisfies ActiveRecord);
  }

  const active = belongsToUser ? list.find((workspace) => workspace.id === current?.workspaceId) : list[0];
  if (!active) {
    closeWorkspace(list[0].id);
    return list;
  }
  const ordered = [active, ...list.filter((workspace) => workspace !== active)];
  writeJson(WORKSPACE_STORAGE.list, ordered);
  publish(ordered);
  return ordered;
}
