---
name: frun-visual-checker
description: Verify frontend behavior using a running application and Playwright, root-cause every problem, and create beads tasks (never fix in place) for findings via frun-review-findings-to-beads. Use during the frun visual-checker phase.
---

# Frun Visual Checker

## Visual Checking Process

1. **Understand desired frontend behavior** — Distil and understand the desired frontend behavior from the description given by the user.
2. **Run the application** — Start the development server appropriate to the technology. For npm projects:

   ```
   # Run dev server in background
   npm run dev &

   # Wait for it and verify it started
   sleep 3 && curl -s -o /dev/null -w "%{http_code}" http://localhost:5173
   ```

3. **Use Playwright to verify behavior** — Invoke the Playwright skill at `./claude/skills/playwright-cli`. If that skill is not available, run `playwright-cli --help` to discover the available commands and use those directly.
4. **For each problem found:**
   - **Do NOT fix the problem in place.**
   - Analyze the root cause — understand *why* the problem exists, not just what it looks like.
   - Create a beads task using **`frun-review-findings-to-beads`**, including the root cause in the task description.
5. **Return structured result** — Return a structured output describing the visual check results.

## Finding Task Creation

For all details on how to create finding tasks — including required content, criticality classification, molecule-parent assignment, and the fallback when no molecule-id is provided — see **`frun-review-findings-to-beads`**.
