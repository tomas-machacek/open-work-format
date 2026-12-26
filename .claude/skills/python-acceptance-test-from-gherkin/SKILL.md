---
name: python-acceptance-test-from-gherkin
description: Generate or update pytest-bdd acceptance tests from a provided Gherkin feature and scenario. Creates the feature file under tests/acceptance/features and implements step definitions under tests/acceptance/steps. This skill can be used only for python projects.
---

# Acceptance Test From Gherkin

## Purpose

Use this skill when you are given a Gherkin feature and scenario and need to create or update an acceptance test in a Python project that uses `pytest` and `pytest-bdd`.

The goal is to turn the provided Gherkin input into:

1. a `.feature` file at `./tests/acceptance/features/<feature_name>.feature`
2. Python step implementation under `./tests/acceptance/steps/`

This skill is only for **acceptance tests** derived from user-visible behavior. It is not for unit tests.

---

## Expected input

The input will contain a Gherkin feature and one or more scenarios, for example:

```gherkin
Feature: Plan pipeline is decomposed into composable stage commands

  Scenario: frun plan runs the full planning pipeline by default
    Given a planning request is provided to the CLI
    When the user runs `frun plan` with valid input
    Then the command runs the stages in this order: analyze, acceptance, tasks, and treview
    And it does not require separate flags to enable analyze or acceptance
```

Treat the feature title and scenario text as the source of truth unless the repository clearly already contains a matching acceptance-test pattern that requires a compatible adaptation.

---

## Required outputs

You must produce or update both of these:

- `./tests/acceptance/features/<feature_name>.feature`
- one or more Python files in `./tests/acceptance/steps/`

If the feature file already exists, update it instead of creating a duplicate.

If an appropriate step file already exists, extend it instead of creating a redundant new file.

---

## Repository conventions

Assume the repository uses this high-level test structure:

- `tests/unit/` for unit tests
- `tests/acceptance/features/` for Gherkin feature files
- `tests/acceptance/steps/` for pytest-bdd step implementations

Prefer to reuse existing fixtures, helpers, CLI runners, factories, and assertions already present in the repository.

Before writing new helpers, search for existing test utilities.

---

## Naming rules

### Feature file name

Convert the Gherkin feature title to a stable snake_case file name.

Examples:

- `Plan pipeline is decomposed into composable stage commands`
  -> `plan_pipeline_is_decomposed_into_composable_stage_commands.feature`

Path:

```text
./tests/acceptance/features/plan_pipeline_is_decomposed_into_composable_stage_commands.feature
```

### Step implementation file name

Prefer one step file per feature unless the repository already uses a different pattern.

Example:

```text
./tests/acceptance/steps/test_plan_pipeline_is_decomposed_into_composable_stage_commands.py
```

If the repository groups steps by domain or command area, follow the existing convention.

---

## Implementation rules

### 1. Create or update the feature file

Write the provided Gherkin into the feature file.

Preserve the feature title and scenario wording unless a very small normalization is needed for consistency.

Do not silently rewrite behavior.

Do not remove scenarios already present in the file unless they are exact duplicates of the new scenario.

If the file already exists:
- merge the new scenario into it
- avoid duplicate scenario names
- preserve existing tags and formatting style where reasonable

### 2. Implement pytest-bdd bindings

Create Python step definitions using `pytest-bdd`.

Use the appropriate decorators such as:
- `@scenario`
- `@given`
- `@when`
- `@then`

Bind the scenario from the `.feature` file to a Python test.

Example structure:

```python
from pytest_bdd import scenario, given, when, then
```

### 3. Reuse existing fixtures

Always look for existing fixtures and helpers first.

Prefer:
- existing CLI runner fixtures
- existing temporary workspace fixtures
- existing config/project bootstrap helpers
- existing output/assertion helpers

Do not invent parallel helper infrastructure if the repository already has equivalent tooling.

### 4. Keep step definitions behavior-focused

Step implementations should verify externally visible behavior, not internal implementation details.

Good acceptance checks:
- CLI exit code
- emitted output
- files created
- observable ordering in output or artifacts
- user-visible side effects

Avoid:
- asserting internal private method calls
- patching deep internals unless unavoidable
- reproducing unit-test-level assertions in acceptance tests

### 5. Use minimal mocking

Use mocking only when necessary to make the acceptance test deterministic or to isolate unavoidable external systems.

Prefer lightweight seams at process boundaries over patching internals.

If the repository already has fake implementations for external dependencies, reuse them.

### 6. Keep tests runnable under pytest

The produced acceptance tests must be runnable with standard `pytest`.

If the repository uses markers for acceptance tests, add them consistently.

Preferred marker:

```python
pytestmark = [pytest.mark.acceptance]
```

Only add this if the repository already uses pytest markers or has them configured. Otherwise follow existing style.

### 7. Do not create unit tests

This skill must not create files under `tests/unit/`.

This skill is only responsible for:
- feature file creation/update
- acceptance step implementation

---

## Step design guidance

Translate each Gherkin step into one of these categories:

### Given
Represents setup or preconditions:
- test workspace
- input files
- existing configuration
- seeded data
- prepared command arguments

### When
Represents the user action:
- invoking the CLI
- executing a command
- triggering the flow

Usually there should be one main `When` step per scenario.

### Then / And
Represents observable assertions:
- execution order
- output text
- generated tasks
- generated files
- flags not required
- exit status
- no unexpected failure

If the scenario contains multiple assertions, keep them split across `Then` / `And` steps rather than collapsing everything into one giant assertion block.

---

## Concrete behavior for CLI scenarios

For CLI scenarios, prefer this test pattern:

1. create or prepare input in a temporary workspace
2. run the command through an existing CLI helper or subprocess wrapper
3. capture:
   - exit code
   - stdout
   - stderr
   - generated files or artifacts
4. assert only on observable behavior required by the Gherkin scenario

Examples of acceptable assertions:
- output contains stage names in required order
- command succeeds
- no extra flag was necessary
- expected artifacts are generated

Examples of poor assertions:
- internal function `run_acceptance_stage()` was called exactly once
- private class state changed in a specific way unless no external alternative exists

---

## Scenario binding pattern

Use one Python test function per scenario.

Example pattern:

```python
from pytest_bdd import scenario

@scenario(
    "../features/plan_pipeline_is_decomposed_into_composable_stage_commands.feature",
    "frun plan runs the full planning pipeline by default",
)
def test_frun_plan_runs_the_full_planning_pipeline_by_default():
    pass
```

Keep the test function name stable, snake_case, and derived from the scenario title.

---

## Quality bar

The generated acceptance test must be:

- readable
- behavior-focused
- maintainable
- aligned with repository conventions
- deterministic
- not overly coupled to implementation details

Before finishing, verify:

1. the feature file exists and contains the scenario
2. the step implementation imports correctly
3. the scenario path matches the feature file location
4. step texts exactly match the Gherkin text unless parsers are intentionally used
5. no duplicate step definitions were introduced
6. the test uses existing fixtures/helpers where possible

---

## File update strategy

When modifying existing files:

- make the smallest safe change
- preserve surrounding formatting and style
- do not rename unrelated tests
- do not refactor unrelated fixtures
- do not move files unless necessary

When a matching feature file exists but step definitions are missing, only add the missing Python bindings and steps.

When step definitions partially exist, reuse them and add only the missing pieces.

---

## Output format expectations for the agent

When performing the task, the agent should:

1. inspect existing acceptance test structure
2. create or update the feature file
3. create or update the step implementation file
4. ensure the scenario is bound through `pytest-bdd`
5. keep the implementation limited to acceptance-test scope

---

## Example interpretation of the sample input

Given:

```gherkin
Feature: Plan pipeline is decomposed into composable stage commands

  Scenario: frun plan runs the full planning pipeline by default
    Given a planning request is provided to the CLI
    When the user runs `frun plan` with valid input
    Then the command runs the stages in this order: analyze, acceptance, tasks, and treview
    And it does not require separate flags to enable analyze or acceptance
```

The expected outcome should resemble:

- feature file:
  - `tests/acceptance/features/plan_pipeline_is_decomposed_into_composable_stage_commands.feature`
- step file:
  - `tests/acceptance/steps/test_plan_pipeline_is_decomposed_into_composable_stage_commands.py`

The Python implementation should:
- prepare valid CLI input
- run `frun plan`
- assert observable evidence that stages ran in the required order
- assert the default command behavior does not require explicit enablement flags

---

## Idempotency

If the scenario already exists in the feature file and matching step definitions already exist, do not create duplicates.

Only update the implementation when the existing test does not yet fully verify the stated behavior.

---

## Constraints

Do not:
- generate unit tests
- move acceptance tests into `tests/unit`
- assert purely internal implementation details unless absolutely necessary
- create duplicate feature files for the same feature
- create duplicate step definitions for the same step text without reason

Do:
- prefer repository conventions over generic examples
- reuse existing fixtures and helpers
- keep the acceptance test narrowly aligned to the provided Gherkin
