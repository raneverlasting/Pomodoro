from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.schemas.session_schema import ActiveTimerResponse, StudySessionResponse, TimerNoteRequest, TimerStartRequest
from app.services import timer_service

router = APIRouter(prefix="/api/timer", tags=["timer"])


@router.get("/active", response_model=ActiveTimerResponse)
def get_active_timer(db: Session = Depends(get_db)) -> ActiveTimerResponse:
    return timer_service.get_active_timer(db)


@router.post("/start", response_model=StudySessionResponse)
def start_timer(
    start_data: TimerStartRequest,
    db: Session = Depends(get_db),
) -> StudySessionResponse:
    return timer_service.start_timer(db, start_data)


@router.post("/pause", response_model=StudySessionResponse)
def pause_timer(
    note_data: TimerNoteRequest | None = None,
    db: Session = Depends(get_db),
) -> StudySessionResponse:
    return timer_service.pause_timer(db, note_data.note if note_data else None)


@router.post("/resume", response_model=StudySessionResponse)
def resume_timer(
    note_data: TimerNoteRequest | None = None,
    db: Session = Depends(get_db),
) -> StudySessionResponse:
    return timer_service.resume_timer(db, note_data.note if note_data else None)


@router.post("/complete", response_model=StudySessionResponse)
def complete_timer(
    note_data: TimerNoteRequest | None = None,
    db: Session = Depends(get_db),
) -> StudySessionResponse:
    return timer_service.complete_timer(db, note_data.note if note_data else None)


@router.post("/interrupt", response_model=StudySessionResponse)
def interrupt_timer(
    note_data: TimerNoteRequest | None = None,
    db: Session = Depends(get_db),
) -> StudySessionResponse:
    return timer_service.interrupt_timer(db, note_data.note if note_data else None)
