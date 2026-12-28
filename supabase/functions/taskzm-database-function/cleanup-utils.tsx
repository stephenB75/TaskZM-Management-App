/**
 * Demo User Cleanup Utilities
 * 
 * This file contains utility functions for cleaning up demo users and their data.
 * Can be used for manual cleanup or scheduled cleanup jobs.
 */

import * as kv from './kv_store.tsx';
import { deleteWorkspace, removeWorkspaceMember } from './workspace-access.ts';

/**
 * Get all demo user IDs from the KV store
 */
export async function getAllDemoUserIds(): Promise<string[]> {
  const demoFlags = await kv.getByPrefix('user_');
  const demoUserIds: string[] = [];

  for (const item of demoFlags) {
    if (item.key.endsWith('_is_demo') && item.value === 'true') {
      // Extract user ID from key: user_[userId]_is_demo
      const userId = item.key.replace('user_', '').replace('_is_demo', '');
      demoUserIds.push(userId);
    }
  }

  return demoUserIds;
}

/**
 * Delete all key-value data for a specific user ID
 */
export async function deleteUserData(userId: string): Promise<{
  success: boolean;
  deletedKeys: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let deletedKeys = 0;

  const attempt = async (label: string, step: () => Promise<number | void>) => {
    try {
      deletedKeys += (await step()) ?? 0;
    } catch (error) {
      errors.push(`${label}: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  await attempt('workspaces', async () => {
    const memberMarker = `_member_${userId}`;
    const memberKeys = await kv.findKeys('workspace_', memberMarker);
    const workspaceIds = new Set(
      memberKeys.map((key) => key.slice('workspace_'.length, key.indexOf(memberMarker))),
    );
    const primary = await kv.get(`user_${userId}_workspace`);
    if (primary) workspaceIds.add(String(primary));

    let deleted = 0;
    for (const workspaceId of workspaceIds) {
      const owner = await kv.get(`workspace_${workspaceId}_owner`);
      // Without an owner record, only the user's own workspace is safe to delete.
      const isOwned = owner ? String(owner) === userId : workspaceId === String(primary);
      if (isOwned) {
        deleted += await deleteWorkspace(workspaceId);
      } else {
        await removeWorkspaceMember(workspaceId, userId);
      }
    }
    return deleted;
  });

  // The workspace pointer lives under user_, so keep it until its workspace is gone.
  if (errors.length === 0) {
    await attempt('user data', () => kv.delByPrefix(`user_${userId}_`));
  }
  await attempt('subscription', () => kv.delByPrefix(`user:${userId}:`));
  await attempt('calendar tokens', () => kv.delByPrefix(`calendar_tokens_${userId}_`));
  await attempt('iCloud calendar credentials', () =>
    kv.mdel([`caldav_credentials_${userId}`, `caldav_last_sync_${userId}`]),
  );

  return { success: errors.length === 0, deletedKeys, errors };
}

/**
 * Get statistics about demo users
 */
export async function getDemoUserStats(): Promise<{
  totalDemoUsers: number;
  estimatedStorageKeys: number;
}> {
  const demoUserIds = await getAllDemoUserIds();
  let totalKeys = 0;

  for (const userId of demoUserIds) {
    const workspaceId = await kv.get(`user_${userId}_workspace`);
    
    if (workspaceId) {
      const workspaceKeys = await kv.getByPrefix(`workspace_${workspaceId}_`);
      totalKeys += workspaceKeys.length;
    }

    const userKeys = await kv.getByPrefix(`user_${userId}_`);
    totalKeys += userKeys.length;
  }

  return {
    totalDemoUsers: demoUserIds.length,
    estimatedStorageKeys: totalKeys,
  };
}

/**
 * Clean up all demo users (use with caution!)
 */
export async function cleanupAllDemoUsers(): Promise<{
  cleaned: number;
  failed: number;
  totalKeysDeleted: number;
  errors: string[];
}> {
  const demoUserIds = await getAllDemoUserIds();
  let cleaned = 0;
  let failed = 0;
  let totalKeysDeleted = 0;
  const allErrors: string[] = [];

  for (const userId of demoUserIds) {
    const result = await deleteUserData(userId);
    
    if (result.success) {
      cleaned++;
      totalKeysDeleted += result.deletedKeys;
    } else {
      failed++;
      allErrors.push(...result.errors);
    }
  }

  return {
    cleaned,
    failed,
    totalKeysDeleted,
    errors: allErrors,
  };
}

/**
 * Find and clean up stale demo users (older than X hours)
 * Note: Requires storing creation timestamp in user metadata or KV
 */
export async function cleanupStaleDemoUsers(maxAgeHours: number = 24): Promise<{
  cleaned: number;
  kept: number;
  totalKeysDeleted: number;
}> {
  // This is a placeholder - would need to track user creation time
  // to implement properly. For now, returns stats without action.
  const stats = await getDemoUserStats();
  
  return {
    cleaned: 0,
    kept: stats.totalDemoUsers,
    totalKeysDeleted: 0,
  };
}

/**
 * Verify cleanup for a specific user
 */
export async function verifyUserCleanup(userId: string): Promise<{
  isClean: boolean;
  remainingKeys: string[];
}> {
  const workspaceId = await kv.get(`user_${userId}_workspace`);
  const remainingKeys: string[] = [];

  // Check for workspace keys
  if (workspaceId) {
    const workspaceKeys = await kv.getByPrefix(`workspace_${workspaceId}_`);
    remainingKeys.push(...workspaceKeys.map(k => k.key));
  }

  // Check for user keys
  const userKeys = await kv.getByPrefix(`user_${userId}_`);
  remainingKeys.push(...userKeys.map(k => k.key));

  return {
    isClean: remainingKeys.length === 0,
    remainingKeys,
  };
}

/**
 * Export cleanup report
 */
export function generateCleanupReport(stats: {
  cleaned: number;
  failed: number;
  totalKeysDeleted: number;
  errors: string[];
}): string {
  return `
Demo User Cleanup Report
========================
Date: ${new Date().toISOString()}

Summary:
- Users Cleaned: ${stats.cleaned}
- Users Failed: ${stats.failed}
- Total Keys Deleted: ${stats.totalKeysDeleted}

${stats.errors.length > 0 ? `
Errors:
${stats.errors.map((e, i) => `${i + 1}. ${e}`).join('\n')}
` : 'No errors encountered.'}

Storage Saved: ~${(stats.totalKeysDeleted * 0.5).toFixed(2)} KB (estimated)
`;
}
