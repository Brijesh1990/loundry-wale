"""Declarative base, MySQL-aware column type aliases, and shared mixins."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Annotated

from sqlalchemy import BigInteger, DateTime, Integer, MetaData, Numeric, func
from sqlalchemy.dialects.mysql import BIGINT as MYSQL_BIGINT
from sqlalchemy.dialects.mysql import INTEGER as MYSQL_INTEGER
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

# Deterministic constraint names keep Alembic migrations stable across databases.
NAMING_CONVENTION = {
    "ix": "ix_%(table_name)s_%(column_0_N_name)s",
    "uq": "uq_%(table_name)s_%(column_0_N_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}

# Portable column types using UNSIGNED on MySQL 8+ while supporting SQLite test fallback.
BigIntUnsigned = (
    BigInteger()
    .with_variant(MYSQL_BIGINT(unsigned=True), "mysql")
    .with_variant(Integer(), "sqlite")
)
IntUnsigned = Integer().with_variant(MYSQL_INTEGER(unsigned=True), "mysql")

BigIntPK = Annotated[int, mapped_column(BigIntUnsigned, primary_key=True, autoincrement=True)]
IntPK = Annotated[int, mapped_column(IntUnsigned, primary_key=True, autoincrement=True)]
Money = Annotated[Decimal, mapped_column(Numeric(10, 2), nullable=False)]
Percent = Annotated[Decimal, mapped_column(Numeric(5, 2), nullable=False)]


class Base(DeclarativeBase):
    metadata = MetaData(naming_convention=NAMING_CONVENTION)


class TimestampMixin:
    """UTC ``created_at`` / ``updated_at`` columns maintained by the database."""

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=False), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=False), server_default=func.now(), onupdate=func.now(), nullable=False
    )


class CreatedAtMixin:
    """Append-only tables that only record creation timestamp."""

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=False), server_default=func.now(), nullable=False
    )


class SoftDeleteMixin:
    """Nullable ``deleted_at`` marker for soft-deleted rows."""

    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=False), nullable=True, default=None)
