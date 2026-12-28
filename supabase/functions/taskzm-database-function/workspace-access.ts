/**
 * Workspace membership and roles.
 *
 * Every workspace route goes through `workspaceGuard` / `teamGuard` (registered in index.ts), so
 * what a role may do is decided here and not in the app. The app only hides what would be refused.
 *
 * Roles: the owner and admins manage people and teams, members edit content, viewers read.
 */
import * as kv from "./kv_store.tsx";

export type WorkspaceRole = 'admin' | 'member' | 'viewer';

export interface WorkspaceSummary {
  id: string;
  name: string;
  role: WorkspaceRole;
  isOwner: boolean;
  isPrimary: boolean;
}

export const DEFAULT_WORKSPACE_ROLE: WorkspaceRole = 'member';
export const WORKSPACE_NAME_MAX_LENGTH = 60;
/** Workspaces one person may own, including the one created with their account. */
export const MAX_OWNED_WORKSPACES = 20;

const DEFAULT_WORKSPACE_NAME = 'My Workspace';
const ROLE_RANK: Record<WorkspaceRole, number> = { viewer: 0, member: 1, admin: 2 };
const READ_METHODS = new Set(['GET', 'HEAD']);

export function isWorkspaceRole(value: unknown): value is WorkspaceRole {
  return typeof value === 'string' && Object.hasOwn(ROLE_RANK, value);
}

export function normalizeWorkspaceName(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, WORKSPACE_NAME_MAX_LENGTH) : '';
}

export function parseJson<T>(value: unknown, fallback: T): T {
  if (value === null || value === undefined) return fallback;
  if (typeof value !== 'string') return value as T;
  try {
    return (JSON.parse(value) as T) ?? fallback;
  } catch {
    return fallback;
  }
}

export function parseIdList(value: unknown): string[] {
  const parsed = parseJson<unknown>(value, []);
  return Array.isArray(parsed) ? parsed.map(String) : [];
}

export async function getWorkspaceOwner(workspaceId: string): Promise<string | null> {
  const owner = await kv.get(`workspace_${workspaceId}_owner`);
  return owner ? String(owner) : null;
}

/** The user's role, or null when they have no access. The owner is always an admin. */
export async function getWorkspaceRole(
  workspaceId: string,
  userId: string,
  knownOwner?: string | null,
): Promise<WorkspaceRole | null> {
  const owner = knownOwner ?? (await getWorkspaceOwner(workspaceId));
  if (!owner) return null;
  if (owner === userId) return 'admin';

  const [members, role] = await Promise.all([
    kv.get(`workspace_${workspaceId}_members`),
    kv.get(`workspace_${workspaceId}_member_${userId}_role`),
  ]);
  if (!parseIdList(members).includes(userId)) return null;
  if (isWorkspaceRole(role)) return role;

  // People added before roles were stored separately only have the combined record.
  const record = parseJson<{ role?: unknown }>(await kv.get(`workspace_${workspaceId}_member_${userId}`), {});
  return isWorkspaceRole(record.role) ? record.role : DEFAULT_WORKSPACE_ROLE;
}

export type AccessResult = { ok: true } | { ok: false; status: 403 | 404; error: string };

export async function checkWorkspaceAccess(
  workspaceId: string,
  userId: string,
  required: WorkspaceRole,
): Promise<AccessResult> {
  const owner = await getWorkspaceOwner(workspaceId);
  if (!owner) return { ok: false, status: 404, error: 'Workspace not found' };
  const role = await getWorkspaceRole(workspaceId, userId, owner);
  if (!role) return { ok: false, status: 403, error: 'Unauthorized: Not a workspace member' };
  if (ROLE_RANK[role] >= ROLE_RANK[required]) return { ok: true };
  return {
    ok: false,
    status: 403,
    error: required === 'admin'
      ? 'Only workspace admins can do this'
      : 'You have view-only access to this workspace',
  };
}

// ---------------------------------------------------------------------------
// Memberships
// ---------------------------------------------------------------------------

const membershipPrefix = (userId: string) => `user_${userId}_membership_`;
const membershipIndexedKey = (userId: string) => `user_${userId}_memberships_indexed`;

/** Remember that a user belongs to a workspace. Access itself is always checked on the workspace. */
export async function indexMembership(workspaceId: string, userId: string): Promise<void> {
  await kv.set(`${membershipPrefix(userId)}${workspaceId}`, true);
}

/** Members added before the index existed are found once by their role records. */
async function buildMembershipIndex(userId: string): Promise<void> {
  const marker = `_member_${userId}`;
  const keys = await kv.findKeys('workspace_', marker);
  const ids = new Set(keys.map((key) => key.slice('workspace_'.length, key.indexOf(marker))));
  await Promise.all([...ids].map((id) => indexMembership(id, userId)));
  await kv.set(membershipIndexedKey(userId), true);
}

/** Every workspace the user can open, their own primary workspace first. */
export async function listUserWorkspaces(userId: string, primaryId: string): Promise<WorkspaceSummary[]> {
  if (!(await kv.get(membershipIndexedKey(userId)))) await buildMembershipIndex(userId);

  const prefix = membershipPrefix(userId);
  const joined = (await kv.getByPrefix(prefix)).map((row) => row.key.slice(prefix.length));
  const ids = [primaryId, ...joined.filter((id) => id !== primaryId)];

  const summaries = await Promise.all(ids.map(async (id): Promise<WorkspaceSummary | null> => {
    const owner = await getWorkspaceOwner(id);
    const role = owner ? await getWorkspaceRole(id, userId, owner) : null;
    if (!role) {
      if (id !== primaryId) await kv.del(`${prefix}${id}`);
      return null;
    }
    const name = await kv.get(`workspace_${id}_name`);
    return {
      id,
      name: name ? String(name) : DEFAULT_WORKSPACE_NAME,
      role,
      isOwner: owner === userId,
      isPrimary: id === primaryId,
    };
  }));

  const found = summaries.filter((item): item is WorkspaceSummary => item !== null);
  const [primary, others] = [found.filter((w) => w.isPrimary), found.filter((w) => !w.isPrimary)];
  return [...primary, ...others.sort((a, b) => a.name.localeCompare(b.name))];
}

export async function createWorkspace(userId: string, name: string): Promise<string> {
  const workspaceId = `workspace_${userId}_${Date.now()}`;
  // The owner record goes last: a workspace without one is treated as not existing.
  await Promise.all([
    kv.set(`workspace_${workspaceId}_members`, JSON.stringify([userId])),
    kv.set(`workspace_${workspaceId}_name`, name),
    kv.set(`workspace_${workspaceId}_member_${userId}_role`, 'admin'),
    indexMembership(workspaceId, userId),
  ]);
  await kv.set(`workspace_${workspaceId}_owner`, userId);
  return workspaceId;
}

/** Add someone to the member list. Existing members and the owner keep the role they have. */
export async function addWorkspaceMember(workspaceId: string, userId: string, role: WorkspaceRole): Promise<void> {
  if (!(await getWorkspaceRole(workspaceId, userId))) {
    const members = parseIdList(await kv.get(`workspace_${workspaceId}_members`));
    // Role first, so nobody is briefly a member with the default role.
    await kv.set(`workspace_${workspaceId}_member_${userId}_role`, role);
    if (!members.includes(userId)) {
      await kv.set(`workspace_${workspaceId}_members`, JSON.stringify([...members, userId]));
    }
  }
  await indexMembership(workspaceId, userId);
}

async function removeFromIdList(key: string, id: string): Promise<void> {
  const ids = parseIdList(await kv.get(key));
  if (ids.includes(id)) await kv.set(key, JSON.stringify(ids.filter((item) => item !== id)));
}

/** Take someone out of a workspace and its teams. The workspace's content stays. */
export async function removeWorkspaceMember(workspaceId: string, userId: string): Promise<void> {
  await removeFromIdList(`workspace_${workspaceId}_members`, userId);
  for (const teamId of parseIdList(await kv.get(`workspace_${workspaceId}_teams`))) {
    await removeFromIdList(`team_${teamId}_members`, userId);
  }
  await kv.mdel([
    `workspace_${workspaceId}_member_${userId}`,
    `workspace_${workspaceId}_member_${userId}_role`,
    `${membershipPrefix(userId)}${workspaceId}`,
  ]);
}

/** Delete a workspace with its content, teams and pending invitations. */
export async function deleteWorkspace(workspaceId: string): Promise<number> {
  for (const teamId of parseIdList(await kv.get(`workspace_${workspaceId}_teams`))) {
    await kv.mdel([`team_${teamId}`, `team_${teamId}_members`]);
  }
  for (const token of parseIdList(await kv.get(`workspace_${workspaceId}_invitations`))) {
    await kv.del(`invitation_${token}`);
  }
  for (const memberId of parseIdList(await kv.get(`workspace_${workspaceId}_members`))) {
    await kv.del(`${membershipPrefix(memberId)}${workspaceId}`);
  }
  return await kv.delByPrefix(`workspace_${workspaceId}_`);
}

// ---------------------------------------------------------------------------
// Route guards
// ---------------------------------------------------------------------------

type VerifyUser = (request: Request) => Promise<{ userId: string | null; error: string | null }>;

interface GuardOptions {
  read: WorkspaceRole;
  write: WorkspaceRole;
  /** Let the handler rebuild a missing record, but only for the caller's own workspace id. */
  allowOwnMissing?: boolean;
}

const isOwnWorkspaceId = (workspaceId: string, userId: string) => workspaceId.startsWith(`workspace_${userId}_`);

export function workspaceGuard(verifyUser: VerifyUser, options: GuardOptions) {
  return async (c: any, next: () => Promise<void>) => {
    const { userId } = await verifyUser(c.req.raw);
    if (!userId) return c.json({ error: 'Unauthorized' }, 401);

    const workspaceId = c.req.param('workspaceId');
    const required = READ_METHODS.has(c.req.method) ? options.read : options.write;
    const access = await checkWorkspaceAccess(workspaceId, userId, required);
    if (!access.ok) {
      const restorable = access.status === 404 && options.allowOwnMissing && isOwnWorkspaceId(workspaceId, userId);
      if (!restorable) return c.json({ error: access.error }, access.status);
    }
    await next();
  };
}

/** For routes addressed by team: the role comes from the workspace the team belongs to. */
export function teamGuard(verifyUser: VerifyUser) {
  return async (c: any, next: () => Promise<void>) => {
    const { userId } = await verifyUser(c.req.raw);
    if (!userId) return c.json({ error: 'Unauthorized' }, 401);

    const team = parseJson<{ workspaceId?: string } | null>(await kv.get(`team_${c.req.param('teamId')}`), null);
    if (!team?.workspaceId) return c.json({ error: 'Team not found' }, 404);

    const required: WorkspaceRole = READ_METHODS.has(c.req.method) ? 'viewer' : 'admin';
    const access = await checkWorkspaceAccess(team.workspaceId, userId, required);
    if (!access.ok) return c.json({ error: access.error }, access.status);
    await next();
  };
}
