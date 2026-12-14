"""Shared FastAPI dependencies. Import these in routes instead of calling Depends() each time."""

from typing import Annotated

from fastapi import Depends, Path
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.utils.pagination import PageParams, get_page_params

DbSession = Annotated[Session, Depends(get_db)]
Pagination = Annotated[PageParams, Depends(get_page_params)]

# Largest value of a PostgreSQL INTEGER column.
# Bigger ids would fail in the database, so reject them early with a 422.
MAX_DB_INT = 2_147_483_647

# Path id of any resource, e.g. `ticket_id: IdPath`.
IdPath = Annotated[int, Path(ge=1, le=MAX_DB_INT)]
