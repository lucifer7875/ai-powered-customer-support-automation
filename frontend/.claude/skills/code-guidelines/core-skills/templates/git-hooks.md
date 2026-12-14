# Git hooks (Husky 9.1.7 + lint-staged 17.6.0)

Git root = parent of `frontend/`. `npm install` in `frontend/` runs `"prepare": "cd .. && husky frontend/.husky"`, which sets `core.hooksPath=frontend/.husky/_` at the root. Hooks run from the git root, so frontend commands `cd frontend` first. Hook tools are pinned exactly in `package.json` (`husky`, `lint-staged`, `@commitlint/cli`, `@commitlint/config-conventional`, `secretlint`, `@secretlint/secretlint-rule-preset-recommend`). Commit `.husky/` (not `.husky/_`, Husky writes its own ignore file there).

Backend chaining: every hook also runs `backend/.venv/bin/pre-commit run --hook-stage <stage>` (root `.pre-commit-config.yaml`), skipped with a message when that binary is missing. `pre-commit install` refuses while `core.hooksPath` is set; that is expected.

## pre-commit (`.husky/pre-commit`, staged files only)
```bash
# Husky runs hooks from the git root (the folder that holds frontend/ and backend/).
if git diff --cached --name-only | grep -E '(^|/)\.env($|\.)' | grep -v '\.env\.example$'; then
  echo "❌ .env file staged. Remove it: git restore --staged <file>"
  exit 1
fi
node frontend/.claude/scripts/check-git-names.mjs branch
node frontend/.claude/scripts/check-core-skills-lock.mjs
(cd frontend && npx lint-staged)
# Backend checks: pre-commit framework, root .pre-commit-config.yaml (scoped to ^backend/ there).
if [ -x backend/.venv/bin/pre-commit ]; then
  backend/.venv/bin/pre-commit run --hook-stage pre-commit
else
  echo "husky: backend/.venv/bin/pre-commit not found, backend checks skipped"
fi
```
`lint-staged` (`package.json`, frontend files only): `"*": "secretlint"` · `"*.{js,jsx,ts,tsx}": ["eslint --max-warnings=0", "prettier --write"]` · `"*.{json,md,css,scss,yml,yaml}": "prettier --write"`. Scanner rules: `.secretlintrc.json`. `core-skills/` is in `.prettierignore` so Prettier never rewrites locked files.

## commit-msg (`.husky/commit-msg`)
```bash
# Husky runs hooks from the git root; $1 is relative to it.
case "$1" in /*) msg="$1" ;; *) msg="$PWD/$1" ;; esac
(cd frontend && npx --no -- commitlint --edit "$msg")
node frontend/.claude/scripts/check-git-names.mjs commit "$1"
if [ -x backend/.venv/bin/pre-commit ]; then
  backend/.venv/bin/pre-commit run --hook-stage commit-msg --commit-msg-filename "$1"
else
  echo "husky: backend/.venv/bin/pre-commit not found, backend checks skipped"
fi
```
`check-git-names.mjs commit` checks `ticketPattern` (off while it is `null`).

## pre-push (`.husky/pre-push`)
```bash
# Husky runs hooks from the git root (the folder that holds frontend/ and backend/).
branch=$(git rev-parse --abbrev-ref HEAD)
if [ "$branch" = "main" ] || [ "$branch" = "master" ]; then
  echo "❌ Direct push to $branch is not allowed. Open a PR."
  exit 1
fi
# Push range = merge-base with origin/<baseBranch> (frontend/.claude/review-config.json) .. HEAD.
base_branch=$(node -p "require('./frontend/.claude/review-config.json').baseBranch")
from=$(git merge-base HEAD "origin/$base_branch" 2>/dev/null || true)
if [ -z "$from" ] || git diff --name-only "$from" HEAD | grep -q '^frontend/'; then
  cd frontend
  npm run typecheck
  npm test
  # package-lock.json is not tracked; recreate it locally if missing (npm audit needs it).
  [ -f package-lock.json ] || npm install --package-lock-only --ignore-scripts --no-audit --no-fund
  npm audit --audit-level=high
  cd ..
fi
if [ -x backend/.venv/bin/pre-commit ]; then
  if [ -n "$from" ]; then
    backend/.venv/bin/pre-commit run --hook-stage pre-push --from-ref "$from" --to-ref HEAD
  else
    backend/.venv/bin/pre-commit run --hook-stage pre-push --all-files
  fi
else
  echo "husky: backend/.venv/bin/pre-commit not found, backend checks skipped"
fi
```
Project adaptations: frontend checks run only when the push range touches `frontend/`; `package-lock.json` is gitignored by team choice, so it is recreated for `npm audit`.

## Best-practice rules for the agent
- [ ] **Never use `--no-verify`** to bypass hooks, and never suggest it. If a hook fails, fix the cause.
- [ ] **If a secret was ever committed, rotating it is mandatory.** Removing it from the file is not enough; it's still in git history.
- [ ] **CI must run the same checks** (lint, secret scan, typecheck, tests, audit), because hooks can be skipped locally and don't run on GitHub web edits.
- [ ] Keep pre-commit fast, put slow checks in pre-push, and put the slowest (full scans, e2e) in CI.
- [ ] Hooks must work on all OSes the team uses (avoid bash-only syntax if Windows devs don't use Git Bash/WSL).
- [ ] When a hook blocks something that reveals a real security problem, record it in the review report's P1–P4 findings.

CI config: none found (`TODO: confirm`).

## Verify (from `frontend/`)
```bash
git -C .. config core.hooksPath              # expected: frontend/.husky/_
printf 'AWS_SECRET_ACCESS_KEY=%s\n' "$(head -c 60 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 40)" > test-secret.txt
npx secretlint test-secret.txt; rm test-secret.txt   # expected: exit 1 (AWSSecretAccessKey)
node .claude/scripts/check-core-skills-lock.mjs      # expected: exit 0 with nothing staged
```
Note: secretlint lets AWS's documented sample key `AKIAIOSFODNN7EXAMPLE` through; test with a random value generated as above.
