import { afterEach, expect, test, vi } from 'vitest';
import {
  mkdirSync,
  copyFileSync,
  writeFileSync,
  readFileSync,
  existsSync,
  unlinkSync,
  renameSync,
} from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { semanticSnapshot } from '../support/store-snapshot.js';
import {
  archiveAction,
  createView,
  createAction,
  moveAction,
  create,
  initialize,
} from '../../src/bootstrap/workspaces.js';
import { cleanup, temporaryDirectory } from '../support/workspace.js';

vi.mock('node:fs', async (importOriginal) => {
  const original = await importOriginal<typeof import('node:fs')>();
  return {
    ...original,
    writeFileSync: vi.fn(original.writeFileSync),
    renameSync: vi.fn(original.renameSync),
  };
});
const original = await vi.importActual<typeof import('node:fs')>('node:fs');
const roots: string[] = [];
afterEach(() => {
  vi.mocked(writeFileSync).mockImplementation(original.writeFileSync);
  vi.mocked(renameSync).mockImplementation(original.renameSync);
  roots.splice(0).forEach(cleanup);
});

test('invalid UTF-8 log bytes are preserved with a warning after successful creation', () => {
  const root = temporaryDirectory();
  roots.push(root);
  initialize(root, 'Work');
  const log = join(root, 'log.md');
  const history = Buffer.concat([
    Buffer.from('# Log\n\n## 2026-09-19\n\n- History '),
    Buffer.from([0xff]),
    Buffer.from('\n'),
  ]);
  writeFileSync(log, history);
  const result = create(root, { type: 'project', title: 'Created' });
  expect(result.warnings).toHaveLength(1);
  expect(result.warnings[0]?.code).toBe('LOG_WRITE_FAILED');
  expect(readFileSync(log)).toEqual(history);
  expect(existsSync(join(result.result.path, 'README.md'))).toBe(true);
  expect(existsSync(join(root, '.owf-log.tmp'))).toBe(false);
});

test('failed log replacement preserves history and removes the completed temporary file', () => {
  const root = temporaryDirectory();
  roots.push(root);
  initialize(root, 'Work');
  const log = join(root, 'log.md');
  const history = readFileSync(log);
  vi.mocked(renameSync).mockImplementation(() => {
    throw new Error('Injected rename failure');
  });
  const result = create(root, { type: 'project', title: 'Created' });
  expect(result.warnings).toHaveLength(1);
  expect(result.warnings[0]?.code).toBe('LOG_WRITE_FAILED');
  expect(result.warnings[0]?.message).toContain('Injected rename failure');
  expect(readFileSync(log)).toEqual(history);
  expect(existsSync(join(result.result.path, 'README.md'))).toBe(true);
  expect(existsSync(join(root, '.owf-log.tmp'))).toBe(false);
});

test.each([true, false])(
  'partial log write preserves history or removes newly owned log (existing=%s)',
  (existing) => {
    const root = temporaryDirectory();
    roots.push(root);
    initialize(root, 'Work');
    const log = join(root, 'log.md');
    const history = readFileSync(log, 'utf8');
    if (!existing) unlinkSync(log);
    vi.mocked(writeFileSync).mockImplementation((path, data, options) => {
      if (typeof data === 'string' && data.startsWith('# Log')) {
        original.writeFileSync(path, data.slice(0, 12), options);
        throw new Error('Injected partial log write');
      }
      original.writeFileSync(path, data, options);
    });
    const result = create(root, { type: 'project', title: 'Created' });
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]?.code).toBe('LOG_WRITE_FAILED');
    expect(result.warnings[0]?.message).toContain('Injected partial log write');
    expect(existsSync(join(result.result.path, 'README.md'))).toBe(true);
    if (existing) expect(readFileSync(log, 'utf8')).toBe(history);
    else expect(existsSync(log)).toBe(false);
    expect(existsSync(join(root, '.owf-log.tmp'))).toBe(false);
  },
);

test('foreign temporary log file is preserved and reported as warning', () => {
  const root = temporaryDirectory();
  roots.push(root);
  initialize(root, 'Work');
  const log = join(root, 'log.md');
  const history = readFileSync(log, 'utf8');
  writeFileSync(join(root, '.owf-log.tmp'), 'Foreign');
  expect(
    create(root, { type: 'project', title: 'Created' }).warnings[0]?.code,
  ).toBe('LOG_WRITE_FAILED');
  expect(readFileSync(log, 'utf8')).toBe(history);
  expect(readFileSync(join(root, '.owf-log.tmp'), 'utf8')).toBe('Foreign');
});
test.each([
  'action_events',
  'view_events',
  'view_order',
  'validation',
  'invalid',
])('archive rolls back all records and history on %s failure', (failure) => {
  const root = temporaryDirectory();
  roots.push(root);
  const { store } = initialize(root, 'Work');
  mkdirSync(join(root, '_views'));
  const file = join(root, '_views', 'board.md');
  copyFileSync(
    new URL('../../docs/examples/work-board.md', import.meta.url),
    file,
  );
  const view = createView(root, {
    title: 'Work',
    definition: '/_views/board.md',
  }).result.view.id;
  const { id } = createAction(root, { title: 'Draft' }).result.action;
  moveAction(root, id, { view, column: 'todo' });
  if (failure !== 'invalid') moveAction(root, id, { view, column: 'done' });
  if (failure === 'validation') writeFileSync(file, 'broken');
  else if (failure !== 'invalid') {
    const db = new DatabaseSync(store);
    try {
      const operation = failure === 'view_order' ? 'DELETE' : 'INSERT';
      db.exec(
        `CREATE TRIGGER fail_archive BEFORE ${operation} ON ${failure} BEGIN SELECT RAISE(ABORT,'injected failure'); END`,
      );
    } finally {
      db.close();
    }
  }
  const before = semanticSnapshot(root, store);
  expect(() => archiveAction(root, id)).toThrow(
    expect.objectContaining({
      code:
        failure === 'validation'
          ? 'INVALID_VIEW_DEFINITION'
          : 'ACTION_UPDATE_FAILED',
    }),
  );
  expect(semanticSnapshot(root, store)).toEqual(before);
});
