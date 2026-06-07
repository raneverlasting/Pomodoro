from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class StudyModuleBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    default_duration_minutes: int = Field(default=60, ge=1, le=24 * 60)
    color: str | None = Field(default=None, max_length=20)
    description: str | None = None
    is_active: bool = True
    sort_order: int = 0


class StudyModuleCreate(StudyModuleBase):
    pass


class StudyModuleUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    default_duration_minutes: int | None = Field(default=None, ge=1, le=24 * 60)
    color: str | None = Field(default=None, max_length=20)
    description: str | None = None
    is_active: bool | None = None
    sort_order: int | None = None


class StudyModuleResponse(StudyModuleBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime
