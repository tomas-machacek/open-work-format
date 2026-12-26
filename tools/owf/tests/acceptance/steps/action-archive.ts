import { Given, When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  initialize,
  createAction,
  archiveAction,
  createView,
  moveAction,
  showView,
  listActions,
  getAction,
} from '../../../src/bootstrap/workspaces.js';
import { semanticSnapshot } from '../../support/store-snapshot.js';

interface ArchiveWorld {
  root: string;
  store: string;
  targetId: string;
  boards: string[];
  archiveBefore: ReturnType<typeof semanticSnapshot>;
  rejection: unknown;
}

function order(root: string, view: string) {
  return showView(root, view).result.columns.flatMap((c) =>
    c.members.map((m) => [m.title, m.position]),
  );
}

function arrange(world: ArchiveWorld, state: string, count = 1) {
  const { root } = world;
  world.store = initialize(root).store;
  mkdirSync(join(root, '_views'));
  const definition = readFileSync(
    new URL('../../../docs/examples/work-board.md', import.meta.url),
    'utf8',
  );
  writeFileSync(
    join(root, '_views', 'board.md'),
    definition.replace('status: completed', 'status: [completed, cancelled]'),
  );
  world.boards = ['First', 'Second']
    .slice(0, count)
    .map(
      (title) =>
        createView(root, { title, definition: '/_views/board.md' }).result.view
          .id,
    );
  const initial = state === 'archived' ? 'completed' : state;
  const [a, b] = ['A', 'B', 'C'].map(
    (title) => createAction(root, { title, state: initial }).result.action.id,
  );
  world.targetId = b!;
  if (state === 'archived') archiveAction(root, b!);
  else {
    if (count === 2)
      moveAction(root, a!, {
        view: world.boards[1]!,
        column: 'done',
        position: 3,
      });
    for (const view of world.boards) {
      if (count === 2 || state === 'completed')
        moveAction(root, b!, { view, column: 'done', position: 2 });
      assert.deepEqual(
        order(root, view),
        view === world.boards[0]
          ? [
              ['A', 1],
              ['B', 2],
              ['C', 3],
            ]
          : [
              ['C', 1],
              ['B', 2],
              ['A', 3],
            ],
      );
    }
  }
  assert.equal(getAction(root, b!).result.action.state, state);
  world.archiveBefore = semanticSnapshot(root, world.store);
}

Given(
  'a cancelled Action placed between two cards in each of two Views',
  function (this: ArchiveWorld) {
    arrange(this, 'cancelled', 2);
    assert.equal(listActions(this.root).result.actions.length, 3);
  },
);
When('I archive that Action', function (this: ArchiveWorld) {
  archiveAction(this.root, this.targetId);
});
Then(
  'it is absent from Default Kanban and both Views',
  function (this: ArchiveWorld) {
    assert.deepEqual(
      listActions(this.root)
        .result.actions.map((a) => a.title)
        .sort(),
      ['A', 'C'],
    );
    for (const view of this.boards)
      assert.deepEqual(
        order(this.root, view)
          .map(([title]) => title)
          .sort(),
        ['A', 'C'],
      );
  },
);
Then(
  'each View keeps its remaining cards in their previous relative order',
  function (this: ArchiveWorld) {
    const db = new DatabaseSync(this.store, { readOnly: true });
    try {
      for (const [index, view] of this.boards.entries()) {
        const expected =
          index === 0
            ? [
                ['A', 1],
                ['C', 2],
              ]
            : [
                ['C', 1],
                ['A', 2],
              ];
        assert.deepEqual(
          db
            .prepare(
              'SELECT title, rank FROM view_order JOIN actions ON actions.id = action_id WHERE view_id = ? ORDER BY rank',
            )
            .all(view)
            .map((row) => [row.title, row.rank]),
          expected,
        );
        assert.deepEqual(order(this.root, view), expected);
      }
    } finally {
      db.close();
    }
  },
);
Given(
  'an Action in state {word}',
  function (this: ArchiveWorld, state: string) {
    arrange(this, state);
  },
);
When('I attempt to archive it', function (this: ArchiveWorld) {
  try {
    archiveAction(this.root, this.targetId);
  } catch (error) {
    this.rejection = error;
  }
});
Then(
  'I receive an explanation of the invalid transition',
  function (this: ArchiveWorld) {
    assert.ok(this.rejection instanceof Error);
    const state = getAction(this.root, this.targetId).result.action.state;
    assert.match(
      this.rejection.message,
      new RegExp(
        'Cannot archive Action in state ' +
          state +
          '[.] Only completed or cancelled',
        'u',
      ),
    );
  },
);
function unchanged(this: ArchiveWorld) {
  assert.deepEqual(semanticSnapshot(this.root, this.store), this.archiveBefore);
}
Then(
  'the Action, View organization and event history are unchanged',
  unchanged,
);
Given(
  'a completed Action with a saved position in a View',
  function (this: ArchiveWorld) {
    arrange(this, 'completed');
  },
);
When(
  'recording the archive event fails during archival',
  function (this: ArchiveWorld) {
    const db = new DatabaseSync(this.store);
    try {
      db.exec(
        "CREATE TRIGGER fail_archive BEFORE INSERT ON action_events WHEN NEW.kind = 'action.archived' BEGIN SELECT RAISE(ABORT,'archive event failure'); END",
      );
      assert.throws(() => archiveAction(this.root, this.targetId), {
        code: 'ACTION_UPDATE_FAILED',
      });
    } finally {
      db.exec('DROP TRIGGER fail_archive');
      db.close();
    }
  },
);
Then(
  'the Action remains completed in its original position',
  function (this: ArchiveWorld) {
    assert.equal(
      getAction(this.root, this.targetId).result.action.state,
      'completed',
    );
    assert.deepEqual(order(this.root, this.boards[0]!), [
      ['A', 1],
      ['B', 2],
      ['C', 3],
    ]);
  },
);
Then('the event history is unchanged', unchanged);
