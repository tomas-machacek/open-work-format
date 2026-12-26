---
name: frun-gherkin-acceptance-planning
description: Convert Gherkin acceptance criteria into beads tasks for acceptance-test implementation. Prefer updating existing acceptance tests over adding new ones. Use during planning when input contains Gherkin scenarios.
---

# Acceptance-Test Task Planning (from Gherkin)

## Purpose

Define beads tasks for implementing acceptance tests based on Gherkin features and scenarios.

These tasks represent the automation or maintenance of user-visible behavior described in acceptance criteria.
If the analyzed inputs include a solution design document with a Gherkin acceptance-criteria section, you MUST create acceptance-test implementation tasks for that section using the rules below.

Acceptance-test work may mean either:
- updating existing acceptance tests in `tests/acceptance/`
- adding new acceptance tests when no suitable existing test exists

## When to use

Use this skill when:
- You are planning tasks for a molecule and the input contains Gherkin feature or scenario definitions.
- A solution design document contains a Gherkin acceptance-criteria section.
- You need to decide how many acceptance-test implementation tasks to create and how to scope them.

## Core principle

A Gherkin scenario is a **test specification**, not automatically a **task**.

Create tasks based on:
- shared acceptance-test scope
- the natural test home in `tests/acceptance/`
- whether the work is an update to existing tests or a genuinely new test addition

Prefer maintaining and extending existing acceptance tests over creating new ones.

## Existing Test Suite First

Before creating acceptance-test tasks, inspect `tests/acceptance/` and identify:
- existing tests that already cover the changed behavior and should be updated
- existing tests that partially overlap and are the natural place for the change
- behavior that is genuinely new and requires a new acceptance test

Do not create a new acceptance-test task simply because the Gherkin is new.
If the behavior belongs in an existing acceptance test, create an update task instead.

## Grouping scenarios

Group scenarios into one task when they:
- cover the same command or workflow area
- use the same setup, fixtures, or test harness
- represent different outcomes of the same behavior
- belong in the same existing acceptance test file or the same natural test home
- are variants of the same acceptance-test scope

Split scenarios into separate tasks when they require different:
- setup or fixtures
- workflow areas
- command families
- test harness or execution patterns
- existing test files or ownership boundaries
- implementation actions (`update existing tests` vs `add new tests`) where combining them would reduce clarity

## Process

1. Read the entire feature
2. Inspect `tests/acceptance/` for overlapping files, scenarios, and natural test homes
3. Identify clusters of scenarios with shared acceptance-test scope
4. For each cluster, decide whether the correct implementation action is:
   - update existing acceptance tests
   - add new acceptance tests
5. Create one task per coherent acceptance-test slice
6. List covered scenarios explicitly in each task

## Task content

Each acceptance-test task should:
- describe the behavior being verified
- reference the covered scenarios
- define the scope of acceptance-test automation
- state explicitly whether the task updates existing tests or adds new ones
- reference the target files or scenarios under `tests/acceptance/`
- justify new test creation when no suitable existing test exists
- **include the exact Gherkin content** (feature name, scenario names, and full scenario text) that the task implements — copy it verbatim into the task description so the implementing agent has the specification without needing to find the source

Each acceptance-test implementation task **MUST**:
- be labelled `GHERKIN`
- include the exact Gherkin scenarios it implements, copied verbatim into the task description
- instruct the implementing agent to use the `python-acceptance-test-from-gherkin` skill to generate or update the pytest-bdd step definitions and feature files

## Granularity guideline

Prefer:
- one task per coherent acceptance-test slice
- one task per natural existing test home when updating existing tests

Avoid:
- one task per scenario
- one task for the entire feature unless it is very small
- mixing unrelated updates and new-test creation in one task if they belong to different ownership or harness boundaries

## Heuristic

Before creating a new task, ask:

**Is this a different acceptance-test scope, or just another variant of the same behavior?**
**Does this behavior belong in an existing acceptance test, or does it need a new one?**

- same scope + existing test home → group into an update task
- same scope + no suitable existing test → group into a new-test task
- different scope → create a separate task
