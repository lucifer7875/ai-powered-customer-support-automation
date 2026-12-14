from sqlalchemy import String, select
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.schemas.common import BaseSchema, Page
from app.utils.pagination import PageParams, paginate


class Note(Base):
    """Test-only model."""

    __tablename__ = "test_notes"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(50))


def test_paginate_returns_one_page_and_total(db):
    db.add_all([Note(title=f"note {i}") for i in range(1, 26)])
    db.commit()

    result = paginate(db, select(Note).order_by(Note.id), PageParams(page=2, page_size=10))

    assert result["total"] == 25
    assert result["page"] == 2
    assert result["page_size"] == 10
    assert [note.id for note in result["items"]] == list(range(11, 21))


class NoteOut(BaseSchema):
    id: int
    title: str


def test_paginate_result_fits_page_schema(db):
    db.add_all([Note(title="first"), Note(title="second")])
    db.commit()

    result = paginate(db, select(Note).order_by(Note.id), PageParams(page=1, page_size=1))
    page = Page[NoteOut].model_validate(result)

    assert page.total == 2
    assert page.items == [NoteOut(id=1, title="first")]


def test_paginate_empty_table(db):
    result = paginate(db, select(Note), PageParams(page=1, page_size=10))

    assert result["total"] == 0
    assert result["items"] == []


def test_offset():
    assert PageParams(page=1, page_size=20).offset == 0
    assert PageParams(page=3, page_size=20).offset == 40
