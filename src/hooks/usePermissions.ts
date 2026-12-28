import { useAuth } from '../contexts/AuthContext';
import { TeamContext } from '../contexts/TeamContext';
import { useContext, useMemo } from 'react';
import { toast } from '../lib/toast-wrapper';
import { useWorkspaces } from './useWorkspaces';

export type UserRole = 'admin' | 'member' | 'viewer';

export interface Permissions {
  canCreateTask: boolean;
  canEditTask: boolean;
  canDeleteTask: boolean;
  canAssignTask: boolean;
  canManageTeam: boolean;
  canViewAnalytics: boolean;
  role: UserRole;
}

// Default permissions (if not in a team or role not found)
// Defined outside the hook to ensure it's always available
const DEFAULT_PERMISSIONS: Permissions = {
  canCreateTask: true,
  canEditTask: true,
  canDeleteTask: true,
  canAssignTask: true,
  canManageTeam: true,
  canViewAnalytics: true,
  role: 'admin',
};

/**
 * Hook to get current user's permissions based on their team role
 */
export function usePermissions(): Permissions {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspaces();
  
  // Safely get team context - handle case where TeamProvider might not be available yet
  const teamContext = useContext(TeamContext);
  const teamMembers = teamContext?.teamMembers || [];
  const getTeamMember = teamContext?.getTeamMember || null;

  const permissions = useMemo(() => {
    try {
      if (!user) {
        return DEFAULT_PERMISSIONS;
      }

      // Get current user's team member info (only if getTeamMember is available and user has an id)
      const currentUserMember = getTeamMember && user?.id ? getTeamMember(user.id) : undefined;
      
      // The server reports the role with the workspace. Without it (offline, first load) use the
      // team list; the server still refuses anything the role does not allow.
      const role = activeWorkspace?.role ?? currentUserMember?.role;
      if (!role) {
        return DEFAULT_PERMISSIONS;
      }

      // Define permissions based on role
      switch (role) {
        case 'admin':
          return {
            canCreateTask: true,
            canEditTask: true,
            canDeleteTask: true,
            canAssignTask: true,
            canManageTeam: true,
            canViewAnalytics: true,
            role: 'admin',
          };
        
        case 'member':
          return {
            canCreateTask: true,
            canEditTask: true,
            canDeleteTask: true,
            canAssignTask: true,
            canManageTeam: false,
            canViewAnalytics: true,
            role: 'member',
          };
        
        case 'viewer':
          return {
            canCreateTask: false,
            canEditTask: false,
            canDeleteTask: false,
            canAssignTask: false,
            canManageTeam: false,
            canViewAnalytics: true, // Viewers can still view analytics
            role: 'viewer',
          };
        
        default:
          return DEFAULT_PERMISSIONS;
      }
    } catch (error) {
      // If anything goes wrong, return default permissions
      console.error('Error calculating permissions:', error);
      return DEFAULT_PERMISSIONS;
    }
  }, [user, teamMembers, getTeamMember, activeWorkspace?.role]);

  // Always return a valid permissions object - useMemo should never return undefined, but be extra safe
  return permissions ?? DEFAULT_PERMISSIONS;
}

/**
 * Hook to check if user has permission for a specific action
 * Shows toast error if permission denied
 */
export function usePermissionCheck() {
  const permissions = usePermissions();

  const checkPermission = (
    action: keyof Omit<Permissions, 'role'>,
    actionName: string = action
  ): boolean => {
    if (!permissions[action]) {
      const roleName = permissions.role === 'viewer' ? 'Viewer' : permissions.role === 'member' ? 'Member' : 'Admin';
      toast.error('Permission Denied', {
        description: `${roleName} role does not have permission to ${actionName}. Please contact an admin.`,
      });
      return false;
    }
    return true;
  };

  return {
    permissions,
    checkPermission,
  };
}

