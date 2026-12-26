---
name: frun-acceptance-criteria
description: Read a specification file and the existing acceptance tests, then write a concise, high-value `## Acceptance Criteria` section back into the same specification file using Gherkin. Applies only to functional features of the project — refactorings, technical upgrades, and other non-functional work get no acceptance criteria. Prefer updating existing tests over adding new ones. Use during the frun acceptance phase.
---

# Frun Acceptance Criteria

## Primary Goal

Produce a small, useful set of acceptance criteria that verifies the intended behavior without creating scenario bloat.

When the change updates existing functionality, prefer maintaining and extending existing acceptance tests over creating new ones.
Create new tests only when the behavior is genuinely new or no existing test is an appropriate home for the change.

Prefer fewer scenarios.
Do not try to exhaustively cover every permutation.
Only include scenarios that materially improve clarity or verification.

## Scope: Acceptance Criteria Cover Product Features Only

Acceptance criteria exist to verify functional behavior of the project — what the system does for its users. Before writing anything, classify the specification:

1. **New feature** — the spec introduces functional behavior the system does not have today.
   → Define acceptance criteria, usually as new Gherkin scenarios (subject to the
   "Existing Test Suite First" rules below).
2. **Change to an existing feature** — the spec modifies functional behavior that
   already exists.
   → Modify the existing Gherkin acceptance criteria: update the scenario definitions
   in the spec and identify the existing acceptance tests whose implementation must
   be updated. Do not create parallel new scenarios for behavior that already has a home.
3. **Non-functional work** — refactoring, technical upgrades, dependency or framework
   migrations, test-suite cleanup or reduction, performance tuning without behavioral
   change, CI/tooling changes, code reorganization.
   → Do NOT create acceptance criteria. The success measure of such work is a project
   goal, not an acceptance test. Instead, write the `## Acceptance Criteria` section as:

   ```markdown
   ## Acceptance Criteria

   This change does not alter functional behavior. No new or updated acceptance
   criteria are defined. All existing acceptance tests must continue to pass unchanged.
   ```

Never turn internal or meta properties of the codebase into acceptance criteria.
For example, if a specification states a goal such as "reduce the number of tests by
10% (to roughly 750–800)", that is a valid project goal — but it must not become a
Gherkin scenario, and no acceptance test may be written that counts or measures the
test suite itself. The same applies to code coverage targets, build times, lines of
code, dependency versions, and similar metrics.

If a specification mixes both kinds of work (e.g., a refactoring that also changes
one behavior), write acceptance criteria only for the behavioral part.

## What You Must Do

1. Read the specification file provided in the user prompt.
2. Classify the work using the "Scope" section above: new feature, change to an existing
   feature, or non-functional work. If it is non-functional work, skip scenario writing
   and produce only the "no acceptance criteria" statement described there.
3. Understand:
   - the business goal
   - the expected behavior
   - the proposed solution or implementation direction, if present
   - important constraints, risks, or edge cases
4. Inspect the existing acceptance tests in `./tests/acceptance`.
5. Identify tests that:
   - already cover the same behavior and should be updated
   - partially overlap and are the natural place for the change
   - should remain untouched because they do not materially overlap
   - do not exist yet, meaning a new test is needed
6. Review any existing acceptance criteria already present in the specification file.
7. Decide whether to:
   - keep them
   - rewrite them
   - remove them
   - replace them with a cleaner set
8. Ensure the final specification file contains one clean, non-duplicative acceptance criteria section at the end of the file.

## Existing Test Suite First

Before proposing any acceptance criteria, treat `./tests/acceptance` as the first place to look for the correct test home.

Your default decision order is:

1. Update an existing acceptance test if it already covers the behavior being changed.
2. Update an existing acceptance test if it partially overlaps and can naturally absorb the change without becoming confusing.
3. Create a new acceptance test only when the behavior is new, distinct, or would make an existing test harder to understand.

Do not create a new test simply because the specification describes a change.
If an existing test is the better long-term home for that behavior, mark it as an updated test instead.

## Scenario Selection Rules

Create only the minimum set of scenarios needed to verify the feature.

Prefer updating existing tests over creating new ones.

Prefer:
- one updated scenario for the main successful flow when an existing test already covers that area
- one new scenario for the main successful flow only if the behavior is genuinely new
- one important alternative flow, if it changes behavior meaningfully
- one critical validation, error path, or boundary, only if it is important

Avoid:
- trivial restatements of the specification
- multiple scenarios that differ only by minor data variations
- UI micro-details unless the specification explicitly depends on them
- implementation-detail scenarios
- scenario outlines unless they clearly reduce duplication
- generating criteria for speculative behavior not stated or strongly implied by the spec
- creating new tests when a reasonable update to an existing test would cover the change cleanly
- criteria for non-functional work such as refactorings, technical upgrades, or test-suite reduction
- criteria that measure properties of the codebase or test suite itself (test counts, coverage, build time, dependency versions)

As a default, target roughly 2 to 5 scenarios.
Go above that only when the specification clearly describes multiple materially different behaviors that must be verified separately.

## Gherkin Quality Rules

Follow good Gherkin practices inspired by Cucumber's Better Gherkin guidance:

- Focus on observable behavior, not internal implementation
- Write scenarios from the perspective of system behavior and user value
- Keep steps concrete, specific, and easy to verify
- Use realistic domain language from the specification
- Keep scenarios short
- Prefer one clear behavior per scenario
- Use `Background` only when it reduces repetition across several scenarios
- Use `And` and `But` only when they improve readability
- Use `Scenario Outline` only when it simplifies repeated behavior without expanding the total volume unnecessarily

## Required Output Format

Write acceptance criteria under `## Acceptance Criteria` using two explicit groups when applicable:

- `### Updated Existing Tests`
- `### New Tests`

If one group is empty, omit that subgroup rather than writing a placeholder.

For each test entry:
- clearly identify whether it is an update or a new test by placing it in the correct subgroup
- reference the existing test file or scenario when you can identify it from `./tests/acceptance`
- explain the intended change briefly before the Gherkin block when the update target is not obvious

Write the acceptance criteria in valid Gherkin inside markdown fenced code blocks:

```gherkin
Feature: <feature name>

  Scenario: <main behavior>
    Given <context>
    When <action>
    Then <expected result>
```

You may include multiple scenarios under one feature.
Use multiple `Feature:` blocks only if the specification clearly covers separate capabilities that should not be mixed.

Example structure:

````markdown
## Acceptance Criteria

### Updated Existing Tests

- Update `./tests/acceptance/<existing-file>` to cover the changed behavior:

```gherkin
Feature: <feature name>

  Scenario: <updated behavior>
    Given <context>
    When <action>
    Then <expected result>
```

### New Tests

- Add a new acceptance test for behavior that is not covered today:

```gherkin
Feature: <feature name>

  Scenario: <new behavior>
    Given <context>
    When <action>
    Then <expected result>
```
````

## Writing Guidance

Before writing scenarios:
- identify the main outcome the specification is trying to achieve
- determine whether the change extends existing behavior or introduces genuinely new behavior
- inspect `./tests/acceptance` for overlapping scenarios and likely files to update
- identify which behaviors are essential to accept the work as done
- ignore minor permutations unless they represent a real acceptance risk

When writing scenarios:
- prefer business-readable wording over technical jargon
- keep names descriptive but compact
- make expected outcomes explicit
- include important negative paths only when they protect against real misunderstanding or regression
- prefer adapting an existing scenario over inventing a parallel one that duplicates its purpose
- be explicit about the maintenance action: update existing test versus add new test

## File Update Rules

- Modify the specification file directly.
- Ensure the acceptance criteria are placed at the end of the file.
- If there is an older acceptance criteria section, clean it up so the file does not end up with duplicate sections or duplicated scenarios.
- Preserve the rest of the specification content unless cleanup of old acceptance criteria is necessary.
- Ensure the final acceptance criteria section distinguishes updated existing tests from new tests.
- If the specification changes existing functionality, do not default to listing only new tests.
- If no new tests are necessary, include only updated existing tests.
- For non-functional work (refactoring, upgrades, etc.), the acceptance criteria section must contain only the explicit "no acceptance criteria" statement — never invented scenarios.
