import pytest

from app.core.password_policy import (
    generate_password,
    password_policy_message,
    password_problems,
)


@pytest.mark.parametrize(
    ("password", "problems"),
    [
        ("Str0ng!Pass", []),
        ("Aa1!aaaa", []),  # exactly 8
        ("Aa1!aaaaaaaaaaa", []),  # exactly 15
        ("Aa1!aaa", ["8-15 characters"]),  # 7
        ("Aa1!aaaaaaaaaaaa", ["8-15 characters"]),  # 16
        ("str0ng!pass", ["an uppercase letter"]),
        ("STR0NG!PASS", ["a lowercase letter"]),
        ("Strong!Pass", ["a number"]),
        ("Str0ngPass1", ["a special character"]),
        ("Str0ng Pass", []),  # a space counts as a special character
        (
            "",
            [
                "8-15 characters",
                "an uppercase letter",
                "a lowercase letter",
                "a number",
                "a special character",
            ],
        ),
    ],
)
def test_password_problems(password, problems):
    assert password_problems(password) == problems


def test_policy_message_lists_every_problem():
    assert password_policy_message(["a number", "a special character"]) == (
        "Password needs a number, a special character"
    )


def test_generated_passwords_always_pass_the_policy():
    passwords = {generate_password() for _ in range(200)}

    assert all(password_problems(password) == [] for password in passwords)
    assert all(len(password) == 12 for password in passwords)
    # Random, not a fixed value.
    assert len(passwords) == 200
