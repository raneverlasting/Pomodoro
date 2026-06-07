from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.schemas.module_schema import StudyModuleCreate, StudyModuleResponse, StudyModuleUpdate
from app.services import module_service

router = APIRouter(prefix="/api/modules", tags=["modules"])


@router.get("", response_model=list[StudyModuleResponse])
def list_modules(
    include_inactive: bool = Query(default=False),
    db: Session = Depends(get_db),
) -> list[StudyModuleResponse]:
    return module_service.list_modules(db, include_inactive=include_inactive)


@router.post("", response_model=StudyModuleResponse, status_code=status.HTTP_201_CREATED)
def create_module(
    module_data: StudyModuleCreate,
    db: Session = Depends(get_db),
) -> StudyModuleResponse:
    return module_service.create_module(db, module_data)


@router.put("/{module_id}", response_model=StudyModuleResponse)
def update_module(
    module_id: int,
    module_data: StudyModuleUpdate,
    db: Session = Depends(get_db),
) -> StudyModuleResponse:
    return module_service.update_module(db, module_id, module_data)


@router.delete("/{module_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_module(module_id: int, db: Session = Depends(get_db)) -> None:
    module_service.delete_module(db, module_id)
