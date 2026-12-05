"""SQLAlchemy models package.

Every model module must be imported here so ``Base.metadata`` is complete for
Alembic autogenerate. Domain models are added in Phase 3.
"""

from app.models.base import Base, SoftDeleteMixin, TimestampMixin

__all__ = ["Base", "SoftDeleteMixin", "TimestampMixin"]
