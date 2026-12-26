# 0040 — Archive Actions through the CLI

> Status: completed
> Description: Remove finished Actions from everyday lists and boards while keeping them retrievable and preserving dependency meaning.
> Depends on: [0017](0017-action-blocking-cli.md), [0024](0024-view-order-cli.md) and [0027](0027-delete-action-view-cli.md).

## Goal and scope

A person or agent can tidy a Workspace one Action at a time without deleting
work or changing whether a prerequisite is satisfied. Completed and cancelled
Actions remain on boards until explicitly archived.

The user chose CLI-only housekeeping on 2026-12-26. This is an explicit exception
to the [original MVP](../../../../docs/design/mvp-scope.md) interface parity
goal and board archival scenario. No web archive command, HTTP archive endpoint,
archive browser or follow-up web increment is planned. Existing web reads and
writes must still handle a Workspace changed through the CLI.

Excluded: restore, bulk or automatic archival, archiving Projects or Outcomes,
new dependency types, a history browser and migration tooling.

Follow [Core §§7–9](../../../../spec/core-v0.md),
the [Operational Store](../../../../docs/design/operational-store-notes.md)
and [View eligibility](../../../../docs/design/views-profile-notes.md#4-eligibility-and-unique-placement).

## Proposed solution

### CLI contract

```sh
owf archive action ACTION_ID
owf archive action owf:action:ACTION_ID --json
owf get action ACTION_ID --json
owf list actions --state archived
owf list actions --include-archived --search "supplier" --json
```

Use existing Workspace discovery, UUID and Action URI selectors without a
server or confirmation prompt. Return the updated Action using the usual
mutation envelope with result status `archived`. Human and JSON archive,
get and list output identify the Action, current state and, for archived
Actions only, the previous disposition (`archived_from` in JSON).

Default listing and search exclude archived Actions. With no state filter,
`--include-archived` includes all six states. Explicit repeated `--state`
values select their union, including `archived` when named. Reject combining
`--include-archived` with `--state` to avoid ambiguous selection. Owner,
recursive scope and text filters intersect the selected states as today.
Filtering by `completed` alone never matches an archived Action.

Use exit 0 for success, 2 for invalid arguments or selectors, 1 for an absent
Action (`ACTION_NOT_FOUND`), invalid transition or store failure. Preserve
structured errors under `--json`. Explain the current state and allowed source
states on transition failure, including repeated archive attempts.

### State and dependency rules

Keep the transition in the Action domain and coordinate it through an
application use case and existing ports per the [architecture](../architecture.md).
Only `completed` and `cancelled` may transition to `archived`. Copy the exact
source state to `archived_from`, advance `updated_at` and preserve ID, URI,
creation time, title, description, owner and all incoming and outgoing edges.
Require a valid disposition exactly when archived. Reject corrupt records
before filtering, even when the record would be hidden.

Resolve prerequisites against the full graph. An archived completed target
still satisfies its dependents. An archived cancelled target still leaves
that dependency unresolved. Show the target's archived state, disposition
and satisfaction in dependency details. An incoming edge never prevents
archival. Existing guarded permanent deletion remains a separate operation.

Keep the five execution states for creation, editing and View destinations.
Reject direct assignment of `archived`, edits and moves of archived Actions,
including stale web requests. Preserve existing deletion safeguards for
archived targets and references from archived dependents.

### Views, persistence and compatibility

Exclude archived Actions before routing, including blocked routing. Remove
their stored placement and order entries in every instance, retaining the
relative order of survivors. Reuse existing View reconciliation and validation
rules. Refreshing Default Kanban or a View removes the card. Existing
dependency details must still load and allow removal of an obsolete link.

Read and validate the current state inside the write transaction. Commit the
Action, View cleanup, one `action.archived` event recording the prior disposition
and any required View events together. Preserve historical events. Roll back
all changes on validation, storage or event failure.

Schema 10 constrains both Action states and event kinds. Following
[0035](0035-inbox-cli.md), initialize new stores at schema 11 and update all
version checks consistently. Enforce the state/disposition invariant in SQLite
and validate it on read. Existing schema-10 Workspaces will require a separate
upgrade path. Reject unsupported versions clearly without modifying or replacing
the database, including on repeat initialization. Document this compatibility
break and paused-write backup guidance before use with existing data.

### Documentation impact

Update CLI help, tool README, code map, architecture and generated Workspace
guides for Actions, Views, deletion and Workspace compatibility. Explain when
to archive versus delete and how to find archived work. The existing Actions
link suffices in generated AGENTS.md. Keep its 4096-byte limit. Align the MVP
parity wording and scenario with the CLI-only decision during implementation.

## Acceptance criteria

- [AC1 — Preserve prerequisite outcomes](../../tests/acceptance/features/action-blocking.feature#L44)
- [AC2 — Retrieve archived work explicitly](../../tests/acceptance/features/action-list.feature#L22)
- [AC3 — Preserve board organization](../../tests/acceptance/features/action-archive.feature#L2)
- [AC4 — Reject invalid archival](../../tests/acceptance/features/action-archive.feature#L8)
- [AC5 — Roll back event failure](../../tests/acceptance/features/action-archive.feature#L21)
- **AC6 — Interfaces.** Both selector forms, output formats, filter combinations,
  exit codes and guidance follow the CLI contract. No other write path can
  archive or reopen an Action. Web refresh and dependency details remain usable.
- **AC7 — Storage.** New stores persist the archive across processes. Unsupported
  stores and malformed dispositions fail without mutation.

## Verification plan

- AC1–AC5: run English Cucumber scenarios through application operations with
  isolated Workspaces. Check both edge directions and unchanged blocking.
- AC3–AC5, AC7: inspect SQLite placement, ranks and events across instances.
  Inject event failure, test invalid dispositions inside and outside filters,
  and verify schema-10 rejection including repeat initialization.
- AC2, AC4, AC6: exercise the built CLI across processes, including URI lookup,
  owner recursion, mixed states, conflicting flags, missing IDs and repeat archive.
  Check help and generated guidance. Cover stale edits, moves and guarded deletion.
- AC1, AC3, AC6: refresh both board types after CLI archival and inspect a
  dependent card in the browser. Confirm no archive UI or extra column appears.
- Run focused checks from [verification](../verification.md) and full
  `npm run verify` before implementation handoff. For this document and index
  check formatting, relative links, scope consistency and the diff.

Manual trial in a disposable new Workspace: run
`owf create action --title "Compare suppliers" --state completed`, copy its ID
and archive it once using the first example. Compare default and archived
lists, retrieve it by URI, refresh the board and retry archival to see rejection.\n

## Delivery and independent review

Reviewed the nine implementation commits ending at 4520eee against AC1–7.
The domain owns disposition and satisfaction; the application coordinates
through ports. SQLite validates the full graph before filtering and reads under
the writer lock before committing Action, placement, order and history together.
No HTTP archive operation or browser control was added.

- AC1–2: both prerequisite outcomes and link directions survive; default,
  inclusive and archived searches and original-ID lookup agree.
- AC3–5: two Views retain opposite survivor orders. Invalid transitions and
  injected Action, View event and rank failures leave snapshots unchanged.
- AC6: built CLI tests cover selectors, formats, filters and exit codes.
  Browser tests cover both refresh paths, stale writes and dependency removal.
- AC7: schema 11 persists across processes. Constraints and read validation
  reject bad dispositions; schema 10 rejection includes repeat initialization.

Windows, Node 24.21.0: ran full `npm run verify` as required for final
integration evidence (exit 0; 325 integration tests, 53 scenarios, 96 CLI
and 36 browser tests). In the disposable trial above, after retrying initial
navigation once the server was ready, UUID archival emptied the default list.
Archived listing and URI lookup showed the same ID and completed disposition.
Chromium Refresh removed the visible card; repeat archival explained the
allowed states and exited 1.

No unresolved findings or contract deviations requiring approval. The agreed
CLI-only parity exception and schema break stand; no migration or release
was tested or delivered.
