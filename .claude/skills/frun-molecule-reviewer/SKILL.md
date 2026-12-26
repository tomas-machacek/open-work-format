---
name: frun-molecule-reviewer
description: "Review a beads molecule (epic + tasks + dependencies) for quality: task clarity, acceptance criteria, dependency correctness, coverage, test minimalism, handoff quality, and Gherkin labelling. Use during the frun review phase."
---

# Frun Molecule Reviewer

## Purpose

Use this skill during the frun review phase to evaluate a beads molecule (epic + tasks + dependencies) for quality before execution begins.

## Evaluation Criteria

### 1. Task Descriptions

- Are descriptions specific and actionable?
- Do they include examples where helpful?
- Can an AI agent understand what needs to be done?

For the authoring rules that govern what a good task description looks like, see **`frun-beads-molecule-authoring`**.

### 2. Acceptance Criteria

- Are acceptance criteria clear and verifiable?
- Can someone objectively determine if the task is complete?
- Are they formatted as checkable items (e.g., `[] criterion`)?

For the authoring rules that govern acceptance criteria quality, see **`frun-beads-molecule-authoring`**.

### 3. Dependencies

- Are dependencies logical and correct?
- Do dependent tasks properly block the tasks that depend on them?

### 4. Coverage

- Are all necessary tasks included?
- Is the breakdown appropriate and complete?
- Are there any missing steps?

### 5. Test Minimalism

- If a task is about test creation, are those tests designed with minimalism in mind?
- Avoid redundant tests that cover the same behavior or risk without adding distinct value.

### 6. Shared Information Between Tasks

- When tasks need to share information, do they do so using temporary files under `.frun/tmp/`?
- Are producer tasks clearly storing output to a named file, and consumer tasks reading from the exact named file?

For the full handoff rules and naming conventions, see **`frun-task-handoff`**.

### 7. Gherkin Acceptance-Test Implementation Tasks

- Are all acceptance-criteria implementation tasks that implement Gherkin scenarios labelled `GHERKIN`?
- Do those tasks include the exact Gherkin scenario text and instruct the agent to use `python-acceptance-test-from-gherkin`?

For the full rules on how Gherkin tasks should be authored and grouped, see **`frun-gherkin-acceptance-planning`**.

## Review Process

1. Use `bd show <molecule_id> --json` to inspect the molecule and all its tasks.
2. If the application provides a design file path, read that exact file from
   the active checkout and use it as the authoritative design for this review.
   Do not substitute a temporary handoff or another checkout's copy. If the
   selected file cannot be read, report that failure rather than reviewing
   without it. If no path is provided, use inline design context if supplied;
   otherwise review the molecule on its own.
3. Evaluate each of the seven criteria above. If design context is available,
   also check whether the tasks match the design's intent and scope.
4. Provide specific, actionable feedback — name the task, the criterion, and exactly what needs to change.
