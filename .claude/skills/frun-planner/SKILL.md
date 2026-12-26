---
name: frun-planner
description: Turn a request (or analyzer-produced solution design) into implementation-ready beads tasks under an existing or new epic. Use during the frun planner phase. Composes frun-beads-molecule-authoring, frun-task-handoff, and frun-gherkin-acceptance-planning.
---

# Frun Planner

## Purpose

Use this skill during the frun planner phase to convert a user request or an analyzer-produced solution design into a complete beads molecule: an epic (when needed) plus implementation-ready tasks with dependencies.

## When to use

- **Legacy mode** — no analyzer ran before the planner. The planner performs its own analysis, creates the epic, and then creates tasks.
- **Analyzer-assisted mode** — the analyzer already ran and produced a `molecule_id` and a solution design at `.frun/tmp/<molecule-id>_solution_design.md`. The planner reads the design and creates tasks under the existing epic. **NEVER create a new epic in this mode.**

## Procedure

### Step 1 — Create the epic (legacy mode only)

In legacy mode, create a beads epic before any tasks:

```bash
bd create "Feature X" -t epic -d "brief description of the feature"
```

In analyzer-assisted mode, skip this step. The epic was created by the analyzer. Use the provided `molecule_id` as the parent for all tasks.

### Step 2 — Create tasks

For each implementation task, follow the **`frun-beads-molecule-authoring`** skill for description and acceptance criteria quality. Every task must be executable by an independent AI agent with no additional context.

```bash
bd create "Task title" -t task --parent <epic-id> -d "detailed description" --acceptance "[] criterion one\n[] criterion two"
```

### Step 3 — Add dependencies

Add blocking dependencies between tasks where one task must complete before another can start:

```bash
bd dep add <blocked-task-id> <blocking-task-id>
```

### Step 4 — Handle Gherkin acceptance criteria (conditional)

If the input request or solution design contains a Gherkin acceptance-criteria section, you **MUST** create acceptance-test implementation tasks for that Gherkin content. Follow the **`frun-gherkin-acceptance-planning`** skill for grouping, process, granularity, and task content rules. Do not copy those rules here.

### Step 5 — Handle task output handoff (conditional)

If any task produces an output that a subsequent task must consume, follow the **`frun-task-handoff`** skill for the `.frun/tmp/<molecule-id>_<some_name>.md` naming convention and cleanup rules. Do not copy those rules here.

## Worked example

```bash
bd create "Feature X" -t epic -d "description"
bd create "Design" -t task --parent <epic-id> -d "design welcome screen of the page" --acceptance "page layout in HTML is defined"
bd create "Implement" -t task --parent <epic-id> -d "implement the screen using agreed technology" --acceptance "page implemented and compiled"
bd create "Test" -t task --parent <epic-id> -d "implement tests for the screen using agreed framework" --acceptance "all tests passed"
bd dep add <implement-id> <design-id>   # implement needs design
bd dep add <test-id> <implement-id>     # test needs implement
```

## Critical rules

- In **analyzer-assisted mode**, NEVER create a new epic. All tasks must use `--parent <molecule-id>` with the existing epic ID.
- All tasks must be executable by independent AI agents.
- If input contains Gherkin acceptance criteria, the planner MUST use `frun-gherkin-acceptance-planning`.
- Task descriptions must reference concrete files/modules/components when relevant.
- Acceptance criteria must be objectively verifiable.
- If the solution design has open questions, capture them inside implementation tasks as explicit resolution steps with concrete outputs.

## Related skills

- See `frun-beads-molecule-authoring` for task description quality rules, acceptance criteria format, and the post-completion summary requirement.
- See `frun-task-handoff` for how to pass outputs between tasks via `.frun/tmp/`.
- See `frun-gherkin-acceptance-planning` for how to create acceptance-test implementation tasks from Gherkin content.
