"""Reusable validated field types for request schemas."""

from typing import Annotated

from pydantic import AfterValidator, EmailStr, Field
from pydantic_core import PydanticCustomError

from app.core.password_policy import password_policy_message, password_problems


def _check_password_policy(value: str) -> str:
    problems = password_problems(value)
    if problems:
        # PydanticCustomError keeps the message clean (no "Value error," prefix) in field_errors.
        raise PydanticCustomError(
            "password_policy", "{reason}", {"reason": password_policy_message(problems)}
        )
    return value


def _lowercase(value: str) -> str:
    return value.lower()


# New password: 8-15 chars, upper, lower, number, special (app/core/password_policy.py).
NewPassword = Annotated[str, Field(max_length=128), AfterValidator(_check_password_policy)]

# Existing password typed at login / change: only a length cap (never reveal the policy here).
TypedPassword = Annotated[str, Field(min_length=1, max_length=128)]

# Emails are stored and compared in lowercase.
Email = Annotated[EmailStr, Field(max_length=254), AfterValidator(_lowercase)]
