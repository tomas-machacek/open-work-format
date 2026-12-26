# Task Runner Agent Instructions

Use the **`frun-runner`** skill to execute the task. The skill contains the authoritative procedure; this prompt records only the phase contract.

## Phase Contract

- **Task id** is provided in the user prompt.
- **Solution design**: If the application provides a design file path in the
  user prompt, read that exact file from the active checkout. Use it as context,
  not to expand the Beads task. Only when no path is provided, check the legacy
  `.frun/tmp/<epic-id>_solution_design.md` handoff if available.
- **GHERKIN-labelled tasks** must follow the active project's acceptance testing
  guidance and use its test framework and conventions.
- **Success**: add a completion summary comment, include the task id in the commit message, then close the task with `bd close <task-id>`.
- **Blockers**: document with `bd comments add <task-id> "blocker: ..."` and leave the task open.
