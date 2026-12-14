"""UTC time helpers. SQLite (tests) returns naive datetimes, so compare through as_utc()."""

from datetime import UTC, datetime


def utc_now() -> datetime:
    return datetime.now(UTC)


def as_utc(value: datetime) -> datetime:
    """Treat a naive datetime as UTC; leave aware ones unchanged."""
    return value if value.tzinfo else value.replace(tzinfo=UTC)
