from sqlalchemy import Column, ForeignKey, String, Table
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin

# Link table: which permissions a role has.
role_permissions = Table(
    "role_permissions",
    Base.metadata,
    Column("role_id", ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True),
    Column("permission_id", ForeignKey("permissions.id", ondelete="CASCADE"), primary_key=True),
)


class Permission(Base):
    """One predefined right on one module, e.g. key "tickets.view".

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Rows come from app/core/permissions.py through the seed; never edited by users.
    """

    __tablename__ = "permissions"

    id: Mapped[int] = mapped_column(primary_key=True)
    module: Mapped[str] = mapped_column(String(30))
    right: Mapped[str] = mapped_column(String(20))
    key: Mapped[str] = mapped_column(String(60), unique=True)
    label: Mapped[str] = mapped_column(String(100))


class Role(TimestampMixin, Base):
    """A named set of permissions. The system role (Super Admin) always has every right.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Editable roles plus one locked system role.
    """

    __tablename__ = "roles"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50), unique=True)
    description: Mapped[str | None] = mapped_column(String(200))
    is_system: Mapped[bool] = mapped_column(default=False)

    permissions: Mapped[list[Permission]] = relationship(
        secondary=role_permissions, order_by=Permission.id
    )
