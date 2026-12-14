import pytest
from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.exceptions import NotFoundError
from app.db.base import Base
from app.utils.db import get_or_404, is_database_up


class Customer(Base):
    """Test-only model."""

    __tablename__ = "test_customers"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50))


def test_get_or_404_returns_row(db):
    db.add(Customer(id=1, name="Asha"))
    db.commit()

    assert get_or_404(db, Customer, 1).name == "Asha"


def test_get_or_404_raises_not_found(db):
    with pytest.raises(NotFoundError, match="Customer 99 not found"):
        get_or_404(db, Customer, 99)


def test_is_database_up(db):
    assert is_database_up(db) is True
