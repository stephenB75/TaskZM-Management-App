import React, { useState } from 'react';
import { Icon } from './Icon';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './ui/alert-dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useWorkspaces } from '../hooks/useWorkspaces';
import * as api from '../lib/api';
import { ICON_SIZE_MD, PLANNER_LAYOUT } from '../lib/layout-constants';
import { logger } from '../lib/logger';
import { triggerSelectionHaptic } from '../lib/native-haptics';
import { toast } from '../lib/toast-wrapper';
import { cn } from '../lib/utils';
import { WORKSPACE_NAME_MAX_LENGTH, WORKSPACE_ROLE_LABELS, WORKSPACE_UI_TEXT } from '../lib/workspace-constants';
import { closeWorkspace, forgetWorkspaceData, openWorkspace, type Workspace } from '../lib/workspace-session';

const NEW_WORKSPACE_INPUT_ID = 'new-workspace-name';

interface WorkspaceSwitcherProps {
  /** Icon button on the desktop rail, or a full-width row in the mobile menu. */
  variant: 'rail' | 'menu';
}

export function WorkspaceSwitcher({ variant }: WorkspaceSwitcherProps) {
  const { workspaces, activeWorkspace } = useWorkspaces();
  const [open, setOpen] = useState(false);

  const show = () => {
    void triggerSelectionHaptic();
    setOpen(true);
    // Names, roles and invitations may have changed since the app was opened.
    api.getUserWorkspaces().catch((error) => logger.debug('Workspace list refresh failed:', error));
  };

  const label = activeWorkspace?.name ?? WORKSPACE_UI_TEXT.title;

  return (
    <>
      {variant === 'rail' ? (
        <button type="button" className="planner-rail-btn" aria-label={WORKSPACE_UI_TEXT.title} onClick={show}>
          <Icon name="briefcase" size={PLANNER_LAYOUT.railIconPx} weight="regular" className="taskzm-nav-icon" />
          <span className="planner-rail-label">{label}</span>
        </button>
      ) : (
        <Button
          variant="outline"
          className="w-full shrink-0 justify-start rounded-xl"
          aria-label={`${WORKSPACE_UI_TEXT.title}: ${label}`}
          onClick={show}
        >
          <Icon name="briefcase" size={ICON_SIZE_MD} weight="duotone" className="mr-2 shrink-0" />
          <span className="min-w-0 flex-1 truncate text-left">{label}</span>
          <Icon name="chevron-down" size={ICON_SIZE_MD} className="ml-2 shrink-0 text-muted-foreground" />
        </Button>
      )}
      <WorkspacesDialog open={open} onOpenChange={setOpen} workspaces={workspaces} />
    </>
  );
}

interface WorkspacesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaces: Workspace[];
}

function WorkspacesDialog({ open, onOpenChange, workspaces }: WorkspacesDialogProps) {
  const { hasFeature } = useSubscription();
  const [busy, setBusy] = useState(false);
  const [newName, setNewName] = useState('');
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [removing, setRemoving] = useState<Workspace | null>(null);
  const activeId = workspaces[0]?.id;
  const canCreate = hasFeature('multipleWorkspaces');

  const run = async (action: () => Promise<void> | void) => {
    if (!navigator.onLine) {
      toast.error(WORKSPACE_UI_TEXT.offline);
      return;
    }
    setBusy(true);
    try {
      await action();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : WORKSPACE_UI_TEXT.failed);
    } finally {
      setBusy(false);
    }
  };

  const create = () => run(async () => {
    openWorkspace(await api.createAdditionalWorkspace(newName.trim()));
  });

  const saveName = () => run(async () => {
    if (!renaming) return;
    await api.renameWorkspace(renaming.id, renaming.name.trim());
    setRenaming(null);
    await api.getUserWorkspaces();
  });

  const remove = (workspace: Workspace) => run(async () => {
    if (workspace.isOwner) await api.deleteWorkspace(workspace.id);
    else await api.leaveWorkspace(workspace.id);

    const next = workspaces.find((item) => item.isPrimary);
    if (workspace.id === activeId && next) {
      closeWorkspace(next.id);
      return;
    }
    forgetWorkspaceData(workspace.id);
    await api.getUserWorkspaces();
  });

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{WORKSPACE_UI_TEXT.title}</DialogTitle>
            <DialogDescription>{WORKSPACE_UI_TEXT.description}</DialogDescription>
          </DialogHeader>

          <ul className="max-h-[45vh] space-y-2 overflow-y-auto">
            {workspaces.map((workspace) => {
              const isActive = workspace.id === activeId;
              const canRemove = workspace.isOwner ? workspace.isPrimary === false : workspace.isOwner === false;
              if (renaming?.id === workspace.id) {
                return (
                  <li key={workspace.id}>
                    <form
                      className="flex items-center gap-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void saveName();
                      }}
                    >
                      <Input
                        autoFocus
                        aria-label={WORKSPACE_UI_TEXT.nameLabel}
                        value={renaming.name}
                        maxLength={WORKSPACE_NAME_MAX_LENGTH}
                        onChange={(event) => setRenaming({ id: workspace.id, name: event.target.value })}
                      />
                      <Button type="submit" disabled={busy || !renaming.name.trim()}>{WORKSPACE_UI_TEXT.save}</Button>
                      <Button type="button" variant="ghost" onClick={() => setRenaming(null)}>{WORKSPACE_UI_TEXT.cancel}</Button>
                    </form>
                  </li>
                );
              }
              return (
                <li
                  key={workspace.id}
                  className={cn('flex items-center gap-1 rounded-xl border p-1', isActive && 'border-primary')}
                >
                  <button
                    type="button"
                    className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left"
                    aria-label={isActive ? `${workspace.name}, ${WORKSPACE_UI_TEXT.current}` : WORKSPACE_UI_TEXT.switchTo(workspace.name)}
                    aria-current={isActive ? 'true' : undefined}
                    disabled={busy || isActive}
                    onClick={() => void run(() => openWorkspace(workspace.id))}
                  >
                    <Icon
                      name={isActive ? 'check-circle' : 'briefcase'}
                      size={ICON_SIZE_MD}
                      weight={isActive ? 'fill' : 'regular'}
                      className="shrink-0"
                    />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{workspace.name}</span>
                    {workspace.role ? (
                      <Badge variant="secondary" className="shrink-0">
                        {workspace.isOwner ? WORKSPACE_UI_TEXT.owner : WORKSPACE_ROLE_LABELS[workspace.role]}
                      </Badge>
                    ) : null}
                  </button>
                  {workspace.role === 'admin' ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`${WORKSPACE_UI_TEXT.rename} ${workspace.name}`}
                      disabled={busy}
                      onClick={() => setRenaming({ id: workspace.id, name: workspace.name })}
                    >
                      <Icon name="edit" size={ICON_SIZE_MD} />
                    </Button>
                  ) : null}
                  {canRemove ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`${workspace.isOwner ? WORKSPACE_UI_TEXT.delete : WORKSPACE_UI_TEXT.leave} ${workspace.name}`}
                      disabled={busy}
                      onClick={() => setRemoving(workspace)}
                    >
                      <Icon name={workspace.isOwner ? 'trash' : 'sign-out'} size={ICON_SIZE_MD} />
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>

          {canCreate ? (
            <form
              className="space-y-2 border-t pt-4"
              onSubmit={(event) => {
                event.preventDefault();
                void create();
              }}
            >
              <Label htmlFor={NEW_WORKSPACE_INPUT_ID}>{WORKSPACE_UI_TEXT.newLabel}</Label>
              <div className="flex gap-2">
                <Input
                  id={NEW_WORKSPACE_INPUT_ID}
                  value={newName}
                  maxLength={WORKSPACE_NAME_MAX_LENGTH}
                  placeholder={WORKSPACE_UI_TEXT.newPlaceholder}
                  onChange={(event) => setNewName(event.target.value)}
                />
                <Button type="submit" disabled={busy || !newName.trim()}>{WORKSPACE_UI_TEXT.create}</Button>
              </div>
            </form>
          ) : (
            <Button
              variant="outline"
              onClick={() => {
                onOpenChange(false);
                window.dispatchEvent(new CustomEvent('showUpgradePrompt', { detail: { feature: 'multipleWorkspaces' } }));
              }}
            >
              <Icon name="plus" size={ICON_SIZE_MD} className="mr-2" />
              {WORKSPACE_UI_TEXT.createLocked}
            </Button>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={removing !== null} onOpenChange={(next) => !next && setRemoving(null)}>
        <AlertDialogContent>
          {removing ? (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {removing.isOwner
                    ? WORKSPACE_UI_TEXT.confirmDeleteTitle(removing.name)
                    : WORKSPACE_UI_TEXT.confirmLeaveTitle(removing.name)}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {removing.isOwner ? WORKSPACE_UI_TEXT.confirmDeleteBody : WORKSPACE_UI_TEXT.confirmLeaveBody}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{WORKSPACE_UI_TEXT.cancel}</AlertDialogCancel>
                <AlertDialogAction onClick={() => void remove(removing)}>
                  {removing.isOwner ? WORKSPACE_UI_TEXT.delete : WORKSPACE_UI_TEXT.leave}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          ) : null}
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
