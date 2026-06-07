from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.schemas.session_schema import StudySessionDetailResponse, StudySessionResponse
from app.services import session_service

router = APIRouter(prefix="/api/sessions", tags=["sessions"])


@router.get("", response_model=list[StudySessionResponse])
def list_sessions(
    status_filter: str | None = Query(default=None, alias="status"),
    module_id: int | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> list[StudySessionResponse]:
    return session_service.list_sessions(
        db,
        status_filter=status_filter,
        module_id=module_id,
        limit=limit,
        offset=offset,
    )


@router.get("/{session_id}", response_model=StudySessionDetailResponse)
def get_session(
    session_id: int,
    db: Session = Depends(get_db),
) -> StudySessionDetailResponse:
    return session_service.get_session(db, session_id)


@router.delete("/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_session(session_id: int, db: Session = Depends(get_db)) -> None:
    session_service.delete_session(db, session_id)
