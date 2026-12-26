# Implementation Increments

Each increment has its own design document, agreed before development and
retained after implementation. This applies to the MVP and later features.
Specification and design-only changes are tracked through their PR, design
decisions, and journal; they do not allocate a tool implementation increment.

Use stable sequential names such as `0001-short-title.md`. Numbers identify
increments, not releases; one release may contain several increments.
Do not reuse numbers or rename completed documents merely to reorder the list.

Start from the [template](template.md). Keep the document proportionate to the
change. The [development guidelines](../development-guidelines.md#increment-documents)
define the workflow and how to keep the record useful after implementation.

## Index

Add each subsequent increment with a document
link and a one-line description; keep its status in sync.

| Increment                                                                                | Description                                                                                                        | Status    |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------- |
| [0001 — Workspace initialization](0001-workspace-init.md)                                | Establish CLI tooling and initialize/discover a named local Workspace.                                             | completed |
| [0002 — Project and Outcome creation](0002-project-outcome-creation.md)                  | Create Markdown work contexts and generate Workspace CLI guidance.                                                 | completed |
| [0003 — Action creation and retrieval](0003-action-create-get.md)                        | Create Actions in the Operational Store and retrieve them by ID.                                                   | completed |
| [0004 — Action listing](0004-action-list.md)                                             | List Actions by direct owner or recursively by owner subtree.                                                      | completed |
| [0005 — Action state changes](0005-action-state.md)                                      | Change Action state and filter Actions by state.                                                                   | completed |
| [0006 — Read-only Action board](0006-read-only-action-board.md)                          | Display Actions by state in a local browser board.                                                                 | completed |
| [0007 — Action creation in a selected state](0007-action-initial-state.md)               | Create Actions directly in a chosen execution state through the CLI.                                               | completed |
| [0008 — Create Actions on the board](0008-board-action-create.md)                        | Create Actions directly in a chosen board column.                                                                  | completed |
| [0009 — Compact Action cards](0009-compact-action-cards.md)                              | Show denser cards with inline metadata and no visible ID.                                                          | completed |
| [0010 — Change Action state on the board](0010-board-action-state.md)                    | Drag Actions between state columns with conflict checks.                                                           | completed |
| [0011 — Edit Actions through the CLI](0011-action-edit-cli.md)                           | Edit Action content and ownership with one CLI operation.                                                          | completed |
| [0012 — Edit an Action on the board](0012-board-action-edit.md)                          | Open an expanded card to edit and save an Action.                                                                  | completed |
| [0013 — Search for Action owners on the board](0013-board-owner-picker.md)               | Search and select owners in board Action forms.                                                                    | completed |
| [0014 — Search Action text through the CLI](0014-action-search-cli.md)                   | Search titles or descriptions combined with owner and state filters.                                               | completed |
| [0015 — Development dependency audit repair](0015-dependency-audit.md)                   | Remove reported vulnerabilities in the development dependency graph.                                               | completed |
| [0016 — Search and filter Actions on the board](0016-board-search.md)                    | Narrow the board by text and direct or recursive owner scope.                                                      | completed |
| [0017 — CLI Action blocking and dependencies](0017-action-blocking-cli.md)               | Manage manual blocks and Action prerequisites; explain derived blocking.                                           | completed |
| [0018 — Board blocking and dependencies](0018-board-blocking.md)                         | Inspect and edit manual blocks and Action prerequisites on the board.                                              | completed |
| [0019 — Compact blocking detail](0019-compact-blocking-detail.md)                        | Compact prerequisite rows and on-demand selection in Action detail.                                                | completed |
| [0020 — View instance CLI foundation](0020-view-instance-cli-foundation.md)              | Create, list and get instances using validated shared Markdown definitions.                                        | completed |
| [0021 — Read-only View evaluation through CLI](0021-view-evaluation-cli.md)              | Show current Actions in View columns without changing persistent data.                                             | completed |
| [0022 — Display Views in the web interface](0022-web-view-display.md)                    | Select existing Views, inspect/edit Action details and return to Default Kanban.                                   | completed |
| [0023 — Move Actions between View columns through CLI](0023-view-move-cli.md)            | Atomically move Actions and persist independent instance-local placement.                                          | completed |
| [0024 — Persist and change View column order through CLI](0024-view-order-cli.md)        | Reorder Actions and persist insertion positions independently per View instance.                                   | completed |
| [0025 — Move and reorder Actions in web Views](0025-web-view-moves.md)                   | Compact View cards with pointer, touch and keyboard drag and drop, native text selection and shared CLI semantics. | completed |
| [0026 — Web layout cleanup](0026-web-layout-cleanup.md)                                  | Keep Action edit controls visible, use available View width and keep Default Kanban columns side by side.          | completed |
| [0027 — Delete Actions and View instances through CLI](0027-delete-action-view-cli.md)   | Permanently delete Actions with incoming-dependency protection and delete View instances with atomic cleanup.      | completed |
| [0028 — Create and delete Actions in web Views](0028-web-action-create-delete.md)        | Create Actions in chosen View columns and delete Actions from Views or Default Kanban with confirmation.           | completed |
| [0029 — Progressive Workspace agent guidance](0029-workspace-agent-guidance.md)          | Generate a compact agent entry point, linked offline Knowledge guides and enforce guidance maintenance checks.     | completed |
| [0030 — Quiet web operation feedback](0030-quiet-web-feedback.md)                        | Remove visible success confirmations and show temporary errors without shifting board layout.                      | completed |
| [0031 — Code map and agent navigation](0031-code-map.md)                                 | Map current implementation entry points and guide task-specific reading and verification.                          | completed |
| [0032 — Native session analysis and focused verification](0032-verification-workflow.md) | Diagnose overhead from native Codex sessions, time verification and retain focused checks and a compact code map.  | completed |
| [0033 — Root agent orientation](0033-root-agent-guidance.md)                             | Add a compact repository-root agent entry point with routes to specification, design and tool guidance.            | completed |
| [0034 — Repair Dependabot dependency findings](0034-dependabot-repair.md)                | Repair reported dependency vulnerabilities and verify the resolved graph and existing workflows.                   | completed |
| [0035 — Plain-text Inbox through the CLI](0035-inbox-cli.md)                             | Capture, read, edit, resolve and discard plain-text Inbox Items through the CLI.                                   | completed |
| [0036 — Inbox in the web interface](0036-web-inbox.md)                                   | Capture and process Inbox Items in a separate optional panel with oldest items first and permanent capture.        | completed |
| [0037 — Inbox layout and reclaimed board space](0037-inbox-layout.md)                    | Put Inbox on the left and reclaim board space when its list is hidden while retaining capture.                     | completed |
| [0038 — Compact Inbox capture and shared button styling](0038-inbox-capture-polish.md)   | Unify button styling and place compact Inbox capture below the Workspace header.                                   | completed |
| [0039 — Bound CLI test journeys](0039-cli-timeout-repair.md)                             | Separate independent CLI cases and bound child execution while preserving process coverage.                        | completed |
| [0040 — Archive Actions through the CLI](0040-action-archive-cli.md)                     | Archive finished Actions via CLI, preserving identity and dependency meaning.                                      | completed |

0022 depends on completed [0021](0021-view-evaluation-cli.md), merged through [PR #27](https://github.com/tomas-machacek/open-work-format/pull/27).

Statuses: `draft`, `agreed`, `reviewed`, `in_progress`, `completed`, `cancelled`.
`reviewed` means the design has been reviewed and approved for implementation;
it does not mean implementation or code review is complete.
Completed means implemented, reviewed and verified against the agreed criteria;
it does not imply a release has been published.
