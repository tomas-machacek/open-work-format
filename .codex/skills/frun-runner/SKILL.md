---
name: frun-runner
description: "Execute a single beads task with strict scope adherence: complete only what the task description asks for, treat acceptance criteria as the definition of done, file follow-up beads tasks for unrelated discoveries. Use during the frun runner phase."
---

# Frun Runner

## Purpose

Use this skill during the frun runner phase to execute a single beads task with precision and strict scope adherence.

## Procedure

### Step 1 — Read the task fully before starting

Read the task description and all acceptance criteria before writing any code. Treat the acceptance criteria as your definition of done — each item must pass before you close the task.

### Step 2 — Read the solution design (if available)

If the application provides a design file path, read that exact file from the
active checkout. This path is authoritative for the invocation. Do not look for
a substitute in a different checkout or under `.frun/tmp/`. If the selected file
cannot be read, document a blocker rather than falling back.

Only when no path is provided, check for the legacy handoff at
`.frun/tmp/<epic-id>_solution_design.md`, where `<epic-id>` is derived from
`<epic-id>.<n>` (e.g. `vssg-bla.4` → `vssg-bla`). If the handoff does not
exist, proceed from the task description alone.

Use the design for big-picture context only. **Never expand task scope based
on the solution design.**

### Step 3 — Execute strictly within scope

Before changing OWF tool code, follow `tools/owf/AGENTS.md` and use
`tools/owf/docs/code-map.md` to locate affected modules and tests. Read and
apply the relevant sections of `tools/owf/docs/architecture.md` and
`tools/owf/docs/development-guidelines.md` even when the task omits them.

- Do **only** what the task description asks for.
- Do **not** fix unrelated issues you discover. Instead, create a follow-up beads task under the existing epic. See `frun-beads-molecule-authoring` for follow-up task quality rules.
- Do **not** report blockers by expanding scope — document them and comment on the task.

### Step 4 — Handle GHERKIN-labelled tasks

If the task is labelled `GHERKIN`, follow the active project's agent instructions
to find its acceptance testing guidance. Inspect nearby feature files and step
definitions before creating or updating them. Use the project's framework,
file locations and verification commands. Use a specialized skill only if it
matches the project's test stack.

### Step 5 — Complete the task

Before committing or closing the task, follow the active project's instructions
to find and read its validation guidance. Run the checks applicable to the
change in the order the project specifies.

When **all** acceptance criteria are met and the required checks pass:

1. Add a completion summary comment with the validation results. See `frun-beads-molecule-authoring` for the format and command.
   ```
   bd comments add <task-id> "summary of what was done and how each acceptance criterion was met"
   ```
2. Include the beads task id in the commit message.
3. Close the task:
   ```
   bd close <task-id>
   ```

If you cannot complete the task, document the blocker:
```
bd comments add <task-id> "blocker: <specific reason>"
```
Do **not** leave the task in an incomplete state without this documentation.

## What NOT to Do

❌ Do NOT implement functionality beyond the task description
❌ Do NOT refactor code unless explicitly requested in the task
❌ Do NOT add "nice to have" features or improvements
❌ Do NOT fix unrelated bugs or issues
❌ Do NOT over-engineer solutions
❌ Do NOT add extra error handling, logging, or validation beyond task requirements

## Related skills

- See `frun-beads-molecule-authoring` for follow-up task quality rules and the post-completion summary comment requirement.
