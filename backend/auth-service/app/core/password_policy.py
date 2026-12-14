"""Password policy shared by every flow that sets a password (create user, change, reset, seed).

The frontend shows the same rules as a live checklist (`PASSWORD_RULES` in validation.ts).
"""

import re

MIN_LENGTH = 8
MAX_LENGTH = 15

# (rule text, check) pairs; the text is shown to the user when the check fails.
_RULES: list[tuple[str, re.Pattern[str]]] = [
    ("an uppercase letter", re.compile(r"[A-Z]")),
    ("a lowercase letter", re.compile(r"[a-z]")),
    ("a number", re.compile(r"\d")),
    ("a special character", re.compile(r"[^A-Za-z0-9]")),
]


def password_problems(password: str) -> list[str]:
    """List the rules the password breaks; empty list = valid.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description 8-15 characters, 1 uppercase, 1 lowercase, 1 number, 1 special character.
    """
    problems: list[str] = []
    if not MIN_LENGTH <= len(password) <= MAX_LENGTH:
        problems.append(f"{MIN_LENGTH}-{MAX_LENGTH} characters")
    for text, pattern in _RULES:
        if not pattern.search(password):
            problems.append(text)
    return problems


def password_policy_message(problems: list[str]) -> str:
    """One readable sentence, e.g. "Password needs 8-15 characters, a number"."""
    return "Password needs " + ", ".join(problems)
