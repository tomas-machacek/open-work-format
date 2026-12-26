import { afterEach, expect, test } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
  renameSync,
} from 'node:fs';
import {
  initialize,
  create,
  createAction,
  getAction,
  listActions,
  setAction,
  actionPorts,
} from '../../src/bootstrap/workspaces.js';
import {
  createAction as createWithPorts,
  setAction as setWithPorts,
} from '../../src/application/actions/index.js';
import { cleanup, snapshot, temporaryDirectory } from '../support/workspace.js';

const roots: string[] = [];
function workspace() {
  const root = temporaryDirectory();
  roots.push(root);
  const { store } = initialize(root, 'Actions');
  return { root, store };
}
function sql(store: string, statement: string) {
  const db = new DatabaseSync(store);
  try {
    db.exec(statement);
  } finally {
    db.close();
  }
}
function rows(store: string, table: string) {
  const db = new DatabaseSync(store, { readOnly: true });
  try {
    return db.prepare(`SELECT * FROM ${table}`).all();
  } finally {
    db.close();
  }
}
afterEach(() => roots.splice(0).forEach(cleanup));

test('creation persists each initial state with one creation event and one supplied ID/time', () => {
  const { root, store } = workspace();
  const inputs = [
    {},
    ...['open', 'in_progress', 'waiting', 'completed', 'cancelled'].map(
      (state) => ({ state }),
    ),
    { state: 'waiting', waitingFor: "  Život\n' reply  " },
  ];
  for (const input of inputs) {
    let ids = 0;
    let clocks = 0;
    const action = createWithPorts(
      root,
      { title: 'Work', ...input },
      {
        ...actionPorts,
        newId: () => {
          ids++;
          return actionPorts.newId();
        },
        now: () => {
          clocks++;
          return '2026-09-26T10:00:00.000Z';
        },
      },
    ).result.action;
    expect(ids).toBe(1);
    expect(clocks).toBe(1);
    expect(action.state).toBe(input.state ?? 'open');
    expect(action.waiting_for).toBe(
      'waitingFor' in input ? input.waitingFor : undefined,
    );
    expect(action.updated_at).toBe(action.created_at);
    expect(getAction(root, action.id).result.action).toEqual(action);
    expect(
      listActions(root, { state: [action.state] }).result.actions,
    ).toContainEqual(action);
    expect(
      rows(store, 'action_events').filter(
        (event) => event.action_id === action.id,
      ),
    ).toEqual([
      expect.objectContaining({
        kind: 'action.created',
        created_at: action.created_at,
        old_state: null,
        old_waiting_for: null,
        new_state: action.state,
        new_waiting_for: action.waiting_for ?? null,
      }),
    ]);
  }
  expect(rows(store, 'actions')).toHaveLength(inputs.length);
  expect(rows(store, 'action_events')).toHaveLength(inputs.length);
});

test('invalid initial state or waiting reason leaves the Workspace unchanged', () => {
  const { root } = workspace();
  const before = snapshot(root);
  for (const input of [
    { state: 'archived' },
    { state: 'unknown' },
    { state: 'open,waiting' },
    { state: 'waiting', waitingFor: ' \n\t' },
    { waitingFor: 'Reply' },
    ...['open', 'in_progress', 'completed', 'cancelled'].map((state) => ({
      state,
      waitingFor: 'Reply',
    })),
  ]) {
    expect(() => createAction(root, { title: 'Invalid', ...input })).toThrow(
      expect.objectContaining({ code: 'INVALID_ARGUMENT' }),
    );
    expect(snapshot(root)).toEqual(before);
  }
});

test('state and reason edits correlate events; no-ops preserve every byte even after owner disappears', () => {
  const { root, store } = workspace();
  const owner = create(root, { type: 'project', title: 'Owner' }).result;
  const initial = createWithPorts(
    owner.path,
    { title: 'Work', description: 'Keep' },
    { ...actionPorts, now: () => '2026-09-20T10:00:00.000Z' },
  ).result.action;
  renameSync(owner.path, join(root, 'moved-owner'));
  const enteredAt = '2026-09-21T10:00:00.000Z';
  const editedAt = '2026-09-21T11:00:00.000Z';
  const completedAt = '2026-09-21T12:00:00.000Z';
  let at = enteredAt;
  const change = (state: string, waitingFor?: string) =>
    setWithPorts(
      root,
      initial.id,
      { state, waitingFor },
      { ...actionPorts, now: () => at },
    );
  change('waiting', 'First');
  at = editedAt;
  const changed = change('waiting', '  Second\nŽivot  ');
  expect(changed.result.status).toBe('updated');
  expect(changed.result.action).toEqual({
    ...initial,
    state: 'waiting',
    waiting_for: '  Second\nŽivot  ',
    updated_at: at,
  });
  const before = snapshot(root);
  at = completedAt;
  expect(change('waiting').result.status).toBe('unchanged');
  expect(change('waiting', '  Second\nŽivot  ').result.action).toEqual(
    changed.result.action,
  );
  expect(getAction(root, initial.id).result.action).toEqual(
    changed.result.action,
  );
  expect(listActions(root, { state: ['waiting'] }).result.actions).toEqual([
    changed.result.action,
  ]);
  expect(snapshot(root)).toEqual(before);
  change('completed');
  expect(rows(store, 'action_events').slice(1)).toEqual([
    expect.objectContaining({
      action_id: initial.id,
      kind: 'action.state_changed',
      created_at: enteredAt,
      old_state: 'open',
      new_state: 'waiting',
      old_waiting_for: null,
      new_waiting_for: 'First',
      changed_fields: JSON.stringify(['state', 'waiting_for']),
    }),
    expect.objectContaining({
      action_id: initial.id,
      created_at: editedAt,
      old_state: 'waiting',
      new_state: 'waiting',
      old_waiting_for: 'First',
      new_waiting_for: '  Second\nŽivot  ',
      changed_fields: JSON.stringify(['waiting_for']),
    }),
    expect.objectContaining({
      action_id: initial.id,
      created_at: completedAt,
      old_state: 'waiting',
      new_state: 'completed',
      old_waiting_for: '  Second\nŽivot  ',
      new_waiting_for: null,
      changed_fields: JSON.stringify(['state', 'waiting_for']),
    }),
  ]);
});

test('clock rollback rejects a real change without damaging the Action or Event Log', () => {
  const { root, store } = workspace();
  const createdAt = '2026-09-24T12:00:00.000Z';
  const action = createWithPorts(
    root,
    { title: 'Clock rollback' },
    { ...actionPorts, now: () => createdAt },
  ).result.action;
  const ports = {
    ...actionPorts,
    now: () => '2026-09-24T11:59:59.000Z',
  };
  const before = snapshot(root);
  expect(
    setWithPorts(root, action.id, { state: 'open' }, ports).result.status,
  ).toBe('unchanged');
  expect(() =>
    setWithPorts(root, action.id, { state: 'completed' }, ports),
  ).toThrow(expect.objectContaining({ code: 'ACTION_UPDATE_FAILED' }));
  expect(snapshot(root)).toEqual(before);
  expect(getAction(root, action.id).result.action).toEqual(action);
  expect(listActions(root).result.actions).toEqual([action]);
  expect(rows(store, 'action_events')).toHaveLength(1);
  expect(
    setWithPorts(
      root,
      action.id,
      { state: 'completed' },
      {
        ...actionPorts,
        now: () => createdAt,
      },
    ).result.status,
  ).toBe('updated');
});

test('the write transaction excludes a competing writer after the Action is read', () => {
  const { root, store } = workspace();
  const action = createAction(root, { title: 'Concurrent change' }).result
    .action;
  const result = setWithPorts(
    root,
    action.id,
    { state: 'completed' },
    {
      ...actionPorts,
      actions: {
        ...actionPorts.actions,
        update(path, id, change, placements, time) {
          return actionPorts.actions.update(
            path,
            id,
            (current, target, snapshot) => {
              const writer = new DatabaseSync(path);
              try {
                writer.exec('PRAGMA busy_timeout = 0');
                expect(() =>
                  writer
                    .prepare('UPDATE actions SET state = ? WHERE id = ?')
                    .run('cancelled', id),
                ).toThrow(/locked/);
              } finally {
                writer.close();
              }
              return change(current, target, snapshot);
            },
            placements,
            time,
          );
        },
      },
    },
  );
  expect(getAction(root, action.id).result.action).toEqual(
    result.result.action,
  );
  expect(result.result.action.state).toBe('completed');
  expect(rows(store, 'action_events').slice(1)).toEqual([
    expect.objectContaining({
      action_id: action.id,
      old_state: 'open',
      new_state: 'completed',
    }),
  ]);
});

test.each(['update', 'event', 'commit', 'conflict'])(
  'state change %s failure rolls back Action and Event Log',
  (failure) => {
    const { root, store } = workspace();
    const action = createAction(root, { title: 'Original' }).result.action;
    if (failure === 'commit')
      sql(
        store,
        `CREATE TABLE fault (id TEXT REFERENCES actions(id) DEFERRABLE INITIALLY DEFERRED);
      CREATE TRIGGER fail_commit AFTER INSERT ON action_events BEGIN INSERT INTO fault VALUES ('missing'); END;`,
      );
    else if (failure === 'conflict')
      sql(
        store,
        `CREATE TRIGGER stale BEFORE UPDATE ON actions BEGIN SELECT RAISE(IGNORE); END;`,
      );
    else
      sql(
        store,
        `CREATE TRIGGER fail_write BEFORE ${failure === 'update' ? 'UPDATE ON actions' : 'INSERT ON action_events'} BEGIN SELECT RAISE(ABORT, 'fault'); END;`,
      );
    const before = snapshot(root);
    expect(() =>
      setAction(root, action.id, { state: 'waiting', waitingFor: 'Reply' }),
    ).toThrow(
      expect.objectContaining({
        code:
          failure === 'conflict' ? 'ACTION_CONFLICT' : 'ACTION_UPDATE_FAILED',
      }),
    );
    expect(snapshot(root)).toEqual(before);
    expect(rows(store, 'actions')).toHaveLength(1);
    expect(rows(store, 'action_events')).toHaveLength(1);
  },
);

test('a concurrent writer is refused without overwriting its pending state', () => {
  const { root, store } = workspace();
  const action = createAction(root, { title: 'Original' }).result.action;
  const db = new DatabaseSync(store);
  try {
    db.exec("BEGIN IMMEDIATE; UPDATE actions SET state = 'cancelled'");
    expect(() => setAction(root, action.id, { state: 'completed' })).toThrow(
      expect.objectContaining({ code: 'ACTION_UPDATE_FAILED' }),
    );
    expect(db.prepare('SELECT state FROM actions').get()?.state).toBe(
      'cancelled',
    );
    db.exec('ROLLBACK');
  } finally {
    db.close();
  }
  expect(getAction(root, action.id).result.action).toEqual(action);
  expect(rows(store, 'action_events')).toHaveLength(1);
});

test('set distinguishes missing Action, unreadable row and missing store without mutation', () => {
  const { root, store } = workspace();
  const action = createAction(root, { title: 'Original' }).result.action;
  const before = snapshot(root);
  expect(() =>
    setAction(root, '00000000-0000-4000-8000-000000000000', {
      state: 'waiting',
    }),
  ).toThrow(expect.objectContaining({ code: 'ACTION_NOT_FOUND' }));
  expect(snapshot(root)).toEqual(before);
  sql(store, "UPDATE actions SET title = ' padded '");
  const corrupt = snapshot(root);
  expect(() => setAction(root, action.id, { state: 'waiting' })).toThrow(
    expect.objectContaining({ code: 'ACTION_READ_FAILED' }),
  );
  expect(snapshot(root)).toEqual(corrupt);
  unlinkSync(store);
  const missing = snapshot(root);
  expect(() => setAction(root, action.id, { state: 'waiting' })).toThrow(
    expect.objectContaining({ code: 'STORE_UNAVAILABLE' }),
  );
  expect(snapshot(root)).toEqual(missing);
});

test.each([
  "state = 'archived'",
  "state = 'archived', archived_from = 'open'",
  "state = 'archived', archived_from = 'completed', manual_block = 'invalid'",
  "archived_from = 'cancelled'",
  "waiting_for = 'invalid outside waiting'",
  "state = 'waiting', waiting_for = char(9)",
])(
  'invalid new row fields are rejected even outside the state filter: %s',
  (assignment) => {
    const { root, store } = workspace();
    const action = createAction(root, { title: 'Bad' }).result.action;
    sql(
      store,
      `PRAGMA ignore_check_constraints = ON; UPDATE actions SET ${assignment}`,
    );
    const before = snapshot(root);
    // Bypass discovery's quick_check to exercise row validation itself.
    for (const read of [
      () => actionPorts.actions.get(store, action.id),
      () => actionPorts.actions.list(store, { states: ['completed'] }),
      () => actionPorts.actions.update(store, action.id, (current) => current),
    ])
      expect(read).toThrow(
        expect.objectContaining({ code: 'ACTION_READ_FAILED' }),
      );
    expect(snapshot(root)).toEqual(before);
  },
);

test('literal descriptions, omitted versus empty, identity and one shared clock value persist with events', () => {
  const { root, store } = workspace();
  const markdown = Object.fromEntries(
    Object.entries(snapshot(root)).filter(([key]) => !key.startsWith('_store')),
  );
  const actions = [undefined, '', "\n# Literal ' ?\nŽivot **yes**\n"].map(
    (description) =>
      createWithPorts(
        root,
        { title: '  Same title  ', description },
        { ...actionPorts, now: () => '2026-09-20T10:20:30.000Z' },
      ).result.action,
  );
  expect(new Set(actions.map((action) => action.id)).size).toBe(3);
  const events = rows(store, 'action_events');
  actions.forEach((action) => {
    expect(action.title).toBe('Same title');
    expect(action.updated_at).toBe(action.created_at);
    expect(getAction(root, action.id).result.action).toEqual(action);
    expect(events.filter((event) => event.action_id === action.id)).toEqual([
      expect.objectContaining({
        kind: 'action.created',
        action_id: action.id,
        created_at: action.created_at,
      }),
    ]);
  });
  expect(actions[0]).not.toHaveProperty('description');
  expect(actions[1]?.description).toBe('');
  expect(actions[2]?.description).toBe("\n# Literal ' ?\nŽivot **yes**\n");
  expect(events).toHaveLength(3);
  expect(
    Object.fromEntries(
      Object.entries(snapshot(root)).filter(
        ([key]) => !key.startsWith('_store'),
      ),
    ),
  ).toEqual(markdown);
});

test.each(['action', 'event', 'commit'])(
  'failure at %s rolls back both records and preserves prior data',
  (failure) => {
    const { root, store } = workspace();
    createAction(root, { title: 'Existing' });
    if (failure === 'commit')
      sql(
        store,
        `
    CREATE TABLE fault (id TEXT REFERENCES actions(id) DEFERRABLE INITIALLY DEFERRED);
    CREATE TRIGGER fail_commit AFTER INSERT ON action_events BEGIN INSERT INTO fault VALUES ('missing'); END;
  `,
      );
    else
      sql(
        store,
        `CREATE TRIGGER fail_write BEFORE INSERT ON ${failure === 'action' ? 'actions' : 'action_events'} BEGIN SELECT RAISE(ABORT, 'private SQL detail'); END;`,
      );
    const before = snapshot(root);
    expect(() =>
      createAction(root, {
        title: 'Must roll back',
        state: 'waiting',
        waitingFor: 'Reply',
      }),
    ).toThrow(expect.objectContaining({ code: 'ACTION_CREATE_FAILED' }));
    expect(snapshot(root)).toEqual(before);
    expect(rows(store, 'actions')).toHaveLength(1);
    expect(rows(store, 'action_events')).toHaveLength(1);
  },
);

test.each(['1', '2', '3', '4', '5', '10', '99'])(
  'schema %s rejected without writes by init and all create/get operations',
  (version) => {
    const { root, store } = workspace();
    const action = createAction(root, { title: 'Existing' }).result.action;
    if (version === '2')
      sql(
        store,
        `
        ALTER TABLE actions RENAME TO newer_actions;
        ALTER TABLE action_events RENAME TO newer_events;
        CREATE TABLE actions (
          id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL CHECK(length(trim(title)) > 0),
          state TEXT NOT NULL CHECK(state = 'open'), owner_url TEXT NOT NULL,
          description TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
        ) STRICT;
        CREATE TABLE action_events (
          event_id INTEGER PRIMARY KEY, kind TEXT NOT NULL CHECK(kind = 'action.created'),
          action_id TEXT NOT NULL REFERENCES actions(id), created_at TEXT NOT NULL
        ) STRICT;
        INSERT INTO actions SELECT id,title,state,owner_url,description,created_at,updated_at FROM newer_actions;
        INSERT INTO action_events SELECT event_id,kind,action_id,created_at FROM newer_events;
        DROP TABLE newer_events;
        DROP TABLE newer_actions;
      `,
      );
    sql(
      store,
      `UPDATE owf_metadata SET value = '${version}' WHERE key = 'schema_version'`,
    );
    const before = snapshot(root);
    for (const operation of [
      () => initialize(root),
      () => create(root, { type: 'project', title: 'Project' }),
      () => create(root, { type: 'outcome', title: 'Outcome', owner: '/' }),
      () => createAction(root, { title: 'Action' }),
      () => getAction(root, action.id),
      () => listActions(root),
      () => setAction(root, action.id, { state: 'waiting' }),
    ]) {
      expect(operation).toThrow(
        expect.objectContaining({ code: 'UNSUPPORTED_STORE_VERSION' }),
      );
      expect(snapshot(root)).toEqual(before);
    }
  },
);

test('schema 6 discovery rejects an event table that only mentions action.updated outside the kind constraint', () => {
  const { root, store } = workspace();
  sql(
    store,
    `DROP TABLE action_events;
     CREATE TABLE action_events (
       event_id INTEGER PRIMARY KEY,
       kind TEXT NOT NULL CHECK(kind IN ('action.created','action.state_changed')),
       action_id TEXT NOT NULL REFERENCES actions(id), created_at TEXT NOT NULL,
       old_state TEXT, new_state TEXT, old_waiting_for TEXT, new_waiting_for TEXT,
       changed_fields TEXT DEFAULT 'action.updated', old_owner_url TEXT, new_owner_url TEXT
     ) STRICT;`,
  );
  const before = snapshot(root);
  expect(() => initialize(root)).toThrow(
    expect.objectContaining({ code: 'INVALID_STORE' }),
  );
  expect(snapshot(root)).toEqual(before);
});

test('nearest owner inference traverses ordinary docs; explicit Workspace wins; closed ancestors never fall back', () => {
  const { root } = workspace();
  const project = create(root, { type: 'project', title: 'Kitchen' }).result;
  const outcome = create(project.path, {
    type: 'outcome',
    title: 'Ready',
  }).result;
  const notes = join(outcome.path, 'notes');
  mkdirSync(notes);
  writeFileSync(
    join(notes, 'README.md'),
    '---\ntags: [notes]\n---\n# Ordinary documentation',
  );
  expect(
    createAction(notes, { title: 'Inferred' }).result.action.owner.url,
  ).toBe(outcome.url);
  expect(
    createAction(notes, { title: 'Explicit', owner: '/' }).result.action.owner
      .url,
  ).toBe('/');
  const readme = join(project.path, 'README.md');
  writeFileSync(
    readme,
    readFileSync(readme, 'utf8').replace('state: active', 'state: completed'),
  );
  const before = snapshot(root);
  for (const input of [
    { title: 'Inferred' },
    { title: 'Explicit', owner: outcome.url },
    { title: 'Invalid', owner: '/_projects/missing/' },
  ]) {
    expect(() => createAction(notes, input)).toThrow(
      expect.objectContaining({ code: 'INVALID_OWNER' }),
    );
    expect(snapshot(root)).toEqual(before);
  }
});

test('a nearest candidate in an infrastructure directory is not skipped', () => {
  const { root } = workspace();
  const project = create(root, { type: 'project', title: 'Kitchen' }).result;
  const invalid = join(project.path, '_hidden');
  mkdirSync(invalid);
  writeFileSync(
    join(invalid, 'README.md'),
    readFileSync(join(project.path, 'README.md')),
  );
  const before = snapshot(root);
  expect(() => createAction(invalid, { title: 'No fallback' })).toThrow(
    expect.objectContaining({ code: 'INVALID_OWNER' }),
  );
  expect(snapshot(root)).toEqual(before);
});

test('get is read-only from a malformed or terminal owner; missing and broken stores differ', () => {
  const { root, store } = workspace();
  const owner = create(root, { type: 'project', title: 'Owner' }).result;
  const action = createAction(owner.path, { title: 'Read me' }).result.action;
  const readme = join(owner.path, 'README.md');
  for (const text of [
    '---\ntype: OWF Project\ntitle: [broken\n---',
    readFileSync(readme, 'utf8').replace('state: active', 'state: completed'),
  ]) {
    writeFileSync(readme, text);
    const before = snapshot(root);
    expect(getAction(root, action.id).result.action).toEqual(action);
    expect(getAction(owner.path, action.id).result.action).toEqual(action);
    expect(
      listActions(owner.path, { owner: owner.url, recursive: true }).result
        .actions,
    ).toEqual([action]);
    expect(snapshot(root)).toEqual(before);
  }
  const before = snapshot(root);
  expect(
    getAction(root, `owf:action:${action.id.toUpperCase()}`).result.action,
  ).toEqual(action);
  expect(() => getAction(root, '00000000-0000-4000-8000-000000000000')).toThrow(
    expect.objectContaining({ code: 'ACTION_NOT_FOUND' }),
  );
  expect(snapshot(root)).toEqual(before);
  sql(store, "UPDATE actions SET owner_url = '/../' ");
  expect(() => getAction(root, action.id)).toThrow(
    expect.objectContaining({ code: 'ACTION_READ_FAILED' }),
  );
  unlinkSync(store);
  expect(() => getAction(root, action.id)).toThrow(
    expect.objectContaining({ code: 'STORE_UNAVAILABLE' }),
  );
  expect(() => listActions(root)).toThrow(
    expect.objectContaining({ code: 'STORE_UNAVAILABLE' }),
  );
});

test('explicit owners bypass damaged context; inferred Action and Outcome owners fail without fallback', () => {
  const { root } = workspace();
  const project = create(root, { type: 'project', title: 'Project' }).result;
  const outcome = create(project.path, {
    type: 'outcome',
    title: 'Outcome',
  }).result;
  writeFileSync(
    join(outcome.path, 'README.md'),
    '---\ntype: OWF Outcome\ntitle: [broken\n---',
  );
  const before = snapshot(root);
  expect(initialize(outcome.path).root).toBe(root);
  for (const operation of [
    () => createAction(outcome.path, { title: 'No fallback' }),
    () => create(outcome.path, { type: 'outcome', title: 'No fallback' }),
  ]) {
    expect(operation).toThrow(
      expect.objectContaining({ code: 'INVALID_OWNER' }),
    );
    expect(snapshot(root)).toEqual(before);
  }
  expect(
    createAction(outcome.path, { title: 'Workspace', owner: '/' }).result.action
      .owner.url,
  ).toBe('/');
  expect(
    createAction(outcome.path, { title: 'Project', owner: project.url }).result
      .action.owner.url,
  ).toBe(project.url);
  expect(
    create(outcome.path, {
      type: 'outcome',
      title: 'Sibling',
      owner: project.url,
    }).result.owner,
  ).toBe(project.url);
  expect(readFileSync(join(outcome.path, 'README.md'), 'utf8')).toBe(
    '---\ntype: OWF Outcome\ntitle: [broken\n---',
  );
});

test('parked Outcome ancestry permits active children without reactivation; terminal and archived ancestry rejects them', () => {
  const { root } = workspace();
  const project = create(root, { type: 'project', title: 'Project' }).result;
  const parent = create(project.path, {
    type: 'outcome',
    title: 'Parent',
  }).result;
  const child = create(parent.path, { type: 'outcome', title: 'Child' }).result;
  const readme = join(parent.path, 'README.md');
  const original = readFileSync(readme, 'utf8');
  writeFileSync(
    readme,
    original.replace('state: active', 'state: parked\n  parking_reason: Later'),
  );
  const parked = snapshot(parent.path);
  expect(
    createAction(child.path, { title: 'Allowed' }).result.action.owner.url,
  ).toBe(child.url);
  expect(snapshot(parent.path)).toEqual(parked);
  for (const state of [
    'achieved',
    'abandoned',
    'archived\n  archived_from: achieved',
  ]) {
    writeFileSync(readme, original.replace('state: active', `state: ${state}`));
    const before = snapshot(root);
    expect(() => createAction(child.path, { title: 'Rejected' })).toThrow(
      expect.objectContaining({ code: 'INVALID_OWNER' }),
    );
    expect(snapshot(root)).toEqual(before);
  }
});

test.each([
  "title = ' padded '",
  "created_at = 'not-a-time'",
  "updated_at = '2020-01-01T00:00:00.000Z'",
  "owner_url = 'broken'",
])(
  'get and list reject malformed persisted data (%s) without writes',
  (assignment) => {
    const { root, store } = workspace();
    const action = createAction(root, { title: 'Existing' }).result.action;
    sql(store, `UPDATE actions SET ${assignment}`);
    createAction(root, { title: 'Valid companion' });
    const before = snapshot(root);
    expect(() => getAction(root, action.id)).toThrow(
      expect.objectContaining({ code: 'ACTION_READ_FAILED' }),
    );
    for (const filter of [
      {},
      { owner: '/' },
      { owner: '/', recursive: true },
      { owner: '/missing/' },
      { owner: '/missing/', recursive: true },
      { search: 'Valid companion' },
      { search: 'no match', state: ['waiting'], owner: '/missing/' },
    ])
      expect(() => listActions(root, filter)).toThrow(
        expect.objectContaining({ code: 'ACTION_READ_FAILED' }),
      );
    expect(snapshot(root)).toEqual(before);
  },
);

test('list is empty or ordered by stored creation time then ID, preserving full records and every byte', () => {
  const { root } = workspace();
  expect(listActions(root).result.actions).toEqual([]);
  const actions = [
    [
      '00000000-0000-4000-8000-000000000002',
      '2026-09-20T10:00:00.000Z',
      undefined,
    ],
    ['00000000-0000-4000-8000-000000000001', '2026-09-20T10:00:00.000Z', ''],
    [
      '00000000-0000-4000-8000-000000000003',
      '2026-09-21T10:00:00.000Z',
      "# Literal\n' % _ Život",
    ],
  ].map(
    ([id, time, description]) =>
      createWithPorts(
        root,
        { title: 'Same', description },
        {
          ...actionPorts,
          newId: () => id!,
          now: () => time!,
        },
      ).result.action,
  );
  const before = snapshot(root);
  for (let repeat = 0; repeat < 2; repeat++) {
    expect(listActions(root)).toEqual({
      result: {
        status: 'listed',
        type: 'actions',
        root,
        actions: [actions[2], actions[1], actions[0]],
      },
      warnings: [],
    });
    expect(listActions(root, { owner: '/unknown/' }).result.actions).toEqual(
      [],
    );
  }
  expect(listActions(root, { search: 'same' }).result.actions).toEqual([
    actions[2],
    actions[1],
    actions[0],
  ]);
  expect(snapshot(root)).toEqual(before);
});

test('canonical filters treat percent and underscore literally and keep stale stored ownership after a move', () => {
  const { root, store } = workspace();
  const project = create(root, { type: 'project', title: 'Original' }).result;
  const action = createAction(project.path, { title: 'Stale' }).result.action;
  renameSync(project.path, join(root, '_projects', 'moved'));
  const beforeMoveRead = snapshot(root);
  expect(
    listActions(root, { owner: project.url, recursive: true, search: 'stale' })
      .result.actions,
  ).toEqual([action]);
  expect(
    listActions(root, { owner: '/_projects/moved/', recursive: true }).result
      .actions,
  ).toEqual([]);
  expect(snapshot(root)).toEqual(beforeMoveRead);
  const owners = [
    '/a_b%25/',
    '/axb%25/',
    '/a_bXYZ25/',
    '/a_b%25/child/',
    '/a_b%25suffix/',
  ];
  const db = new DatabaseSync(store);
  try {
    const insert = db.prepare(
      'INSERT INTO actions (id,title,state,owner_url,description,created_at,updated_at,waiting_for) SELECT ?,title,state,?,description,created_at,updated_at,waiting_for FROM actions WHERE id = ?',
    );
    owners.forEach((owner, index) =>
      insert.run(
        `00000000-0000-4000-8000-00000000000${index}`,
        owner,
        action.id,
      ),
    );
  } finally {
    db.close();
  }
  const before = snapshot(root);
  expect(
    listActions(root, { owner: '/%61_b%25/' }).result.actions.map(
      (a) => a.owner.url,
    ),
  ).toEqual([owners[0]]);
  expect(
    listActions(root, {
      owner: '/%61_b%25/',
      recursive: true,
    }).result.actions.map((a) => a.owner.url),
  ).toEqual([owners[0], owners[3]]);
  expect(
    listActions(root, { owner: '/A_b%25/', recursive: true }).result.actions,
  ).toEqual([]);
  expect(snapshot(root)).toEqual(before);
});

test('list rejects invalid arguments before discovery and distinguishes corrupt store and Workspace metadata', () => {
  const root = temporaryDirectory();
  roots.push(root);
  for (const input of [
    { recursive: true },
    { owner: '/..//' },
    { owner: '/bad%/' },
    { search: '' },
    { search: ' \n\t ' },
  ])
    expect(() => listActions(root, input)).toThrow(
      expect.objectContaining({ code: 'INVALID_ARGUMENT' }),
    );
  expect(snapshot(root)).toEqual({});
  expect(() => listActions(root)).toThrow(
    expect.objectContaining({ code: 'WORKSPACE_NOT_FOUND' }),
  );
  const { store } = initialize(root);
  writeFileSync(store, 'corrupt');
  const before = snapshot(root);
  expect(() => listActions(root)).toThrow(
    expect.objectContaining({ code: 'INVALID_STORE' }),
  );
  expect(snapshot(root)).toEqual(before);
  writeFileSync(
    join(root, 'README.md'),
    '---\ntype: OWF Workspace\ntitle: [broken\n---',
  );
  expect(() => listActions(root)).toThrow(
    expect.objectContaining({ code: 'INVALID_WORKSPACE' }),
  );
});

test('combined edit moves ownership and changes content/state in one event, while identical and clear requests preserve distinctions', () => {
  const { root, store } = workspace();
  const project = create(root, { type: 'project', title: 'Kitchen' }).result;
  const action = createAction(root, { title: 'Call', state: 'completed' })
    .result.action;
  const edited = setAction(root, action.id, {
    title: '  Call supplier  ',
    description: 'Line 1\nLine 2',
    owner: project.url,
    state: 'waiting',
    waitingFor: 'Reply',
  });
  expect(edited.result).toMatchObject({
    status: 'updated',
    action: {
      id: action.id,
      created_at: action.created_at,
      title: 'Call supplier',
      owner: { url: project.url },
      description: 'Line 1\nLine 2',
      state: 'waiting',
      waiting_for: 'Reply',
    },
  });
  expect(rows(store, 'action_events')).toHaveLength(2);
  expect(rows(store, 'action_events')[1]).toMatchObject({
    kind: 'action.updated',
    old_owner_url: '/',
    new_owner_url: project.url,
    old_state: 'completed',
    new_state: 'waiting',
    new_waiting_for: 'Reply',
    changed_fields: JSON.stringify([
      'title',
      'description',
      'owner',
      'state',
      'waiting_for',
    ]),
  });
  renameSync(project.path, join(root, 'moved-kitchen'));
  const before = snapshot(root);
  expect(
    setAction(root, action.id, { title: 'Call supplier' }).result.status,
  ).toBe('unchanged');
  expect(snapshot(root)).toEqual(before);
  expect(() => setAction(root, action.id, { owner: project.url })).toThrow(
    expect.objectContaining({ code: 'INVALID_OWNER' }),
  );
  expect(snapshot(root)).toEqual(before);
  expect(
    setAction(root, action.id, { clearWaitingFor: true }).result.action,
  ).not.toHaveProperty('waiting_for');
  expect(
    setAction(root, action.id, { description: '' }).result.action.description,
  ).toBe('');
  expect(
    setAction(root, action.id, { clearDescription: true }).result.action,
  ).not.toHaveProperty('description');
  expect(
    setAction(root, action.id, { owner: '/' }).result.action.owner.url,
  ).toBe('/');
  expect(rows(store, 'action_events')).toHaveLength(6);
});

test('invalid edit options and failed event insertion leave the entire Action untouched', () => {
  const { root, store } = workspace();
  const action = createAction(root, { title: 'Work' }).result.action;
  const before = snapshot(root);
  for (const input of [
    {},
    { title: ' ' },
    { state: 'open', waitingFor: 'Reply' },
    { clearWaitingFor: true },
    { state: 'completed', clearWaitingFor: true },
    { description: 'x', clearDescription: true },
    { waitingFor: 'Reply', clearWaitingFor: true },
    { title: 'New', owner: '/_projects/missing/' },
  ]) {
    expect(() => setAction(root, action.id, input)).toThrow();
    expect(snapshot(root)).toEqual(before);
  }
  sql(
    store,
    "CREATE TRIGGER fail_edit BEFORE INSERT ON action_events WHEN NEW.kind = 'action.updated' BEGIN SELECT RAISE(ABORT, 'fault'); END;",
  );
  expect(() =>
    setAction(root, action.id, { title: 'New', state: 'waiting' }),
  ).toThrow(expect.objectContaining({ code: 'ACTION_UPDATE_FAILED' }));
  expect(getAction(root, action.id).result.action).toEqual(action);
  expect(rows(store, 'action_events')).toHaveLength(1);
});

test('a content edit invalidates a stale board move even within one clock millisecond', () => {
  const { root } = workspace();
  const time = '2026-09-27T10:00:00.000Z';
  const fixed = { ...actionPorts, now: () => time };
  const initial = createWithPorts(root, { title: 'Work' }, fixed).result.action;
  const edited = setWithPorts(root, initial.id, { title: 'Revised' }, fixed)
    .result.action;
  expect(edited.updated_at).not.toBe(initial.updated_at);
  expect(() =>
    setWithPorts(root, initial.id, { state: 'completed' }, fixed, {
      state: initial.state,
      updated_at: initial.updated_at,
    }),
  ).toThrow(expect.objectContaining({ code: 'ACTION_CONFLICT' }));
  expect(getAction(root, initial.id).result.action).toEqual(edited);
});

test('search matches literal title or description text once and excludes other fields', () => {
  const { root } = workspace();
  const title = createAction(root, { title: 'NÁVRH kuchyne' }).result.action;
  const description = createAction(root, {
    title: 'Invoice',
    description: "**návrh**\nOveriť  navrh % _ ' \\ .* [x]",
  }).result.action;
  const both = createAction(root, { title: 'návrh', description: 'NÁVRH' })
    .result.action;
  createAction(root, {
    title: 'Boundary',
    description: 'Separate',
    state: 'waiting',
    waitingFor: 'Excluded reason',
  });
  createAction(root, { title: 'Empty', description: '' });
  const before = snapshot(root);
  const ids = (search: string) =>
    listActions(root, { search })
      .result.actions.map((a) => a.id)
      .sort();
  expect(ids('  NáVrH  ')).toEqual([title.id, description.id, both.id].sort());
  for (const query of [
    'navrh',
    '**návrh**\nOveriť',
    " % _ ' \\ .* [x]",
    'Overiť  navrh',
  ])
    expect(ids(query)).toEqual([description.id]);
  for (const query of [
    'Overiť navrh',
    'BoundarySeparate',
    'Boundary Separate',
    'Excluded reason',
    'Actions',
    title.id,
    '/',
  ])
    expect(ids(query)).toEqual([]);
  expect(snapshot(root)).toEqual(before);
  const decomposed = createAction(root, { title: 'na\u0301vrh' }).result.action;
  expect(ids('návrh')).not.toContain(decomposed.id);
  // Ignore the intentional creation above when comparing read-only snapshots.
  const afterCreation = snapshot(root);
  expect(ids('NA\u0301VRH')).toEqual([decomposed.id]);
  expect(snapshot(root)).toEqual(afterCreation);
});

test.each(['missing', 'unsupported', 'corrupt'])(
  'search preserves %s store diagnostics without writes',
  (kind) => {
    const { root, store } = workspace();
    const code =
      kind === 'missing'
        ? 'STORE_UNAVAILABLE'
        : kind === 'unsupported'
          ? 'UNSUPPORTED_STORE_VERSION'
          : 'INVALID_STORE';
    if (kind === 'missing') unlinkSync(store);
    else if (kind === 'unsupported')
      sql(
        store,
        "UPDATE owf_metadata SET value = '999' WHERE key = 'schema_version'",
      );
    else writeFileSync(store, 'corrupt');
    const before = snapshot(root);
    expect(() => listActions(root, { search: 'no match' })).toThrow(
      expect.objectContaining({ code }),
    );
    expect(snapshot(root)).toEqual(before);
  },
);

test.each(['completed', 'cancelled'])(
  'schema 11 persists archived %s prerequisites and archive events',
  (source) => {
    const { root, store } = workspace();
    const { id } = createAction(root, { title: 'Source' }).result.action;
    const dependent = createAction(root, { title: 'Dependent' }).result.action;
    expect(rows(store, 'owf_metadata')).toContainEqual({
      key: 'schema_version',
      value: '11',
    });
    for (const assignment of [
      "state='archived', archived_from=NULL",
      "state='archived', archived_from='waiting'",
      "archived_from='completed'",
    ])
      expect(() => sql(store, 'UPDATE actions SET ' + assignment)).toThrow(
        /CHECK constraint/,
      );
    sql(
      store,
      `UPDATE actions SET state='archived', archived_from='${source}' WHERE id='${id}';
 UPDATE actions SET depends_on='["owf:action:${id}"]' WHERE id='${dependent.id}';
 INSERT INTO action_events(kind,action_id,created_at,old_state,new_state) SELECT 'action.archived',id,updated_at,archived_from,state FROM actions WHERE id='${id}'`,
    );
    expect(
      getAction(root, dependent.id).result.action.blocking.dependencies,
    ).toMatchObject([
      {
        state: 'archived',
        archived_from: source,
        satisfied: source === 'completed',
      },
    ]);
  },
);
