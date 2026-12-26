---
name: frun-review-findings-to-beads
description: Create beads tasks for review/verification findings under the molecule being reviewed. Never fix the problem directly. Use during code review and visual check phases.
---

# Review Findings to Beads

> **Migration note:** This content also currently appears in the following prompt files and will be removed from them during step 4 of the migration:
> - `config/defaults/visual_checker_prompt.md` lines 35–51 (Creating beads tasks) and lines 110–115 (Critical Requirements)
>
> This SKILL.md is the authoritative source from this epic onward.

## Critical Rule: DO NOT FIX

**DO NOT FIX the problem directly. ALWAYS create a beads task for each finding.**

This applies unconditionally during code review and visual check phases. Fixing problems in-place bypasses the molecule workflow, skips review, and violates scope boundaries.

## Parent Assignment

**The molecule being reviewed or verified is ALWAYS the parent for all tasks.**

The user prompt always includes the molecule-id of the molecule being reviewed (e.g. `agents-wgg`). Use that exact molecule-id as `--parent` for every task you create. Do NOT create a new epic.

Example — if reviewing molecule `agents-wgg`:

```
bd create "Business logic tightly coupled with presentation layer" \
  -t task --parent agents-wgg -d "..." --acceptance "[] ..."
```

## Fallback: No Molecule-ID Provided

Only create a new epic if the user prompt contains NO molecule-id at all. This should be rare.

Example — if no molecule-id is given:

```
bd create "Menu visibility problems" -t epic -d "description"
bd create "Business logic tightly coupled with presentation layer" \
  -t task --parent <new-epic-id> -d "..." --acceptance "[] ..."
```

## Required Content for Each Finding Task

Every finding task must include:

1. **Criticality** — classify the severity (critical / high / medium / low). Drives whether `TO_REWORK` status is returned.
2. **Root cause** — explain *why* the problem exists, not just what it looks like. Agents fixing the task need this to apply the right solution.
3. **Concrete files and components** — reference exact file paths, line numbers, function names, or component names. Do not use vague references like "somewhere in the auth module."
4. **Objectively verifiable acceptance criteria** — write criteria that can be verified by an agent with no human present. Each criterion must be a clear pass/fail check.

Example finding task:

```
bd create "Menu item 'Start Game' not visible on main screen" \
  -t task --parent agents-wgg \
  -d "Criticality: high
Root cause: CSS z-index on .nav-overlay (src/components/MainMenu.tsx line 42) is set to 9999, covering the start button.
File: src/components/MainMenu.tsx, line 42." \
  --acceptance "[] 'Start Game' button is visible in the main menu without any overlay covering it
[] Clicking 'Start Game' navigates to the game screen"
```
