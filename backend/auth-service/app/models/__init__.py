"""Import every model here so Alembic and the tests see the full schema."""

from app.db.base import Base  # noqa: F401
from app.models.role import Permission, Role, role_permissions  # noqa: F401
from app.models.token import PasswordResetToken, RefreshToken  # noqa: F401
from app.models.user import User  # noqa: F401
