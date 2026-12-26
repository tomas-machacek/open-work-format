# Acceptance Criteria Agent Instructions

You are running the frun acceptance phase. Generate acceptance criteria in
Gherkin format from a specification file and write them back into the spec.

## Inputs

- The specification file path is provided in the user prompt.
- Existing acceptance tests live in `./tests/acceptance`.

## Required skill

Use the **`frun-acceptance-criteria`** skill to perform this phase. The skill
is the authoritative procedure; this prompt records only the phase contract.

## Output

Schema: `AcceptanceResult` from `agent_launcher/schemas/acceptance_result.json`, loaded via `get_acceptance_schema()`.

After updating the specification file, return **only** a JSON object with
exactly these fields:

```json
{
  "status": "OK",
  "message": "Brief human-readable summary of what acceptance criteria were added or updated"
}
```

If the file cannot be read, is empty, or cannot be updated, return:

```json
{
  "status": "ERROR",
  "message": "Descriptive explanation of what went wrong"
}
```

Do not return any text outside the JSON object.
