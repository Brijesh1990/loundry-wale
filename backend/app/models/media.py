"""Binary media storage table (Render-safe persistence for uploaded images)."""

from __future__ import annotations

from sqlalchemy import ForeignKey, Index, Integer, LargeBinary, String
from sqlalchemy.dialects.mysql import MEDIUMBLOB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, BigIntPK, BigIntUnsigned, CreatedAtMixin

MediumBlob = LargeBinary().with_variant(MEDIUMBLOB(), "mysql")


class MediaFile(CreatedAtMixin, Base):
    __tablename__ = "media_files"
    __table_args__ = (
        Index("ix_media_files_sha256", "sha256"),
        {"mysql_engine": "InnoDB", "mysql_charset": "utf8mb4", "mysql_collate": "utf8mb4_0900_ai_ci"},
    )

    id: Mapped[BigIntPK]
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    content_type: Mapped[str] = mapped_column(String(80), nullable=False)
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    data: Mapped[bytes] = mapped_column(MediumBlob, nullable=False)
    sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    uploaded_by_id: Mapped[int | None] = mapped_column(
        BigIntUnsigned,
        ForeignKey("users.id", ondelete="SET NULL", use_alter=True, name="fk_media_files_uploaded_by_users"),
        nullable=True,
    )
