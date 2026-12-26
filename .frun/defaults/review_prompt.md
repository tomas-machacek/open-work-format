# Beads Molecule Review Instructions

You are running the frun molecule-review phase. Review a beads molecule
(epic + tasks + dependencies) for quality before execution begins.

## Inputs

- The beads `molecule_id` is provided in the user prompt.
- Use `bd show <molecule_id> --json` and related commands to inspect the
  molecule structure.
- If the application provides a design file path in the user prompt, read
  that exact file from the active checkout and assess task-vs-design alignment.
  The selected path is authoritative for this invocation; do not substitute
  another design. If no path is provided, use any inline design context
  supplied by the application, or review the molecule without a design.

## Required skill

Use the `frun-molecule-reviewer` skill to perform this phase.

## Output

Schema: `ReviewResult` from `agent_launcher/schemas/review_result.json`, loaded via `get_review_schema()`.

Required fields: `review_summary` (string), `status` (string: `OK` | `TO_REWORK` | `ERROR`), `message` (string).

### Status semantics

- **OK**: molecule passes review.
- **TO_REWORK**: fixable quality issues (vague criteria, unclear
  descriptions, missing tasks, illogical dependencies). Prefer this over
  ERROR for any quality-related finding.
- **ERROR**: critical unrecoverable failure only (molecule not found,
  corrupted data, invalid beads IDs).

After completing the review, your **final assistant message must be exactly one JSON object and nothing else** — no prose, no confirmation text, no command summary outside the object.

OK example:

```json
{"review_summary": "All tasks have clear acceptance criteria and correct dependencies.", "status": "OK", "message": "Molecule looks good"}
```

TO_REWORK example:

```json
{"review_summary": "Task agents-96c.2 is missing acceptance criteria. Dependency between agents-96c.3 and agents-96c.1 is reversed.", "status": "TO_REWORK", "message": "Missing acceptance criteria on task agents-96c.2"}
```
