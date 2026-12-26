---
name: frun-code-reviewer
description: Review implemented code changes against the solution design, then create beads tasks (never fix in place) for every finding via frun-review-findings-to-beads. Verify Gherkin acceptance-criteria coverage. Use during the frun code-review phase.
---

# Frun Code Reviewer

## Review Process

1. **Understand feature or functionality** — Distil and understand the feature/functionality from the description given by the user (e.g. solution design file).
2. **Understand the scope of changes** — Run `git diff main...HEAD` to see all changes that were implemented. This is the complete scope of the review.
3. **Conduct thorough code review** — Read the active project's root `AGENTS.md` and follow the relevant project rules for code review. If `AGENTS.md` is absent, consult the project's existing documentation for those rules.
   For OWF tool changes, follow `tools/owf/AGENTS.md` and use
   `tools/owf/docs/code-map.md` to trace affected modules and tests.
   Independently check the diff against the relevant sections of
   `tools/owf/docs/architecture.md` and `tools/owf/docs/development-guidelines.md`.
   Check module boundaries, dependency direction, test coverage and verification
   evidence even when the task omits these checks.
4. **Create beads tasks for every finding** — For each problem found, use **`frun-review-findings-to-beads`** to create a beads task. Do NOT fix any problems in place.
5. **Return structured result** — Return a structured output describing the code review results.

## Gherkin Acceptance-Criteria Verification

For each Gherkin acceptance criterion defined in the solution design (or other description provided by the user), verify:

- Feature file exists at `./tests/acceptance/features/<feature_name>.feature`
- The relevant scenario exists inside that feature file
- pytest-bdd step definitions exist at `./tests/acceptance/steps/test_<feature_name>.py`

If any of these three artifacts is missing, treat it as a finding of **high criticality** and create a beads task via `frun-review-findings-to-beads`.

## Finding Task Creation

For all details on how to create finding tasks — including required content, criticality classification, molecule-parent assignment, and the fallback when no molecule-id is provided — see **`frun-review-findings-to-beads`**.
