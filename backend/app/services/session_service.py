from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.models.study_session import StudySession
from app.services.timer_service import PAUSED, RUNNING


def list_sessions(
    db: Session,
    status_filter: str | None = None,
    module_id: int | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[StudySession]:
    query = db.query(StudySession)

    if status_filter:
        query = query.filter(StudySession.status == status_filter)
    if module_id is not None:
        query = query.filter(StudySession.module_id == module_id)

    return (
        query.order_by(StudySession.start_time.desc(), StudySession.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )


def get_session(db: Session, session_id: int) -> StudySession:
    session = (
        db.query(StudySession)
        .options(joinedload(StudySession.events))
        .filter(StudySession.id == session_id)
        .first()
    )
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    session.events.sort(key=lambda event: (event.event_time, event.id))
    return session


def delete_session(db: Session, session_id: int) -> None:
    session = db.get(StudySession, session_id)
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    if session.status in [RUNNING, PAUSED]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete an active session. Complete or interrupt it first.",
        )

    db.delete(session)
    db.commit()
