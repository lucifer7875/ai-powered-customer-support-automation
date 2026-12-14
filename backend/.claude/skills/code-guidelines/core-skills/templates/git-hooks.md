# Git hooks — pre-commit framework

Config: `../.pre-commit-config.yaml` (git root — shared `.git` with `frontend/`). Backend checks are scoped `files: ^backend/`.
Tools pinned: `pre-commit==4.7.0`, `pyright==1.1.414`, `pip-audit==2.10.1`, `detect-secrets==1.5.0` (`pyproject.toml` dev extras); hook repos pinned by `rev`.

## Install (once per clone)
```bash
cd backend && python3.12 -m venv .venv && .venv/bin/pip install -e ".[dev]"
.venv/bin/pre-commit install          # installs pre-commit, commit-msg, pre-push (default_install_hook_types)
```
Hooks write to `.git/hooks/`. Activating Husky in `frontend/` (`core.hooksPath`) would replace them — keep one hook system per clone.

## pre-commit (staged files, fast)
| Hook | Command / source | Blocks |
| --- | --- | --- |
| `block-env-files` | `language: fail` on `(^|/)\.env($|\.)`, except `.env.example` | any staged `.env*` |
| `branch-name` | `python3 backend/.claude/scripts/check-git-names.py branch` | branch not `{type}/{slug}` |
| `core-skills-lock` | `python3 backend/.claude/scripts/check-core-skills-lock.py` | edits to `core-skills/` not matching `.lock` |
| `detect-secrets` | Yelp `v1.5.0`, `--baseline backend/.secrets.baseline` | new secrets |
| `detect-private-key`, `debug-statements` | pre-commit-hooks `v6.0.0` | private keys, `breakpoint()` / `pdb` |
| `ruff-check`, `ruff-format` | ruff-pre-commit `v0.17.7` | lint errors; reformats files (re-stage them) |

## commit-msg
| Hook | Source | Blocks |
| --- | --- | --- |
| `conventional-pre-commit` | compilerla `v4.5.0` | header not Conventional Commits (`git-release.md`) |
| ticket check | off (`ticketPattern: null`) | – |

## pre-push (only when the pushed commits touch `backend/`, except the push block)
| Hook | Command | Blocks |
| --- | --- | --- |
| `block-push-main` | current branch `main` / `master` | direct pushes |
| `backend-pyright` | `sh -c 'cd backend && .venv/bin/pyright'` | type errors (baseline: 3 in `app/core/error_handlers.py` — fix them first, `lint.md`) |
| `backend-pytest` | `sh -c 'cd backend && .venv/bin/pytest'` | failing tests |
| `backend-pip-audit` | `sh -c 'cd backend && .venv/bin/pip-audit --skip-editable'` | known vulnerabilities (any severity) |

Hook entries use `backend/.venv/bin/` + POSIX `sh`: Linux, macOS, Git Bash / WSL. Plain Windows `cmd` → `TODO: confirm`.

## A secret was flagged that is a placeholder
- Confirm it is not real → `cd .. && backend/.venv/bin/detect-secrets scan --baseline backend/.secrets.baseline` → commit the updated baseline with the change.

## Best-practice rules for the agent
- [ ] **Never use `--no-verify`** to bypass hooks, and never suggest it. If a hook fails, fix the cause.
- [ ] **If a secret was ever committed, rotating it is mandatory.** Removing it from the file is not enough; it's still in git history.
- [ ] **CI must run the same checks** (lint, secret scan, typecheck, tests, audit), because hooks can be skipped locally and don't run on GitHub web edits.
- [ ] Keep pre-commit fast, put slow checks in pre-push, and put the slowest (full scans, e2e) in CI.
- [ ] Hooks must work on all OSes the team uses (avoid bash-only syntax if Windows devs don't use Git Bash/WSL).
- [ ] When a hook blocks something that reveals a real security problem, record it in the review report's P1–P4 findings.

## Verify
```bash
cd ..                                                   # git root
backend/.venv/bin/pre-commit run --all-files            # every pre-commit hook on every file
echo "AWS_SECRET_ACCESS_KEY=AKIAIOSFODNN7EXAMPLE" > backend/test-secret.txt
git add backend/test-secret.txt && git commit -m "test: secret check"   # ✅ expected: BLOCKED by detect-secrets
git restore --staged backend/test-secret.txt && rm backend/test-secret.txt
```
CI: none exists yet — `TODO: confirm` (add a workflow running `pre-commit run --all-files` + the pre-push commands).
