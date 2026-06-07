from pydantic import BaseModel


class StatisticsSummaryResponse(BaseModel):
    total_focus_seconds: int
    today_focus_seconds: int
    week_focus_seconds: int
    month_focus_seconds: int
    year_focus_seconds: int
    total_session_count: int
    completed_session_count: int
    interrupted_session_count: int
    completion_rate: float
    average_completion_ratio: float
    total_pause_count: int
    total_pause_seconds: int
    effective_learning_days: int
    current_streak_days: int
    today_completed_count: int


class PeriodStatisticsItem(BaseModel):
    period: str
    focus_seconds: int
    target_seconds: int
    session_count: int
    completed_count: int
    interrupted_count: int
    pause_count: int
    pause_seconds: int


class ModuleStatisticsItem(BaseModel):
    module_id: int | None
    module_name: str
    focus_seconds: int
    target_seconds: int
    session_count: int
    completed_count: int
    interrupted_count: int
    pause_count: int
    pause_seconds: int
    completion_rate: float
    interruption_rate: float
    focus_share: float


class InterruptionStatisticsItem(BaseModel):
    session_id: int
    module_id: int | None
    module_name: str
    task_name: str | None
    start_time: str
    end_time: str | None
    interrupted_focus_seconds: int
    unfinished_seconds: int
    completion_ratio: float


class InterruptionStatisticsResponse(BaseModel):
    interrupted_session_count: int
    total_interrupted_focus_seconds: int
    total_unfinished_seconds: int
    average_interrupted_focus_seconds: float
    average_unfinished_seconds: float
    average_completion_ratio: float
    records: list[InterruptionStatisticsItem]


class PauseStatisticsItem(BaseModel):
    session_id: int
    module_id: int | None
    module_name: str
    task_name: str | None
    start_time: str
    end_time: str | None
    status: str
    pause_count: int
    pause_seconds: int


class PauseStatisticsResponse(BaseModel):
    session_with_pause_count: int
    total_pause_count: int
    total_pause_seconds: int
    average_pause_seconds_per_paused_session: float
    records: list[PauseStatisticsItem]
