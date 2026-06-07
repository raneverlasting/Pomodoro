from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.schemas.statistics_schema import (
    InterruptionStatisticsResponse,
    ModuleStatisticsItem,
    PauseStatisticsResponse,
    PeriodStatisticsItem,
    StatisticsSummaryResponse,
)
from app.services import statistics_service

router = APIRouter(prefix="/api/statistics", tags=["statistics"])


@router.get("/summary", response_model=StatisticsSummaryResponse)
def get_summary(db: Session = Depends(get_db)) -> StatisticsSummaryResponse:
    return statistics_service.get_summary(db)


@router.get("/daily", response_model=list[PeriodStatisticsItem])
def get_daily_statistics(
    days: int = Query(default=30, ge=1, le=366),
    start_date: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    end_date: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    db: Session = Depends(get_db),
) -> list[PeriodStatisticsItem]:
    return statistics_service.get_daily_statistics(
        db, days=days, start_date=start_date, end_date=end_date,
    )


@router.get("/monthly", response_model=list[PeriodStatisticsItem])
def get_monthly_statistics(
    year: int | None = Query(default=None, ge=1970, le=9999),
    db: Session = Depends(get_db),
) -> list[PeriodStatisticsItem]:
    return statistics_service.get_monthly_statistics(db, year=year)


@router.get("/yearly", response_model=list[PeriodStatisticsItem])
def get_yearly_statistics(
    start_year: int | None = Query(default=None, ge=1970, le=9999),
    end_year: int | None = Query(default=None, ge=1970, le=9999),
    db: Session = Depends(get_db),
) -> list[PeriodStatisticsItem]:
    return statistics_service.get_yearly_statistics(db, start_year=start_year, end_year=end_year)


@router.get("/modules", response_model=list[ModuleStatisticsItem])
def get_module_statistics(db: Session = Depends(get_db)) -> list[ModuleStatisticsItem]:
    return statistics_service.get_module_statistics(db)


@router.get("/interruptions", response_model=InterruptionStatisticsResponse)
def get_interruption_statistics(
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
) -> InterruptionStatisticsResponse:
    return statistics_service.get_interruption_statistics(db, limit=limit)


@router.get("/pauses", response_model=PauseStatisticsResponse)
def get_pause_statistics(
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
) -> PauseStatisticsResponse:
    return statistics_service.get_pause_statistics(db, limit=limit)
