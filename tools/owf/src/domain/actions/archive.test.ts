import { expect, test } from 'vitest';
import {
  archiveAction,
  changeActionState,
  editAction,
  newAction,
  projectAction,
  validateActionDisposition,
} from './index.js';

const time = '2026-10-15T10:00:00.000Z';
const later = '2026-10-15T11:00:00.000Z';
const source = newAction(
  { title: 'Review' },
  '00000000-0000-4000-8000-000000000001',
  time,
  '/',
);
const target = newAction(
  { title: 'Draft', description: 'Details', state: 'completed' },
  '00000000-0000-4000-8000-000000000002',
  time,
  '/project/',
);
const uri = `owf:action:${target.id}`;
const dependent = { ...source, depends_on: [uri] };

test.each(['completed', 'cancelled'] as const)(
  'archiving %s preserves both directions of a cycle and prerequisite meaning',
  (state) => {
    const original = {
      ...target,
      state,
      depends_on: [`owf:action:${source.id}`],
    };
    const snapshot = structuredClone(original);
    const archived = archiveAction(original, later);
    expect(original).toStrictEqual(snapshot);
    expect(archived).toStrictEqual({
      ...snapshot,
      state: 'archived',
      archived_from: state,
      updated_at: later,
    });
    const projected = projectAction(dependent, (id) =>
      id === target.id ? archived : undefined,
    );
    expect(projected.depends_on).toEqual([uri]);
    expect(projected.blocking).toEqual({
      manual: false,
      blocked: state === 'cancelled',
      unresolved_dependencies: state === 'completed' ? [] : [uri],
      dependencies: [
        {
          uri,
          title: 'Draft',
          state: 'archived',
          archived_from: state,
          satisfied: state === 'completed',
        },
      ],
    });
  },
);

test('archive advances a tied revision and cannot be assigned or reversed by edits', () => {
  const archived = archiveAction(target, time);
  expect(archived.updated_at).toBe('2026-10-15T10:00:00.001Z');
  expect(() =>
    newAction({ title: 'Draft', state: 'archived' }, target.id, time, '/'),
  ).toThrow();
  expect(() => editAction(target, { state: 'archived' }, later)).toThrow();
  expect(() => editAction(archived, { title: 'Changed' }, later)).toThrow();
  expect(() => changeActionState(archived, { state: 'open' }, later)).toThrow();
});

test.each([
  source,
  { ...source, state: 'waiting' as const },
  { ...source, state: 'in_progress' as const },
  archiveAction(target, later),
])('rejects archive from $state', (action) => {
  expect(() => archiveAction(action, later)).toThrow(
    new RegExp(`${action.state}.*completed.*cancelled`, 'u'),
  );
});

test('rejects missing, invalid and stray dispositions on records and prerequisites', () => {
  for (const bad of [
    { ...target, state: 'archived' as const },
    { ...target, state: 'archived' as const, archived_from: 'waiting' },
    { ...target, archived_from: 'completed' },
    { ...source, archived_from: null },
  ]) {
    expect(() => validateActionDisposition(bad)).toThrow(/archived_from/u);
  }
  const missing = { ...target, state: 'archived' as const };
  expect(() => projectAction(missing, () => undefined)).toThrow(
    /archived_from/u,
  );
  expect(() => projectAction(dependent, () => missing)).toThrow(
    /archived_from/u,
  );
  expect(() =>
    archiveAction({ ...target, archived_from: 'cancelled' }, later),
  ).toThrow(/archived_from/u);
});
