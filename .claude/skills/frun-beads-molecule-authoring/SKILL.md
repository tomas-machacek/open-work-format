---
name: frun-beads-molecule-authoring
description: Author beads tasks (descriptions, acceptance criteria, parent linkage) so they are executable by independent AI agents. Use whenever creating beads tasks via `bd create`.
---

# Beads Molecule Authoring

> **Migration note:** This content also currently appears verbatim in the following prompt files and will be removed from them during step 4 of the migration:
> - `config/defaults/visual_checker_prompt.md` lines 53–96
>
> This SKILL.md is the authoritative source from this epic onward.

## Purpose

Use this skill whenever you are creating beads tasks via `bd create`. The goal is to write tasks that are explicit enough for an independent AI agent to execute reliably, while avoiding unnecessary duplication of standard shared context.

An independent AI agent executing the task will not have access to conversation history or the original planning discussion. The agent should read the active project's root `AGENTS.md` and follow the relevant project rules, consulting existing project documentation if `AGENTS.md` is absent. For molecule tasks, the solution design at `.frun/tmp/<molecule-id>_solution_design.md` provides additional context when available.

Tasks should still contain the concrete work request, scope, acceptance criteria, important file or behavior references, and any details that are specific to the task. Do not rely on shared context for task-specific requirements, examples, handoff artifact paths, or pass/fail criteria.

## Rules

### Task description

- Be specific. Vague tasks ("improve the auth module") cannot be executed by an agent. Concrete tasks ("add input validation for the `clientId` path parameter in `src/routes/client.ts` line 42") can.
- Reference concrete files, modules, components, and line numbers when relevant. Do not assume the agent can discover the right location by convention alone.
- Include examples for clarity. If the task involves a data structure, API contract, or specific format, show a concrete example inline.
- State the context behind the task when it is non-obvious. If the reason is a bug report, compliance requirement, or upstream dependency, say so briefly.

### Acceptance criteria

- Every task must have acceptance criteria.
- Acceptance criteria must be objectively verifiable. The executing agent (or a reviewer) must be able to determine pass/fail without subjective judgment.
- Use `[]` checkbox syntax. Each item is one verifiable condition.
- Avoid acceptance criteria that only restate the description ("the feature is implemented"). Each criterion should describe a distinct observable outcome.

### Executability by independent agents

- Do not assume access to conversation history or unstated planning context.
- Do not assume project rules or the solution design are automatically provided.
- The task description plus its acceptance criteria must still be sufficient to identify the specific work to perform and verify completion.
- Include parent linkage when the task belongs to a molecule: pass `--parent <molecule-id>` in the `bd create` command or set the parent field.
- When the task depends on output from another task, specify the file path or artifact location explicitly (see the `frun-task-handoff` skill for the `.frun/tmp/` naming convention).

### Post-completion summary

After completing a task, the executing agent must add a completion summary as a comment before closing the task:

```
bd comments add <task-id> "summary of what was done and how each acceptance criterion was met"
```

This rule comes from `CLAUDE.md` and applies to all tasks in this project.

## Examples

### Description example

A well-formed task description:

```
Define OpenAPI Specification (swagger) in yaml format for getClient operation.
Input: clientId
Output: client object with following data:
- first name
- last name
- birth date
- address - city
- address - street
- address - number
- address - zip

URL: /api/v1/client/{id}

Example of request:
GET /api/v1/client/123

Example of response:
{
	"firstName": "Fero",
	"lastName": "Jiovani",
	"birthDate": "2002-01-15",
	"address": {
		"city": "Bratislava",
		"street": "Jungmanova",
		"number": "7A",
		"zip": "12345"
	}
}
```

### Acceptance criteria example

```
[] OpenAPI Specification file created in yaml format
[] OpenAPI Specification file contains operation for client data retrieval
[] OpenAPI Specification file is valid according to OpenAPI Specification
```
