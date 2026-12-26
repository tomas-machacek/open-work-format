import type {
  InboxResult,
  ListInboxResult,
  ConsumeInboxResult,
} from '../../application/inbox/index.js';
import { Command, CommanderError } from 'commander';
import {
  inboxTextOptions,
  initOptions,
  createOptions,
  createActionOptions,
  listActionsOptions,
  setActionOptions,
  createViewOptions,
  moveActionOptions,
} from '../../contracts/index.js';
import type {
  ContextInput,
  CreateResult,
} from '../../application/contexts/index.js';
import {
  WorkspaceError,
  type WorkspaceResult,
} from '../../application/workspaces/index.js';
import type {
  ActionProjection,
  ActionInput,
  ActionResult,
  ListActionsInput,
  ListActionsResult,
  SetActionInput,
  DeleteActionResult,
} from '../../application/actions/index.js';
import type {
  CreateViewInput,
  ViewResult,
  ListViewsResult,
  ViewInstance,
  ShowViewResult,
  MoveActionInput,
  MoveActionResult,
  DeleteViewResult,
} from '../../application/views/index.js';

function once(label: string) {
  return (value: string, previous: string | undefined) => {
    if (previous !== undefined)
      throw new WorkspaceError(
        'INVALID_ARGUMENT',
        `Supply ${label} only once.`,
      );
    return value;
  };
}

function onceFlag(label: string) {
  return (_value: string, previous: boolean | undefined) => {
    if (previous)
      throw new WorkspaceError(
        'INVALID_ARGUMENT',
        `Supply ${label} only once.`,
      );
    return true;
  };
}

export async function runCli(
  argv: string[],
  version: string,
  initialize: (title: string | undefined) => WorkspaceResult,
  create: (input: ContextInput) => CreateResult,
  createAction: (input: ActionInput) => ActionResult,
  archiveAction: (identifier: string) => ArchivedResult,
  getAction: (identifier: string) => ActionResult,
  listActions: (input: ListActionsInput) => ListActionsResult,
  setAction: (identifier: string, input: SetActionInput) => ActionResult,
  serve: (port: number) => Promise<string>,
  views: {
    create(input: CreateViewInput): ViewResult;
    get(id: string): ViewResult;
    list(): ListViewsResult;
    show(id: string): ShowViewResult;
    move(id: string, input: MoveActionInput): MoveActionResult;
  },
  inbox: {
    capture(text: string): InboxResult;
    get(id: string): InboxResult;
    list(): ListInboxResult;
    set(id: string, text: string): InboxResult;
    resolve(id: string): ConsumeInboxResult;
    discard(id: string): ConsumeInboxResult;
  },
  deletion: {
    action(id: string): DeleteActionResult;
    view(id: string): DeleteViewResult;
  },
): Promise<void> {
  let json = false;
  const program = new Command()
    .name('owf')
    .description(
      'Initialize an OWF Workspace; manage contexts, Actions, Inbox and View instances',
    )
    .version(version)
    .exitOverride();
  program.configureOutput({
    writeErr: () => {
      /* Errors are rendered once below. */
    },
  });
  const removal = program
    .command('delete')
    .description(
      'Permanently delete one Action or stored View instance without a confirmation prompt',
    );
  for (const type of ['action', 'view'] as const) {
    removal
      .command(type)
      .description(
        type === 'action'
          ? 'Permanently delete an Action; reject references from any other Action (no force bypass)'
          : 'Permanently delete only a View instance and its placement/order; preserve Actions and the shared definition',
      )
      .argument(
        '<id>',
        type === 'action'
          ? 'UUID or owf:action:<UUID>'
          : 'Stored View instance UUID; not a title or definition path',
      )
      .option(
        '--json',
        'Emit a deletion receipt with status, type, root, ID and title; Actions also include URI',
      )
      .addHelpText(
        'after',
        type === 'action'
          ? '\nPermanent and noninteractive. Explicitly remove or redirect incoming dependencies first, even for completed prerequisites or terminal dependents. Outgoing/self dependencies and this Action’s organization in every View are removed; remaining order and historical events are preserved.\nExample: owf delete action owf:action:ACTION_ID --json\n'
          : '\nPermanent and noninteractive. Uses the stored ID without loading its definition, including broken definitions. Other instances and their independent organization survive. Default Kanban is not a stored instance.\nExample: owf delete view VIEW_ID --json\n',
      )
      .action((id: string, options: { json?: boolean }) => {
        json = options.json ?? false;
        const receipt = deletion[type](id);
        const result = receipt.result;
        console.log(
          json
            ? JSON.stringify({ ok: true, ...receipt })
            : `deleted ${result.type}\nTitle: ${result.title}\nID: ${result.id}${'uri' in result ? `\nURI: ${result.uri}` : ''}\nRoot: ${result.root}`,
        );
      });
  }
  program
    .command('init')
    .description('Initialize the current directory, or discover its Workspace')
    .option('--title <title>', 'Workspace title')
    .option('--json', 'Emit a JSON result')
    .action((options: unknown) => {
      const parsed = initOptions.parse(options);
      json = parsed.json ?? false;
      const result = initialize(parsed.title);
      if (!json)
        for (const warning of result.warnings ?? [])
          console.error(`${warning.code}: ${warning.message}`);
      console.log(
        json
          ? JSON.stringify({ ok: true, result })
          : `${result.status}\nRoot: ${result.root}\nTitle: ${result.title}\nStore: ${result.store}`,
      );
    });
  program
    .command('serve')
    .description(
      'Serve an Action board with inline creation for this Workspace on 127.0.0.1; requires built web assets',
    )
    .option('--port <port>', 'Local port (default: 4317)', '4317')
    .action(async (options: { port: string }) => {
      if (
        !/^\d+$/.test(options.port) ||
        Number(options.port) < 1 ||
        Number(options.port) > 65535
      )
        throw new WorkspaceError(
          'INVALID_ARGUMENT',
          'Port must be an integer from 1 to 65535.',
        );
      console.log(
        `Action board: ${await serve(Number(options.port))}\nCreate Actions with Add Action; press Ctrl+C to stop.`,
      );
    });
  program
    .command('show')
    .description('Evaluate current Workspace content')
    .command('view')
    .description(
      'Show current Actions in persistent View order with one-based positions per column; get view returns configuration only. Reads save no changes.',
    )
    .argument('<view-id>', 'Stored instance UUID')
    .option(
      '--json',
      'Emit instance metadata and ordered columns with members as JSON',
    )
    .action((id: string, options: { json?: boolean }) => {
      json = options.json ?? false;
      const result = views.show(id);
      console.log(
        json
          ? JSON.stringify({ ok: true, ...result })
          : renderShownView(result),
      );
    });
  program
    .command('move')
    .description('Move operational objects')
    .command('action')
    .description(
      'Move or reorder an Action in a View column atomically; omitted position preserves same-column order or appends on entry',
    )
    .argument('<action-id>', 'Action UUID or owf:action:UUID')
    .requiredOption(
      '--view <view-id>',
      'Stored View instance UUID',
      once('--view'),
    )
    .requiredOption(
      '--column <column-id>',
      'Stable definition-local column ID',
      once('--column'),
    )
    .option(
      '--position <n>',
      'Final one-based destination position; positive safe decimal integer within the complete column list',
      once('--position'),
    )
    .option(
      '--reason <text>',
      'Nonblank manual-block reason only when entering Blocked; otherwise reuse an existing reason',
      once('--reason'),
    )
    .option(
      '--waiting-for <text>',
      'Optional literal nonblank reason only for a cross-column ordinary destination defaulting to waiting; omission preserves a current Waiting reason',
      once('--waiting-for'),
    )
    .option(
      '--json',
      'Emit evaluated source/position (nullable), destination/position, changed and resulting Action including blocking and waiting reason',
    )
    .addHelpText(
      'after',
      `
Only the selected instance receives the destination placement. Action state and
reasons are shared across all Views. Ordinary destinations set their default state.
Blocked preserves state and requires a manual reason; leaving requires all
prerequisites resolved and clears manual blocking. Leaving Waiting clears its reason.
Same-column requests preserve actual state and reject either reason option.
Position N is the final index after removing the moved card: 1..K in the same
column, 1..K+1 on entry to K cards. Omission is a same-column no-op or appends
on entry. Other instances keep independent order. Reads never write arrival history.
Membership-changing writes validate potentially affected instance definitions;
a required broken definition rejects the whole write, including Action creation.

Examples (replace IDs with real UUIDs; columns must exist in your definition):
  owf move action ACTION_ID --view VIEW_ID --column todo --position 1
  owf move action ACTION_ID --view VIEW_ID --column blocked --reason "Missing access"
  owf move action ACTION_ID --view VIEW_ID --column waiting-for --waiting-for "Odpoveď dodávateľa"
`,
    )
    .action((id: string, options: unknown) => {
      const parsed = moveActionOptions.parse(options);
      json = parsed.json ?? false;
      const result = views.move(id, parsed);
      const moved = result.result;
      console.log(
        json
          ? JSON.stringify({ ok: true, ...result })
          : `${moved.status} action\nID: ${moved.action.id}\nView: ${moved.view.id}\nSource: ${moved.source ?? '(outside View)'}\nSource position: ${moved.source_position ?? '(outside View)'}\nDestination: ${moved.destination}\nDestination position: ${moved.destination_position}\nChanged: ${String(moved.changed)}\nState: ${moved.action.state}\n${renderBlocking(moved.action)}${moved.action.waiting_for === undefined ? '' : `\nWaiting for: ${moved.action.waiting_for}`}`,
      );
    });
  const creation = program
    .command('create')
    .description('Create Markdown work contexts, an Action or a View instance');
  creation
    .command('view')
    .description(
      'Create an independent View instance and record initial ascending Action ID order from its current definition',
    )
    .requiredOption(
      '--title <title>',
      'Nonempty single-line instance title',
      once('--title'),
    )
    .requiredOption(
      '--definition <url>',
      'Workspace-rooted Markdown URL under /_views/',
      once('--definition'),
    )
    .option('--json', 'Emit saved instance metadata as JSON')
    .action((options: unknown) => {
      const parsed = createViewOptions.parse(options);
      json = parsed.json ?? false;
      const result = views.create(parsed);
      console.log(
        json ? JSON.stringify({ ok: true, ...result }) : renderView(result),
      );
    });
  for (const type of ['project', 'outcome'] as const) {
    const command = creation
      .command(type)
      .description(
        type === 'project'
          ? 'Create a top-level Project in /_projects/'
          : 'Create an Outcome under the explicit or nearest contextual owner',
      )
      .requiredOption('--title <title>', 'Nonempty single-line title')
      .option(
        '--slug <slug>',
        'Portable directory name; defaults to title-derived slug',
      )
      .option('--json', 'Emit one JSON result including warnings');
    if (type === 'outcome')
      command
        .option(
          '--owner <url>',
          'Workspace-rooted directory URL; overrides current context',
        )
        .option(
          '--expected-result <text>',
          'Single-line expected result; defaults to title',
        );
    command.action((options: unknown) => {
      const parsed = createOptions.parse(options);
      json = parsed.json ?? false;
      const { result, warnings } = create({ type, ...parsed });
      console.log(
        json
          ? JSON.stringify({ ok: true, result, warnings })
          : `created ${result.type}\nTitle: ${result.title}\nRoot: ${result.root}\nURL: ${result.url}\nPath: ${result.path}\nOwner: ${result.owner}`,
      );
      if (!json)
        for (const warning of warnings)
          console.error(`${warning.code}: ${warning.message}`);
    });
  }
  creation
    .command('action')
    .description(
      'Create an Action (default open); owner defaults to nearest Project/Outcome, then Workspace (/)',
    )
    .requiredOption('--title <title>', 'Nonempty single-line title')
    .option(
      '--owner <url>',
      'Workspace-rooted owner URL; overrides context; / selects the Workspace',
    )
    .option('--description <text>', 'Markdown description')
    .option(
      '--state <state>',
      'Initial state: open (default), in_progress, waiting, completed, cancelled; supply once',
      (value: string, previous: string | undefined) => {
        if (previous !== undefined)
          throw new WorkspaceError(
            'INVALID_ARGUMENT',
            'Supply --state only once.',
          );
        return value;
      },
    )
    .option(
      '--waiting-for <text>',
      'Optional nonblank literal reason; only with --state waiting; supply once',
      (value: string, previous: string | undefined) => {
        if (previous !== undefined)
          throw new WorkspaceError(
            'INVALID_ARGUMENT',
            'Supply --waiting-for only once.',
          );
        return value;
      },
    )
    .option('--json', 'Emit one JSON result')
    .action((options: unknown) => {
      const parsed = createActionOptions.parse(options);
      json = parsed.json ?? false;
      const result = createAction({
        title: parsed.title,
        state: parsed.state,
        waitingFor: parsed.waitingFor,
        ...(parsed.owner === undefined ? {} : { owner: parsed.owner }),
        ...(parsed.description === undefined
          ? {}
          : { description: parsed.description }),
      });
      console.log(
        json ? JSON.stringify({ ok: true, ...result }) : renderAction(result),
      );
    });
  const setting = program
    .command('set')
    .description('Change operational objects');
  setting
    .command('action')
    .description(
      'Edit Action content, owner, state, reasons or prerequisites atomically; identical requests succeed unchanged',
    )
    .addHelpText(
      'after',
      `
The identifier is the dependent source; dependency targets are its prerequisites.
Only completed targets satisfy an edge. Entering completed requires every remaining
target completed. Cancellation allows unresolved dependencies. Clear any manual
reason explicitly when entering either terminal state. Later target changes affect
derived blocking without rewriting the source state. Cycles can be represented.

Examples (replace placeholders with real Action UUIDs or owf:action:UUID URIs):
  owf set action {id} --manual-block "Missing access" --add-dependency {prerequisite-id}
  owf set action {id} --remove-dependency {old-id} --add-dependency {new-id}
  owf set action {id} --clear-manual-block --state completed

JSON preserves the Action envelope and adds optional manual_block, depends_on
(canonical URI array), and derived blocking: blocked, manual,
unresolved_dependencies, dependencies [{ uri, title, state, satisfied }].
`,
    )
    .argument('<identifier>', 'UUID or owf:action:<UUID>')
    .option(
      '--state <state>',
      'open, in_progress, waiting, completed, cancelled',
      once('--state'),
    )
    .option(
      '--waiting-for <text>',
      'Nonblank literal waiting reason; resulting state must be waiting',
      once('--waiting-for'),
    )
    .option(
      '--clear-waiting-for',
      'Remove the reason while staying waiting',
      onceFlag('--clear-waiting-for'),
    )
    .option(
      '--manual-block <text>',
      'Nonblank literal block reason; resulting state must be open, in_progress or waiting; supply once',
      once('--manual-block'),
    )
    .option(
      '--clear-manual-block',
      'Explicitly clear manual reason, including with a terminal transition',
      onceFlag('--clear-manual-block'),
    )
    .option(
      '--add-dependency <identifier>',
      'Source depends on this prerequisite Action UUID/URI in this Workspace; repeatable',
      (value: string, previous: string[] = []) => [...previous, value],
    )
    .option(
      '--remove-dependency <identifier>',
      'Remove a prerequisite Action UUID/URI; repeatable; completion requires remaining targets completed',
      (value: string, previous: string[] = []) => [...previous, value],
    )
    .option('--title <title>', 'Nonempty single-line title', once('--title'))
    .option(
      '--description <text>',
      'Literal Markdown, including empty text',
      once('--description'),
    )
    .option(
      '--clear-description',
      'Remove the optional description',
      onceFlag('--clear-description'),
    )
    .option(
      '--owner <url>',
      'Workspace-rooted owner URL; / selects Workspace',
      once('--owner'),
    )
    .option('--json', 'Emit the updated or unchanged Action')
    .action((identifier: string, options: unknown) => {
      const parsed = setActionOptions.parse(options);
      json = parsed.json ?? false;
      const result = setAction(identifier, parsed);
      console.log(
        json ? JSON.stringify({ ok: true, ...result }) : renderAction(result),
      );
    });
  const get = program
    .command('get')
    .description('Retrieve an operational object');
  get
    .command('view')
    .description(
      'Retrieve a View instance and validate its current shared definition; no Action evaluation',
    )
    .argument('<id>', 'Stored View instance ID')
    .option(
      '--json',
      'Emit separate instance metadata and resolved definition configuration',
    )
    .action((id: string, options: { json?: boolean }) => {
      json = options.json ?? false;
      const result = views.get(id);
      console.log(
        json ? JSON.stringify({ ok: true, ...result }) : renderView(result),
      );
    });
  program
    .command('archive')
    .description('Archive finished work without deleting it')
    .command('action')
    .description(
      'Archive a completed or cancelled Action; retrieve with get action or list actions --state archived',
    )
    .argument('<identifier>', 'UUID or owf:action:<UUID>')
    .option('--json', 'Emit archived Action including archived_from')
    .action((identifier: string, options: { json?: boolean }) => {
      json = options.json ?? false;
      const result = archiveAction(identifier);
      console.log(
        json ? JSON.stringify({ ok: true, ...result }) : renderAction(result),
      );
    });
  get
    .command('action')
    .description(
      'Retrieve an Action (including archived) by UUID or owf:action URI, with separate blocking and all prerequisite details',
    )
    .argument(
      '<identifier>',
      'UUID or owf:action:<UUID>; replace placeholders with a real ID',
    )
    .option(
      '--json',
      'Emit one JSON result including manual_block, depends_on and complete derived blocking',
    )
    .action((identifier: string, options: { json?: boolean }) => {
      json = options.json ?? false;
      const result = getAction(identifier);
      console.log(
        json ? JSON.stringify({ ok: true, ...result }) : renderAction(result),
      );
    });
  const list = program.command('list').description('List operational objects');
  list
    .command('views')
    .description(
      'List stored View instances by ascending ID without loading definitions',
    )
    .option('--json', 'Emit structured instance records')
    .action((options: { json?: boolean }) => {
      json = options.json ?? false;
      const result = views.list();
      console.log(
        json
          ? JSON.stringify({ ok: true, ...result })
          : result.result.views.length
            ? result.result.views.map(renderViewInstance).join('\n\n')
            : 'No View instances found.',
      );
    });
  list
    .command('actions')
    .description('List non-archived Actions regardless of working directory')
    .option(
      '--owner <url>',
      'Match the exact direct owner URL; / selects Workspace-owned Actions',
    )
    .option(
      '--recursive',
      'Include stored descendant owner URLs; requires --owner',
    )
    .option(
      '--json',
      'Emit complete Action projections including manual_block, depends_on and derived blocking; targets resolve outside filters',
    )
    .option(
      '--search <text>',
      'Literal case-insensitive substring in title or description; trim edges, keep diacritics; supply once; AND with owner/states',
      once('--search'),
    )
    .option(
      '--include-archived',
      'Include all six states; incompatible with --state',
      onceFlag('--include-archived'),
    )
    .option(
      '--state <state>',
      'open, in_progress, waiting, completed, cancelled, archived; repeat for any state, combined with owner',
      (value: string, previous: string[] = []) => [...previous, value],
    )
    .action((options: unknown) => {
      const parsed = listActionsOptions.parse(options);
      json = parsed.json ?? false;
      const result = listActions(parsed);
      console.log(
        json
          ? JSON.stringify({ ok: true, ...result })
          : result.result.actions.length === 0
            ? 'No Actions found.'
            : result.result.actions
                .map(
                  (action) =>
                    `Title: ${action.title}\nID: ${action.id}\n${renderState(action)}\n${renderBlocking(action)}\nOwner: ${action.owner.url}${action.waiting_for === undefined ? '' : `\nWaiting for: ${action.waiting_for}`}`,
                )
                .join('\n\n'),
      );
    });
  const capture = program
    .command('capture')
    .description('Capture unresolved input');
  capture
    .command('inbox')
    .description(
      'Capture literal plain text, without an owner or separate URL field',
    )
    .requiredOption(
      '--text <text>',
      'Nonblank literal text, including newlines and URLs; no Markdown interpretation',
      once('--text'),
    )
    .option(
      '--json',
      'Emit the captured item with ID and original capture time',
    )
    .action((options: unknown) => {
      const parsed = inboxTextOptions.parse(options);
      json = parsed.json ?? false;
      const result = inbox.capture(parsed.text);
      console.log(
        json ? JSON.stringify({ ok: true, ...result }) : renderInbox(result),
      );
    });
  setting
    .command('inbox')
    .description(
      'Replace literal text, preserving ID and original capture time; identical text is a no-op',
    )
    .argument('<id>', 'Current Inbox Item UUID')
    .requiredOption(
      '--text <text>',
      'Complete nonblank replacement text',
      once('--text'),
    )
    .option('--json', 'Emit the updated or unchanged item')
    .action((id: string, options: unknown) => {
      const parsed = inboxTextOptions.parse(options);
      json = parsed.json ?? false;
      const result = inbox.set(id, parsed.text);
      console.log(
        json ? JSON.stringify({ ok: true, ...result }) : renderInbox(result),
      );
    });
  get
    .command('inbox')
    .description('Read a current Inbox Item with its full literal text')
    .argument('<id>', 'Current Inbox Item UUID')
    .option('--json', 'Emit ID, original capture time and full literal text')
    .action((id: string, options: { json?: boolean }) => {
      json = options.json ?? false;
      const result = inbox.get(id);
      console.log(
        json ? JSON.stringify({ ok: true, ...result }) : renderInbox(result),
      );
    });
  list
    .command('inbox')
    .description(
      'List the current Workspace Inbox oldest first, then by ID; no implicit owner scope',
    )
    .option('--json', 'Emit every current item with full literal text')
    .action((options: { json?: boolean }) => {
      json = options.json ?? false;
      const result = inbox.list();
      console.log(
        json
          ? JSON.stringify({ ok: true, ...result })
          : result.result.items.length
            ? result.result.items
                .map(
                  (item) =>
                    `ID: ${item.id}\nCaptured: ${item.captured_at}\nText:\n${item.text}`,
                )
                .join('\n\n')
            : 'Inbox is empty.',
      );
    });
  for (const verb of ['resolve', 'discard'] as const) {
    program
      .command(verb)
      .description(
        verb === 'resolve'
          ? 'Finish processing unresolved input'
          : 'Consciously discard unresolved input',
      )
      .command('inbox')
      .description(
        verb === 'resolve'
          ? 'Consume an item after ALL intended operations succeeded; caller asserts completion'
          : 'Consume an item after deciding nothing needs to be retained',
      )
      .argument('<id>', 'Current Inbox Item UUID')
      .option('--json', 'Emit the consumption outcome and item ID')
      .addHelpText(
        'after',
        '\nExplicit and noninteractive; no undo. Preserve valuable content in resulting objects first.\nPerform intended operations separately and resolve only after ALL succeed. Earlier results\nsurvive later failures; the Inbox Item stays until explicitly resolved or discarded.\nNo automatic conversion, target catalogue or verification of prior operations.\n',
      )
      .action((id: string, options: { json?: boolean }) => {
        json = options.json ?? false;
        const result = inbox[verb](id);
        console.log(
          json
            ? JSON.stringify({ ok: true, ...result })
            : `${result.result.status} inbox item\nID: ${result.result.id}`,
        );
      });
  }
  // Recognize output options, but do not mistake option values for flags.
  const operationalArgs = argv.slice(2);
  for (let index = 0; index < operationalArgs.length; index++) {
    const arg = operationalArgs[index];
    if (arg === '--') break;
    if (
      [
        '--text',
        '--title',
        '--definition',
        '--view',
        '--column',
        '--reason',
        '--slug',
        '--owner',
        '--expected-result',
        '--description',
        '--state',
        '--waiting-for',
        '--search',
        '--manual-block',
        '--add-dependency',
        '--remove-dependency',
      ].includes(arg ?? '')
    ) {
      index++;
      continue;
    }
    if (arg === '--json') json = true;
  }
  try {
    await program.parseAsync(argv);
  } catch (error) {
    if (error instanceof CommanderError && error.exitCode === 0) return;
    const code =
      error instanceof WorkspaceError
        ? error.code
        : error instanceof CommanderError
          ? 'INVALID_ARGUMENT'
          : operationalArgs[0] === 'archive'
            ? 'ACTION_UPDATE_FAILED'
            : operationalArgs[0] === 'delete' && operationalArgs[1] === 'action'
              ? 'ACTION_DELETE_FAILED'
              : operationalArgs[0] === 'delete' && operationalArgs[1] === 'view'
                ? 'VIEW_DELETE_FAILED'
                : operationalArgs[0] === 'set' &&
                    operationalArgs[1] === 'action'
                  ? 'ACTION_UPDATE_FAILED'
                  : operationalArgs[0] === 'create' &&
                      operationalArgs[1] === 'action'
                    ? 'ACTION_CREATE_FAILED'
                    : (operationalArgs[0] === 'get' &&
                          operationalArgs[1] === 'action') ||
                        (operationalArgs[0] === 'list' &&
                          operationalArgs[1] === 'actions')
                      ? 'ACTION_READ_FAILED'
                      : operationalArgs[0] === 'create'
                        ? 'CREATION_FAILED'
                        : operationalArgs[0] === 'serve'
                          ? 'SERVER_START_FAILED'
                          : 'INITIALIZATION_FAILED';
    const message = error instanceof Error ? error.message : String(error);
    if (json)
      console.log(JSON.stringify({ ok: false, error: { code, message } }));
    else console.error(`${code}: ${message}`);
    process.exitCode = [
      'INVALID_ARGUMENT',
      'INVALID_TITLE',
      'INVALID_SLUG',
      'INVALID_EXPECTED_RESULT',
    ].includes(code)
      ? 2
      : 1;
  }
}

function renderShownView({ result }: ShowViewResult): string {
  return `evaluated view\n${renderViewInstance(result.view)}\nRoot: ${result.root}\nColumns:\n${
    result.columns.length === 0
      ? '  (none)'
      : result.columns
          .map(
            (column) =>
              `  ${column.title} (${column.id})\n${
                column.members.length === 0
                  ? '    (empty)'
                  : column.members
                      .map(
                        (member) =>
                          `    ${member.position}. ${member.id} | ${member.title} | ${member.state} | blocked: ${String(member.blocked)}`,
                      )
                      .join('\n')
              }`,
          )
          .join('\n')
  }`;
}

function renderViewInstance(view: ViewInstance): string {
  return `Title: ${view.title}\nID: ${view.id}\nDefinition: ${view.definition.url}${view.definition.id === undefined ? '' : ` (ID: ${view.definition.id})`}\nCreated: ${view.created_at}`;
}
function renderView(result: ViewResult): string {
  const { view, definition } = result.result;
  return (
    `${result.result.status} view\n${renderViewInstance(view)}\nRoot: ${result.result.root}` +
    (definition === undefined
      ? ''
      : `\nDefinition title: ${definition.title}\nRenderer: ${definition.renderer}${definition.purpose === undefined ? '' : `\nPurpose: ${definition.purpose}`}\nColumns:\n${definition.columns.map((column) => (column.type === 'blocked' ? `  ${column.id} | ${column.title} | blocked` : `  ${column.id} | ${column.title} | ${column.status.join(', ')} | default: ${column.default_status} | include_blocked: ${String(column.include_blocked)}`)).join('\n')}\nDefaults: ${JSON.stringify(definition.defaults)}\nConfiguration validated; Actions have not been evaluated.`)
  );
}

function renderState(
  action: ListActionsResult['result']['actions'][number],
): string {
  return `State: ${action.state}${action.archived_from ? `\nArchived from: ${action.archived_from}` : ''}`;
}

type ArchivedResult = ReturnType<
  typeof import('../../application/actions/index.js').archiveAction
>;
function renderAction(result: ActionResult | ArchivedResult): string {
  const { action } = result.result;
  return `${result.result.status} action\nTitle: ${action.title}\nID: ${action.id}\nURI: ${result.result.uri}\n${renderState(action)}\n${renderBlocking(action)}\nOwner: ${action.owner.url}${action.waiting_for === undefined ? '' : `\nWaiting for: ${action.waiting_for}`}\n${action.blocking.dependencies.length === 0 ? 'Dependencies: none' : `Dependencies:\n${action.blocking.dependencies.map((target) => `  ${target.uri} | ${target.title} | ${target.state}${target.archived_from ? ' (from ' + target.archived_from + ')' : ''} | ${target.satisfied ? 'satisfied' : 'unresolved'}`).join('\n')}`}\nDescription: ${action.description ?? '(none)'}\nCreated: ${action.created_at}\nUpdated: ${action.updated_at}\nRoot: ${result.result.root}`;
}

function renderBlocking(
  action: Pick<ActionProjection, 'blocking' | 'manual_block'>,
): string {
  const { blocking } = action;
  const reasons = [
    ...(blocking.manual ? ['manual'] : []),
    ...(blocking.unresolved_dependencies.length
      ? [
          `dependencies: ${blocking.unresolved_dependencies.length} unresolved of ${blocking.dependencies.length}`,
        ]
      : []),
  ];
  return `Blocked: ${blocking.blocked ? `yes (${reasons.join('; ')})` : 'no'}${action.manual_block === undefined ? '' : `\nManual block: ${action.manual_block}`}`;
}

function renderInbox({ result }: InboxResult): string {
  return `${result.status} inbox item\nID: ${result.item.id}\nCaptured: ${result.item.captured_at}\nText:\n${result.item.text}\nRoot: ${result.root}`;
}
