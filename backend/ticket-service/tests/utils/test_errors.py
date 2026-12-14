from app.utils.errors import validation_errors_to_dict


def test_strips_location_prefix_and_joins_nested_fields():
    errors = [
        {"loc": ("body", "email"), "msg": "Invalid email"},
        {"loc": ("body", "items", 0, "name"), "msg": "Required"},
        {"loc": ("query", "page"), "msg": "Must be >= 1"},
    ]

    assert validation_errors_to_dict(errors) == {
        "email": "Invalid email",
        "items.0.name": "Required",
        "page": "Must be >= 1",
    }


def test_keeps_first_message_per_field():
    errors = [
        {"loc": ("body", "name"), "msg": "Too short"},
        {"loc": ("body", "name"), "msg": "Bad format"},
    ]

    assert validation_errors_to_dict(errors) == {"name": "Too short"}


def test_whole_body_error_uses_root_key():
    assert validation_errors_to_dict([{"loc": ("body",), "msg": "Field required"}]) == {
        "__root__": "Field required"
    }
