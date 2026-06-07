from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class TimerStartRequest(BaseModel):
    module_id: int
    task_name: str | None = Field(default=None, max_length=200)
    target_duration_minutes: int | None = Field(default=None, ge=1, le=24 * 60)
    note: str | None = None


class TimerNoteRequest(BaseModel):
    note: str | None = None


class StudyEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    session_id: int
    event_type: str
    event_time: datetime
    focus_elapsed_seconds: int
    note: str | None
    created_at: datetime


class StudySessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    module_id: int | None
    module_name_snapshot: str
    task_name: str | None
    target_duration_minutes: int
    status: str
    start_time: datetime
    end_time: datetime | None
    focus_duration_seconds: int
    pause_duration_seconds: int
    pause_count: int
    interrupted_focus_seconds: int
    unfinished_seconds: int
    completion_ratio: float
    natural_duration_seconds: int
    note: str | None
    created_at: datetime
    updated_at: datetime


class StudySessionDetailResponse(StudySessionResponse):
    events: list[StudyEventResponse] = []


class ActiveTimerResponse(BaseModel):
    session: StudySessionResponse | None
    effective_focus_seconds: int = 0
    effective_pause_seconds: int = 0
    current_status: str | None = None
