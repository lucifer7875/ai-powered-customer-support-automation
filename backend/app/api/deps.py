"""Shared FastAPI dependencies. Import these in routes instead of calling Depends() each time."""

from typing import Annotated

from fastapi import Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.utils.pagination import PageParams, get_page_params

DbSession = Annotated[Session, Depends(get_db)]
Pagination = Annotated[PageParams, Depends(get_page_params)]
