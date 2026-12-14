"""Small database helpers used by many features."""

import logging

from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError

logger = logging.getLogger(__name__)


def get_or_404[ModelT](
    db: Session, model: type[ModelT], object_id: int, name: str | None = None
) -> ModelT:
    """Load a row by primary key or raise NotFoundError (404)."""
    instance = db.get(model, object_id)
    if instance is None:
        label = name or model.__name__
        raise NotFoundError(f"{label} {object_id} not found")
    return instance


def is_database_up(db: Session) -> bool:
    """Return True if a simple query works."""
    try:
        db.execute(text("SELECT 1"))
        return True
    except SQLAlchemyError:
        logger.exception("Database check failed")
        return False
