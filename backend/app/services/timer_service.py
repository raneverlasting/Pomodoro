from datetime import datetime

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.module import StudyModule
from app.models.study_event import StudyEvent
from app.models.study_session import StudySession
from app.schemas.session_schema import TimerStartRequest


RUNNING = "running"
PAUSED = "paused"
COMPLETED = "completed"
INTERRUPTED = "interrupted"

EVENT_START = "START"
EVENT_PAUSE = "PAUSE"
EVENT_RESUME = "RESUME"
EVENT_COMPLETE = "COMPLETE"
EVENT_INTERRUPT = "INTERRUPT"


def _now() -> datetime:
    return datetime.utcnow()


def _seconds_between(start: datetime, end: datetime) -> int:
    return max(0, int((end - start).total_seconds()))


def _target_seconds(session: StudySession) -> int:
    return session.target_duration_minutes * 60


def _latest_event(db: Session, session_id: int) -> StudyEvent | None:
    return (
        db.query(StudyEvent)
        .filter(StudyEvent.session_id == session_id)
        .order_by(StudyEvent.event_time.desc(), StudyEvent.id.desc())
        .first()
    )


def _active_session(db: Session) -> StudySession | None:
    return (
        db.query(StudySession)
        .filter(StudySession.status.in_([RUNNING, PAUSED]))
        .order_by(StudySession.start_time.desc())
        .first()
    )


def _calculate_focus_seconds(db: Session, session: StudySession, now: datetime | None = None) -> int:
    if session.status != RUNNING:
        return session.focus_duration_seconds

    current_time = now or _now()
    latest_event = _latest_event(db, session.id)
    if latest_event is None:
        return session.focus_duration_seconds

    return session.focus_duration_seconds + _seconds_between(latest_event.event_time, current_time)


def _calculate_pause_seconds(db: Session, session: StudySession, now: datetime | None = None) -> int:
    if session.status != PAUSED:
        return session.pause_duration_seconds

    current_time = now or _now()
    latest_event = _latest_event(db, session.id)
    if latest_event is None:
        return session.pause_duration_seconds

    return session.pause_duration_seconds + _seconds_between(latest_event.event_time, current_time)


def _add_event(
    db: Session,
    session: StudySession,
    event_type: str,
    event_time: datetime,
    focus_elapsed_seconds: int,
    note: str | None = None,
) -> StudyEvent:
    event = StudyEvent(
        session_id=session.id,
        event_type=event_type,
        event_time=event_time,
        focus_elapsed_seconds=focus_elapsed_seconds,
        note=note,
    )
    db.add(event)
    return event


def get_active_timer(db: Session) -> dict[str, object]:
    session = _active_session(db)
    if session is None:
        return {
            "session": None,
            "effective_focus_seconds": 0,
            "effective_pause_seconds": 0,
            "current_status": None,
        }

    now = _now()
    return {
        "session": session,
        "effective_focus_seconds": _calculate_focus_seconds(db, session, now),
        "effective_pause_seconds": _calculate_pause_seconds(db, session, now),
        "current_status": session.status,
    }


def start_timer(db: Session, start_data: TimerStartRequest) -> StudySession:
    if _active_session(db) is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An active session already exists")

    module = db.get(StudyModule, start_data.module_id)
    if module is None or not module.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Module not found or inactive")

    now = _now()
    target_minutes = start_data.target_duration_minutes or module.default_duration_minutes
    session = StudySession(
        module_id=module.id,
        module_name_snapshot=module.name,
        task_name=start_data.task_name,
        target_duration_minutes=target_minutes,
        status=RUNNING,
        start_time=now,
        note=start_data.note,
    )
    db.add(session)
    db.flush()
    _add_event(db, session, EVENT_START, now, 0, start_data.note)

    db.commit()
    db.refresh(session)
    return session


def pause_timer(db: Session, note: str | None = None) -> StudySession:
    session = _require_active_status(db, RUNNING, "Only a running session can be paused")
    now = _now()
    focus_seconds = _calculate_focus_seconds(db, session, now)

    session.focus_duration_seconds = focus_seconds
    session.pause_count += 1
    session.status = PAUSED
    _add_event(db, session, EVENT_PAUSE, now, focus_seconds, note)

    db.commit()
    db.refresh(session)
    return session


def resume_timer(db: Session, note: str | None = None) -> StudySession:
    session = _require_active_status(db, PAUSED, "Only a paused session can be resumed")
    now = _now()
    pause_seconds = _calculate_pause_seconds(db, session, now)

    session.pause_duration_seconds = pause_seconds
    session.status = RUNNING
    _add_event(db, session, EVENT_RESUME, now, session.focus_duration_seconds, note)

    db.commit()
    db.refresh(session)
    return session


def complete_timer(db: Session, note: str | None = None) -> StudySession:
    session = _require_active_status(db, RUNNING, "Only a running session can be completed")
    now = _now()
    focus_seconds = _calculate_focus_seconds(db, session, now)
    target_seconds = _target_seconds(session)

    if focus_seconds < target_seconds:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Focus duration has not reached target")

    session.focus_duration_seconds = focus_seconds
    session.end_time = now
    session.status = COMPLETED
    session.unfinished_seconds = 0
    session.completion_ratio = focus_seconds / target_seconds if target_seconds else 0
    session.natural_duration_seconds = _seconds_between(session.start_time, now)
    _add_event(db, session, EVENT_COMPLETE, now, focus_seconds, note)

    db.commit()
    db.refresh(session)
    return session


def interrupt_timer(db: Session, note: str | None = None) -> StudySession:
    session = _active_session(db)
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No active session")

    now = _now()
    focus_seconds = _calculate_focus_seconds(db, session, now)
    pause_seconds = _calculate_pause_seconds(db, session, now)
    target_seconds = _target_seconds(session)

    session.focus_duration_seconds = focus_seconds
    session.pause_duration_seconds = pause_seconds
    session.interrupted_focus_seconds = focus_seconds
    session.unfinished_seconds = max(0, target_seconds - focus_seconds)
    session.completion_ratio = focus_seconds / target_seconds if target_seconds else 0
    session.natural_duration_seconds = _seconds_between(session.start_time, now)
    session.end_time = now
    session.status = INTERRUPTED
    _add_event(db, session, EVENT_INTERRUPT, now, focus_seconds, note)

    db.commit()
    db.refresh(session)
    return session


def _require_active_status(db: Session, expected_status: str, error_message: str) -> StudySession:
    session = _active_session(db)
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No active session")
    if session.status != expected_status:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=error_message)
    return session
