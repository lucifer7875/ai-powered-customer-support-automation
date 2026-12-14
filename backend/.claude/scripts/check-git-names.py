#!/usr/bin/env python3
"""Branch-name and commit-ticket checks for the git hooks.

Usage: python3 .claude/scripts/check-git-names.py branch | commit <message file>
Reads backend/.claude/review-config.json (next to this script's folder). A key set to
null turns that check off. Tool errors never block a commit.
"""

import json
import re
import subprocess
import sys
from pathlib import Path

CONFIG = Path(__file__).resolve().parents[1] / "review-config.json"
SLUG = r"[a-z0-9]+(?:-[a-z0-9]+)*"
SKIP_HEADER = re.compile(r"^(Merge |Revert \"|fixup!|squash!)")


def fail(what: str, value: str, pattern: str) -> None:
    print(f'{what} "{value}" does not match the configured pattern: {pattern}', file=sys.stderr)
    sys.exit(1)


def current_branch() -> str:
    try:
        result = subprocess.run(
            ["git", "symbolic-ref", "--short", "-q", "HEAD"],
            capture_output=True,
            text=True,
            check=False,
        )
    except OSError:
        return ""
    return result.stdout.strip()


def branch_regex(cfg: dict) -> re.Pattern[str]:
    types = "|".join(re.escape(t) for t in cfg.get("branchTypes") or [])
    parts = {
        "{ticket}": f"(?:{cfg.get('ticketPattern') or ''})",
        "{slug}": SLUG,
        "{type}": f"(?:{types})",
    }
    alternatives = []
    for alt in cfg["branchPattern"].split("|"):
        pieces = re.split(r"(\{ticket\}|\{slug\}|\{type\})", alt)
        alternatives.append("".join(parts.get(p, re.escape(p)) for p in pieces))
    return re.compile("^(?:" + "|".join(alternatives) + ")$")


def check_branch(cfg: dict) -> None:
    if not cfg.get("branchPattern"):
        return
    branch = current_branch()
    if not branch or branch in (cfg.get("exemptBranches") or []):
        return
    if not branch_regex(cfg).match(branch):
        fail("Branch", branch, cfg["branchPattern"])


def check_commit(cfg: dict, msg_file: str) -> None:
    pattern = cfg.get("ticketPattern")
    if not pattern:
        return
    text = Path(msg_file).read_text(encoding="utf-8").replace("\r", "")
    lines = [line for line in text.split("\n") if line.strip() and not line.startswith("#")]
    header = lines[0] if lines else ""
    if SKIP_HEADER.match(header):
        return
    if not re.search(pattern, header):
        fail("Commit header", header, pattern)


def main() -> None:
    args = sys.argv[1:]
    try:
        cfg = json.loads(CONFIG.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        print("check-git-names: config unreadable, check skipped", file=sys.stderr)
        return
    if args[:1] == ["branch"]:
        check_branch(cfg)
    elif args[:1] == ["commit"] and len(args) > 1:
        check_commit(cfg, args[1])


if __name__ == "__main__":
    main()
