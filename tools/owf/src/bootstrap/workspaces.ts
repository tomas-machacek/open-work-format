import {
  newActionId,
  currentTimestamp,
  toolVersion,
} from '../infrastructure/runtime/index.js';
import {
  createView as createViewUseCase,
  deleteView as deleteViewUseCase,
  getView as getViewUseCase,
  listViews as listViewsUseCase,
  showView as showViewUseCase,
  displayView as displayViewUseCase,
  moveAction as moveActionUseCase,
  type MoveActionInput,
  type CreateViewInput,
} from '../application/views/index.js';
import { viewRepository } from '../infrastructure/sqlite/index.js';
import { viewDefinitions } from '../infrastructure/markdown/index.js';
import type { ViewPorts } from '../application/ports/index.js';
import { actionRepository } from '../infrastructure/sqlite/index.js';
import {
  createAction as createActionUseCase,
  createActionInView as createActionInViewUseCase,
  archiveAction as archiveActionUseCase,
  deleteAction as deleteActionUseCase,
  getAction as getActionUseCase,
  listActions as listActionsUseCase,
  setAction as setActionUseCase,
  type SetActionInput,
  type ExpectedActionSnapshot,
  type ListActionsInput,
  type ActionInput,
  type ViewCreationTarget,
} from '../application/actions/index.js';
import type { ActionPorts } from '../application/ports/index.js';
import { initializeWorkspace } from '../application/workspaces/index.js';
import {
  workspaceFiles,
  contextFiles,
  ownerFiles,
} from '../infrastructure/configuration/index.js';
import { listOwners as listOwnersUseCase } from '../application/owners/index.js';
import {
  workspaceDocuments,
  contextDocuments,
} from '../infrastructure/markdown/index.js';
import { workspaceStore } from '../infrastructure/sqlite/index.js';
import type { WorkspacePorts } from '../application/ports/index.js';
import {
  createContext,
  type ContextInput,
} from '../application/contexts/index.js';
import type { ContextPorts } from '../application/ports/index.js';

export const workspacePorts: WorkspacePorts = {
  files: workspaceFiles,
  documents: {
    ...workspaceDocuments,
    render: (title, date) =>
      workspaceDocuments.render(title, date, toolVersion),
  },
  store: workspaceStore,
  today: () => new Date().toISOString().slice(0, 10),
};
export const initialize = (root: string, title?: string) =>
  initializeWorkspace(root, title, workspacePorts);
export const viewPorts: ViewPorts = {
  ...workspacePorts,
  views: viewRepository,
  definitions: viewDefinitions,
  newId: newActionId,
  now: currentTimestamp,
};
export const createView = (root: string, input: CreateViewInput) =>
  createViewUseCase(root, input, viewPorts);
export const getView = (root: string, id: string) =>
  getViewUseCase(root, id, viewPorts);
export const deleteView = (root: string, id: string) =>
  deleteViewUseCase(root, id, viewPorts);
export const listViews = (root: string) => listViewsUseCase(root, viewPorts);
export const showView = (root: string, id: string) =>
  showViewUseCase(root, id, viewPorts);
export const displayView = (root: string, id: string) =>
  displayViewUseCase(root, id, viewPorts);
export const moveAction = (root: string, id: string, input: MoveActionInput) =>
  moveActionUseCase(root, id, input, {
    ...viewPorts,
    actions: actionRepository,
  });
export const contextPorts: ContextPorts = {
  ...workspacePorts,
  contexts: contextFiles,
  contextDocuments,
};
export const create = (root: string, input: ContextInput) =>
  createContext(root, input, contextPorts);
export const listOwners = (root: string) =>
  listOwnersUseCase(root, { ...contextPorts, ownerFiles });

export const actionPorts: ActionPorts = {
  ...contextPorts,
  actions: actionRepository,
  definitions: viewDefinitions,
  newId: newActionId,
  now: currentTimestamp,
};
export const createAction = (root: string, input: ActionInput) =>
  createActionUseCase(root, input, actionPorts);
export const getAction = (root: string, identifier: string) =>
  getActionUseCase(root, identifier, actionPorts);
export const archiveAction = (root: string, identifier: string) =>
  archiveActionUseCase(root, identifier, actionPorts);
export const deleteAction = (root: string, identifier: string) =>
  deleteActionUseCase(root, identifier, actionPorts);
export const listActions = (root: string, input: ListActionsInput = {}) =>
  listActionsUseCase(root, input, actionPorts);
export const setAction = (
  root: string,
  identifier: string,
  input: SetActionInput,
  expected?: ExpectedActionSnapshot,
) => setActionUseCase(root, identifier, input, actionPorts, expected);

export const createActionInView = (
  root: string,
  input: ActionInput,
  target: ViewCreationTarget,
) =>
  createActionInViewUseCase(root, input, target, {
    ...actionPorts,
    ...viewPorts,
  });

import { inboxRepository } from '../infrastructure/sqlite/index.js';
import type { InboxPorts } from '../application/ports/index.js';
import {
  captureInbox as captureInboxUseCase,
  getInbox as getInboxUseCase,
  listInbox as listInboxUseCase,
  setInbox as setInboxUseCase,
  consumeInbox,
} from '../application/inbox/index.js';

export const inboxPorts: InboxPorts = {
  ...workspacePorts,
  inbox: inboxRepository,
  newId: newActionId,
  now: currentTimestamp,
};
export const captureInbox = (root: string, text: string) =>
  captureInboxUseCase(root, text, inboxPorts);
export const getInbox = (root: string, id: string) =>
  getInboxUseCase(root, id, inboxPorts);
export const listInbox = (root: string) => listInboxUseCase(root, inboxPorts);
export const setInbox = (root: string, id: string, text: string) =>
  setInboxUseCase(root, id, text, inboxPorts);
export const resolveInbox = (root: string, id: string) =>
  consumeInbox(root, id, 'resolved', inboxPorts);
export const discardInbox = (root: string, id: string) =>
  consumeInbox(root, id, 'discarded', inboxPorts);
