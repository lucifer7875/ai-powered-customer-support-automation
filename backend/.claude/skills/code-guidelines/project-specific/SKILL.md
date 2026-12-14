---
name: project-specific
description: Support Automation backend rules added by the project lead. Use together with core-skills when writing, fixing or reviewing code.
---

# Project-specific rules

/setup-project-context never edits this folder. The project lead owns it.

Precedence: Rules here win over ../core-skills on conflict, but never weaken security, validation, tests or lint.

## Rule format
`PRJ-<n>` · rule (one imperative sentence) · severity P1–P4 · ✅/❌ example from this codebase.
Only rules with a `PRJ-<n>` ID and a severity count as review findings; anything else is a suggestion.

## Rules
| ID | Rule | Sev | ✅ / ❌ |
| --- | --- | --- | --- |

## Task → template (`templates/`)
| Task | Template |
| --- | --- |
