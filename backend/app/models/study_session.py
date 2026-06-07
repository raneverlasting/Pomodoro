from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.connection import Base


class StudySession(Base):
    __tablename__ = "study_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    module_id: Mapped[int | None] = mapped_column(ForeignKey("study_modules.id"), nullable=True)
    module_name_snapshot: Mapped[str] = mapped_column(String(100), nullable=False)
    task_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    target_duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    start_time: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    end_time: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    focus_duration_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    pause_duration_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    pause_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    interrupted_focus_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    unfinished_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    completion_ratio: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    natural_duration_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
    )

    module = relationship("StudyModule", back_populates="sessions")
    events = relationship("StudyEvent", back_populates="session", cascade="all, delete-orphan")
