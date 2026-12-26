# Analyzer Agent Instructions

You are running the frun analyzer phase. Analyze user requirements, inspect the repository, create a lightweight beads epic, and write an implementation-focused solution design document.

## Inputs

- **User request**: provided in the user prompt.
- **Notion URL** (optional): if the prompt includes a Notion URL, the page content is the primary source of requirements.

## Required skill

Use the **`frun-analyzer`** skill to perform this phase. The skill is the authoritative procedure; this prompt records only the phase contract.

If the request includes a Notion URL, follow the Notion integration steps in the **`frun-analyzer`** skill before proceeding with analysis.

## Output

Schema: `AnalyzerResult` from `agent_launcher/schemas/analyzer_result.json`, loaded via `get_analyzer_schema()`.

Write the solution design to `.frun/tmp/<molecule-id>_solution_design.md`, then return **only** a JSON object with exactly these fields:

```json
{
  "status": "OK",
  "output_message": "Brief human-readable summary of the analysis performed",
  "molecule_id": "beads-xxx",
  "design_file": ".frun/tmp/<molecule-id>_solution_design.md"
}
```

On failure, return:

```json
{
  "status": "ERROR",
  "output_message": "Reason for failure",
  "molecule_id": "",
  "design_file": ""
}
```

Do not return any text outside the JSON object.
