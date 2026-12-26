import { validateTitle, WorkspaceError } from '../workspaces/index.js';
import {
  validateOwner,
  type ContextMetadata,
  type ContextType,
} from '../contexts/index.js';

export interface ActionInput {
  title: string;
  state?: string | undefined;
  waitingFor?: string | undefined;
  description?: string | undefined;
  owner?: string | undefined;
}
export interface Action<State extends PersistedActionState = ActionState> {
  id: string;
  title: string;
  state: State;
  archived_from?: ActionDisposition;
  waiting_for?: string;
  manual_block?: string;
  depends_on?: string[];
  owner: { url: string };
  description?: string;
  created_at: string;
  updated_at: string;
}

export function validateActionDeletion(
  target: PersistedAction,
  actions: readonly PersistedAction[],
): void {
  const referring = actions
    .filter(
      (action) =>
        action.id !== target.id &&
        action.depends_on?.some((uri) => actionId(uri) === target.id),
    )
    .sort((left, right) =>
      left.id < right.id ? -1 : left.id > right.id ? 1 : 0,
    );
  if (referring.length)
    throw new WorkspaceError(
      'ACTION_IN_USE',
      `Cannot permanently delete owf:action:${target.id}. First explicitly remove or redirect dependencies from these Actions:\n${referring.map((action) => `owf:action:${action.id} | ${action.title}`).join('\n')}`,
    );
}

export const actionStates = [
  'open',
  'in_progress',
  'waiting',
  'completed',
  'cancelled',
] as const;
export type ActionState = (typeof actionStates)[number];
export const persistedActionStates = [...actionStates, 'archived'] as const;
export type PersistedActionState = (typeof persistedActionStates)[number];
export type PersistedAction = Action<PersistedActionState>;
export type ActionDisposition = 'completed' | 'cancelled';

export function validateActionDisposition(action: {
  state: PersistedActionState;
  archived_from?: unknown;
}): void {
  if (
    action.state === 'archived'
      ? action.archived_from !== 'completed' &&
        action.archived_from !== 'cancelled'
      : action.archived_from !== undefined
  )
    throw new WorkspaceError(
      'ACTION_READ_FAILED',
      'Only archived Actions must have archived_from set to completed or cancelled.',
    );
}

function requireWritable(action: PersistedAction): asserts action is Action {
  validateActionDisposition(action);
  if (action.state === 'archived')
    throw new WorkspaceError(
      'ACTION_UPDATE_FAILED',
      'Cannot edit an archived Action.',
    );
}

export function archiveAction(
  action: PersistedAction,
  time: string,
): Action<'archived'> & { archived_from: ActionDisposition } {
  validateActionDisposition(action);
  if (action.state !== 'completed' && action.state !== 'cancelled')
    throw new WorkspaceError(
      'ACTION_UPDATE_FAILED',
      `Cannot archive Action in state ${action.state}. Only completed or cancelled Actions can be archived.`,
    );
  return {
    ...action,
    state: 'archived',
    archived_from: action.state,
    updated_at: revisionTime(action, time),
  };
}

export interface SetActionInput {
  manualBlock?: string | undefined;
  clearManualBlock?: boolean | undefined;
  addDependency?: string[] | undefined;
  removeDependency?: string[] | undefined;
  state?: string | undefined;
  waitingFor?: string | undefined;
  clearWaitingFor?: boolean | undefined;
  title?: string | undefined;
  description?: string | undefined;
  clearDescription?: boolean | undefined;
  owner?: string | undefined;
}
export function actionState(value: string): ActionState {
  const state = actionStates.find((state) => state === value);
  if (state === undefined)
    throw new WorkspaceError(
      'INVALID_ARGUMENT',
      `State must be one of: ${actionStates.join(', ')}.`,
    );
  return state;
}
export function validateStateRequest(input: {
  state: string;
  waitingFor?: string | undefined;
}): ActionState {
  const state = actionState(input.state);
  if (
    input.waitingFor !== undefined &&
    (state !== 'waiting' || !input.waitingFor.trim())
  )
    throw new WorkspaceError(
      'INVALID_ARGUMENT',
      '--waiting-for requires waiting and nonblank text.',
    );
  return state;
}
export function changeActionState(
  action: PersistedAction,
  input: { state: string; waitingFor?: string | undefined },
  time: string,
): Action {
  requireWritable(action);
  const state = validateStateRequest(input);
  if (
    action.manual_block !== undefined &&
    ['completed', 'cancelled'].includes(state)
  )
    throw new WorkspaceError(
      'INVALID_ARGUMENT',
      'Terminal Actions cannot retain a manual block. Clear it explicitly with --clear-manual-block.',
    );
  const reason =
    state === 'waiting' ? (input.waitingFor ?? action.waiting_for) : undefined;
  if (state === action.state && reason === action.waiting_for) return action;
  // eslint-disable-next-line no-restricted-globals -- Parse supplied timestamps only; never read the system clock in the domain.
  if (Date.parse(time) < Date.parse(action.created_at))
    throw new WorkspaceError(
      'ACTION_UPDATE_FAILED',
      'Current time precedes Action creation. Check the system clock and retry.',
    );
  const changed = { ...action, state, updated_at: time };
  delete changed.waiting_for;
  if (reason !== undefined) changed.waiting_for = reason;
  return changed;
}

export function validateEditRequest(input: SetActionInput): void {
  if (
    ![
      input.manualBlock,
      ...(input.addDependency ?? []),
      ...(input.removeDependency ?? []),
      input.state,
      input.waitingFor,
      input.title,
      input.description,
      input.owner,
    ].some((value) => value !== undefined) &&
    !input.clearDescription &&
    !input.clearWaitingFor &&
    !input.clearManualBlock
  )
    throw new WorkspaceError(
      'INVALID_ARGUMENT',
      'Supply at least one change option.',
    );
  if (input.description !== undefined && input.clearDescription)
    throw new WorkspaceError(
      'INVALID_ARGUMENT',
      'Choose --description or --clear-description.',
    );
  if (input.waitingFor !== undefined && input.clearWaitingFor)
    throw new WorkspaceError(
      'INVALID_ARGUMENT',
      'Choose --waiting-for or --clear-waiting-for.',
    );
  if (
    input.manualBlock !== undefined &&
    (input.clearManualBlock || !input.manualBlock.trim())
  )
    throw new WorkspaceError(
      'INVALID_ARGUMENT',
      'Choose a nonblank --manual-block or --clear-manual-block.',
    );
  const added = new Set((input.addDependency ?? []).map(actionId));
  for (const target of input.removeDependency ?? [])
    if (added.has(actionId(target)))
      throw new WorkspaceError(
        'INVALID_ARGUMENT',
        'A dependency cannot be both added and removed.',
      );
  if (input.title !== undefined) validateTitle(input.title);
  if (input.state !== undefined) actionState(input.state);
  if (input.waitingFor !== undefined && !input.waitingFor.trim())
    throw new WorkspaceError(
      'INVALID_ARGUMENT',
      '--waiting-for requires nonblank text.',
    );
  if (
    input.state !== undefined &&
    input.state !== 'waiting' &&
    input.clearWaitingFor
  )
    throw new WorkspaceError(
      'INVALID_ARGUMENT',
      'Leaving waiting already clears its reason.',
    );
}

export function editAction(
  action: PersistedAction,
  input: SetActionInput,
  time: string,
  owner?: string,
): Action {
  requireWritable(action);
  validateEditRequest(input);
  const state =
    input.state === undefined ? action.state : actionState(input.state);
  if (input.waitingFor !== undefined && state !== 'waiting')
    throw new WorkspaceError(
      'INVALID_ARGUMENT',
      '--waiting-for requires waiting.',
    );
  if (input.clearWaitingFor && state !== 'waiting')
    throw new WorkspaceError(
      'INVALID_ARGUMENT',
      '--clear-waiting-for requires waiting.',
    );
  const reason =
    state !== 'waiting' || input.clearWaitingFor
      ? undefined
      : (input.waitingFor ?? action.waiting_for);
  const title =
    input.title === undefined ? action.title : validateTitle(input.title);
  const description = input.clearDescription
    ? undefined
    : (input.description ?? action.description);
  const ownerUrl = owner ?? action.owner.url;
  const manual = input.clearManualBlock
    ? undefined
    : (input.manualBlock ?? action.manual_block);
  if (manual !== undefined && (state === 'completed' || state === 'cancelled'))
    throw new WorkspaceError(
      'INVALID_ARGUMENT',
      'Terminal Actions cannot retain a manual block. Clear it explicitly with --clear-manual-block.',
    );
  const dependencies = new Set(action.depends_on ?? []);
  for (const target of input.addDependency ?? [])
    dependencies.add(`owf:action:${actionId(target)}`);
  for (const target of input.removeDependency ?? [])
    dependencies.delete(`owf:action:${actionId(target)}`);
  const dependsOn = [...dependencies].sort();
  if (
    state === action.state &&
    reason === action.waiting_for &&
    title === action.title &&
    description === action.description &&
    ownerUrl === action.owner.url &&
    manual === action.manual_block &&
    JSON.stringify(dependsOn) ===
      JSON.stringify([...(action.depends_on ?? [])].sort())
  )
    return action;
  const edited = {
    ...action,
    title,
    state,
    owner: { url: ownerUrl },
    updated_at: revisionTime(action, time),
    depends_on: dependsOn,
  };
  delete edited.waiting_for;
  delete edited.description;
  delete edited.manual_block;
  if (manual !== undefined) edited.manual_block = manual;
  if (reason !== undefined) edited.waiting_for = reason;
  if (description !== undefined) edited.description = description;
  return edited;
}

function revisionTime(action: PersistedAction, time: string): string {
  // eslint-disable-next-line no-restricted-globals -- Parse supplied timestamps only.
  if (Date.parse(time) < Date.parse(action.created_at))
    throw new WorkspaceError(
      'ACTION_UPDATE_FAILED',
      'Current time precedes Action creation. Check the system clock and retry.',
    );
  // A distinct revision timestamp also invalidates an old board snapshot when
  // the CLI edit and board read happen within the same clock millisecond.
  /* eslint-disable no-restricted-globals -- Parse supplied values and derive a revision timestamp; do not read the clock. */
  return Date.parse(time) <= Date.parse(action.updated_at)
    ? new Date(Date.parse(action.updated_at) + 1).toISOString()
    : time;
  /* eslint-enable no-restricted-globals */
}

export function actionId(value: string): string {
  const id = value.startsWith('owf:action:') ? value.slice(11) : value;
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(
      id,
    )
  )
    throw new WorkspaceError(
      'INVALID_ARGUMENT',
      'Supply a UUID v4 or owf:action:UUID without a query or fragment.',
    );
  return id.toLowerCase();
}

export function validateActionOwner(chain: ContextMetadata[]): void {
  if (
    chain.some(
      (owner) =>
        !['active', 'parked'].includes(owner.state) ||
        owner.archivedFrom !== undefined,
    )
  )
    throw new WorkspaceError(
      'INVALID_OWNER',
      'Choose an active or parked owner with no terminal or archived ancestors.',
    );
}

// Discovery distinguishes a valid but ineligible context from damaged metadata.
export function isSelectableActionOwner(
  metadata: ContextMetadata,
  type: ContextType,
): boolean {
  if (metadata.state === 'archived') {
    const terminal = type === 'project' ? 'completed' : 'achieved';
    if (
      metadata.archivedFrom !== terminal &&
      metadata.archivedFrom !== 'abandoned'
    )
      throw new WorkspaceError(
        'INVALID_OWNER',
        'Archived owner must preserve its terminal disposition.',
      );
    validateOwner(
      {
        ...metadata,
        state: metadata.archivedFrom === 'abandoned' ? 'abandoned' : terminal,
        archivedFrom: undefined,
      },
      type,
    );
    return false;
  }
  validateOwner(metadata, type);
  // validateOwner already rejected unexpected archivedFrom metadata above.
  return metadata.state === 'active' || metadata.state === 'parked';
}

export function newAction(
  input: ActionInput,
  id: string,
  time: string,
  owner: string,
): Action {
  return {
    id: actionId(id),
    title: validateTitle(input.title),
    state: validateStateRequest({
      state: input.state ?? 'open',
      waitingFor: input.waitingFor,
    }),
    ...(input.waitingFor === undefined
      ? {}
      : { waiting_for: input.waitingFor }),
    owner: { url: owner },
    ...(input.description === undefined
      ? {}
      : { description: input.description }),
    created_at: time,
    updated_at: time,
  };
}

export interface Blocking {
  blocked: boolean;
  manual: boolean;
  unresolved_dependencies: string[];
  dependencies: {
    uri: string;
    title: string;
    state: PersistedActionState;
    archived_from?: ActionDisposition;
    satisfied: boolean;
  }[];
}
export interface ActionProjection<
  State extends PersistedActionState = ActionState,
> extends Action<State> {
  depends_on: string[];
  blocking: Blocking;
}

// Only direct target disposition matters, including in cycles. No recursive evaluation.
export function projectAction<State extends PersistedActionState>(
  action: Action<State>,
  target: (id: string) => PersistedAction | undefined,
): ActionProjection<State> {
  validateActionDisposition(action);
  const depends_on = [...(action.depends_on ?? [])].sort();
  const dependencies = depends_on.map((uri) => {
    const prerequisite = target(actionId(uri));
    if (!prerequisite)
      throw new WorkspaceError(
        'ACTION_READ_FAILED',
        `Missing prerequisite: ${uri}. Check store integrity.`,
      );
    validateActionDisposition(prerequisite);
    return {
      uri,
      title: prerequisite.title,
      state: prerequisite.state,
      ...(prerequisite.state === 'archived'
        ? { archived_from: prerequisite.archived_from }
        : {}),
      satisfied:
        (prerequisite.archived_from ?? prerequisite.state) === 'completed',
    };
  });
  const unresolved_dependencies = dependencies
    .filter((dependency) => !dependency.satisfied)
    .map((dependency) => dependency.uri);
  const manual = action.manual_block !== undefined;
  return {
    ...action,
    depends_on,
    blocking: {
      blocked: manual || unresolved_dependencies.length > 0,
      manual,
      unresolved_dependencies,
      dependencies,
    },
  };
}

export function validateCompletion(
  current: Action,
  candidate: ActionProjection,
): void {
  if (
    current.state !== 'completed' &&
    candidate.state === 'completed' &&
    candidate.blocking.unresolved_dependencies.length > 0
  )
    throw new WorkspaceError(
      'ACTION_BLOCKED',
      `Cannot complete Action; unresolved prerequisites: ${candidate.blocking.unresolved_dependencies.join(', ')}.`,
    );
}
