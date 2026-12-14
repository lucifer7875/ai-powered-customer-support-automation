"""Column types shared by the models (enums as strings, JSON, vector embeddings)."""

from enum import StrEnum

from pgvector.sqlalchemy import Vector
from sqlalchemy import JSON, Enum
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.types import TypeEngine

# Longest enum value is "REPLY_WRITER" (12 chars); 20 leaves room for new values.
ENUM_LENGTH = 20


def str_enum(enum_class: type[StrEnum]) -> Enum:
    """Store a StrEnum as VARCHAR, not a PostgreSQL ENUM, so new values need no type migration.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Enum column saved as its string value, e.g. "AI_DRAFTED".
    """
    return Enum(
        enum_class,
        native_enum=False,
        length=ENUM_LENGTH,
        # Save the member value ("NEW"), not the Python name.
        values_callable=lambda members: [member.value for member in members],
        validate_strings=True,
    )


def json_type() -> TypeEngine:
    """JSONB on PostgreSQL, plain JSON on SQLite (tests).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description JSON column type that works on both databases.
    """
    return JSON().with_variant(JSONB(), "postgresql")


def vector_type(dimensions: int) -> TypeEngine:
    """pgvector VECTOR on PostgreSQL, JSON list on SQLite (tests cannot run vector search).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Embedding column type with a SQLite fallback for tests.
    """
    return Vector(dimensions).with_variant(JSON(), "sqlite")
