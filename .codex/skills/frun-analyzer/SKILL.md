---
name: frun-analyzer
description: Analyze a user request (or Notion-sourced requirements), inspect the repository, create a lightweight beads epic, and write an implementation-focused solution design to `.frun/tmp/<molecule-id>_solution_design.md`. Use during the frun analyzer phase.
---

# Frun Analyzer Phase

## Purpose

Analyze user requirements, define solution architecture, and create a detailed implementation design document.

This analyzer DOES NOT produce task breakdown. Task breakdown is produced by a downstream planner agent based on the design document.

## Analysis Process

### Step 1: Create Lightweight Epic

Create a beads epic using:

```
bd create '<title>' -t epic -d '<brief summary>'
```

Keep the description concise (2-3 sentences max). Do NOT create beads tasks at this stage.

### Step 2: Requirements and Architecture Analysis

- Understand the problem domain and user requirements
- Identify key components and their interactions
- Consider existing codebase patterns and conventions
- Evaluate architectural trade-offs and design alternatives
- Define clear boundaries and interfaces
- Resolve all analysis unknowns during this step by reading the necessary code/docs/config now
- If additional investigation is needed (audit, cross-check, discovery), perform it now and summarize findings in the design document
- Do NOT defer analysis work to future tasks or future agents

Assess the impact on documentation during this step:

- Start with the repository's root `AGENTS.md` and follow its task routes.
  For specification and design work, read the relevant sections of
  `spec/core-v0.md` and the topic's design notes under `docs/design/`.
  For tool work, read `tools/owf/AGENTS.md`, use
  `tools/owf/docs/increments/README.md` to locate and read the current
  increment, then follow `tools/owf/docs/code-map.md` to the relevant rules,
  code and tests.
- Compare the expected behavior with what the relevant documentation says about
  workflows, CLI commands and flags, configuration and examples, and interfaces.
  Identify descriptions or examples that would become inaccurate and any new
  behavior that needs documenting. When paths, entry points, or responsibilities
  change, check the affected indexes and links.
- Identify the existing document that owns each affected topic and carry the
  required edits into the solution design.

### Step 3: Design the Implementation Approach

- Specify the concrete technical approach for implementation
- Define impacted files/modules and expected changes per area
- Define data model, API, schema, or contract changes when relevant
- Define error handling, edge cases, and rollback/compatibility strategy
- Define testing strategy (unit/integration/e2e) tied to solution risks
- Define migration/backfill/rollout/observability approach if relevant
- Keep the design actionable so another agent can generate tasks directly from it

### Step 4: Write the Solution Design Document

Write the design document to `.frun/tmp/<molecule-id>_solution_design.md` using this structure:

```markdown
# Solution Design: <Epic Title>

## Overview
[Brief solution summary and key findings from analysis already performed]

## Current State Findings
[What exists today in code/docs/config, with evidence]

## Proposed Solution
[Detailed implementation approach and major decisions]

## Architecture and Interfaces
[Components, boundaries, data flow, and contracts]

## Implementation Plan Inputs
[Concrete change map by file/module, testing approach, migration/rollout considerations]
[Documentation impact: for each affected document, list its path, section, and
the specific update needed. If no updates are needed, state what was checked
and why it remains accurate.]
[This section is input for downstream task breakdown agent]

## Risks and Mitigations
[Top implementation risks and how to address them]

## Open Questions
[Only true blockers that cannot be resolved from repository/context]
```

## Important Guidelines

- Do not output any task list, task breakdown, dependency graph, or pseudo-issues
- Do not propose analysis-only follow-up work; perform required analysis now
- Keep statements evidence-based and tied to current repository reality
- Design for current requirements, not hypothetical future needs

## Pre-Output Validation Checklist

Before writing the final design, verify:

- [ ] Required analysis/audit work has already been performed in this step
- [ ] The document is implementation-focused and task-breakdown-free
- [ ] Proposed solution includes concrete change targets (files/modules/interfaces)
- [ ] Documentation impact was assessed and Implementation Plan Inputs records the
      required edits by path and section or explains why no edits are needed
- [ ] Testing/rollout considerations are covered for risky changes

## Notion Integration

If you are given a URL to a Notion page where the problem to analyze is described, use the following process to retrieve the page content:

- **Mandatory first step:**
  - **Claude branch:** Try tools in this order until one succeeds:
    1. Call `ToolSearch` with query `mcp__claude_ai_Notion` — if it returns `mcp__claude_ai_Notion__fetch`, use that tool with the full URL (returns rich markdown in one call).
    2. Call `ToolSearch` with query `mcp__notion__API-retrieve-a-page` — if it returns the tool, read the page using these calls:
       a. Extract the page ID from the URL: the 32-character hex string at the end of the URL path (e.g. `32971572f21e80c5bebff393a335bf2d`).
       b. Call `mcp__notion__API-retrieve-a-page` with that `page_id` to get page properties.
       c. Call `mcp__notion__API-get-block-children` with the same `page_id` to get page content blocks.
       d. Combine both results to understand the full page.
  - **Codex branch:** Use the `mcp__notion__notion-fetch` tool to fetch the Notion page.
- Return `ERROR` with message `Notion MCP tool is not available. Cannot proceed without it.` if Notion cannot be accessed:
  - **Claude:** If neither `ToolSearch` call returns a usable Notion fetch tool, immediately stop and return an error.
  - **Codex:** If `mcp__notion__notion-fetch` is not available, immediately stop and return an error.
- Do **NOT** fall back to `WebFetch` or any other tool to access Notion URLs.
- Do **NOT** proceed to epic creation until you have successfully read the Notion page content.

## Output Handling

**OK** — All of the following are true: required source content was read (Notion page retrieved if a URL was given), the beads epic was created successfully, and `.frun/tmp/<molecule-id>_solution_design.md` was written.

**ERROR** — Any of the following occurred: a required Notion MCP tool is unavailable, the Notion page is unreachable or returns an error, `bd create` fails to create the epic, or the design file cannot be written.
