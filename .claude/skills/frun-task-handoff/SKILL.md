---
name: frun-task-handoff
description: Pass information between independent beads tasks via files under `.frun/tmp/<molecule-id>_*.md`. Use whenever a task's output feeds another task's input.
---

# Task Handoff via `.frun/tmp`

## Purpose

Since each task of a molecule is an independent unit of work and may be performed by a different agent, you MUST follow the rules described here whenever information handover between tasks is needed.

## When to use

Use this skill when:
- A task produces an artifact (catalogue, analysis result, list, design output) that a later task must consume.
- You are writing the description of a producer task (the one that creates the artifact).
- You are writing the description of a consumer task (the one that reads the artifact).
- You are designating a cleanup step in the molecule's final task.

## Rules

### Producer task: store output in `.frun/tmp`

If task A produces outputs that serve as input for one or more later tasks, the description of task A **MUST** state that the output must be stored in:

```
.frun/tmp/<molecule-id>_<some_name>.md
```

Replace `<molecule-id>` with the actual molecule identifier (e.g. `agent-abc`) and `<some_name>` with a descriptive name for the artifact (e.g. `test_catalogue`, `redundant_tests`, `solution_design`).

### Consumer task: read the exact named file

If task B requires output produced by task A, the description of task B **MUST** name the exact file path it must read:

```
.frun/tmp/<molecule-id>_<some_name>.md
```

Do not refer to the artifact generically ("the output from task A"). Name the file explicitly so the agent can locate it without inferring from context.

### Cleanup rule: final task removes all handoff files

If any tasks in the molecule create `.frun/tmp` handoff files, the **last task** of the molecule MUST remove all of those files. Specify in the final task's description which files to delete and that cleanup is required.

## Example

### Producer task description (task A)

This task instructs the agent to store its output at `.frun/tmp/agent-abc_test_catalogue.md`:

```
Locate and catalog all test files in the project.

Steps:

  1. Search for all pytest test files (test_*.py, *_test.py)
  2. Document test file locations and their target modules
  3. Count total number of test files and test functions
  4. Identify test organization structure (unit/integration/e2e)

  Expected Output: A structured inventory listing:

  • All test file paths
  • Number of test functions per file
  • Test type classification (unit/integration/e2e)
  • Mapping to source modules being tested

  Example Format:

    tests/unit/test_client.py (8 tests) -> src/client.py
    tests/integration/test_api.py (5 tests) -> src/api/
    tests/e2e/test_workflow.py (3 tests) -> full system

The output (catalogue) MUST be stored in .frun/tmp/agent-abc_test_catalogue.md
```

### Consumer task description (task B)

This task reads from `.frun/tmp/agent-abc_test_catalogue.md` and writes its own output to `.frun/tmp/agent-abc_redundant_tests.md`:

```
Review existing tests to identify redundant tests that cover the same behavior or risk without adding distinct value.
You must read the catalogue of existing tests from .frun/tmp/agent-abc_test_catalogue.md

  Steps:

  1. Group tests by the module/function they test
  2. Analyze what unique risk or behavior each test covers
  3. Identify tests that duplicate coverage
  4. Flag tests that test implementation details rather than public behavior

  Red Flags:

  • Multiple tests with identical assertions on same input
  • Tests that check internal state/private methods
  • Overly similar parametrized test cases
  • Tests that overlap 90%+ with other tests

  Expected Output: List of redundant tests with:

  • Test name and location
  • What it duplicates
  • Recommendation (merge, remove, or consolidate)

  Example:

    tests/test_client.py::test_get_client_valid_id (REDUNDANT)
    - Duplicates: test_get_client_success
    - Both test same happy path with different IDs
    - Recommendation: Remove, consolidate into parametrized test

    tests/test_utils.py::test_parse_date_internal (IMPLEMENTATION DETAIL)
    - Tests private _parse_date_internal method
    - Recommendation: Remove, covered by public parse_date tests

You MUST store the list of redundant tests to .frun/tmp/agent-abc_redundant_tests.md
```
