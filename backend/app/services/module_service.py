from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.module import StudyModule
from app.schemas.module_schema import StudyModuleCreate, StudyModuleUpdate


def list_modules(db: Session, include_inactive: bool = False) -> list[StudyModule]:
    query = db.query(StudyModule)
    if not include_inactive:
        query = query.filter(StudyModule.is_active.is_(True))
    return query.order_by(StudyModule.sort_order.asc(), StudyModule.id.asc()).all()


def get_module(db: Session, module_id: int) -> StudyModule:
    module = db.get(StudyModule, module_id)
    if module is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Module not found")
    return module


def create_module(db: Session, module_data: StudyModuleCreate) -> StudyModule:
    exists = db.query(StudyModule).filter(StudyModule.name == module_data.name).first()
    if exists:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Module name already exists")

    module = StudyModule(**module_data.model_dump())
    db.add(module)
    db.commit()
    db.refresh(module)
    return module


def update_module(db: Session, module_id: int, module_data: StudyModuleUpdate) -> StudyModule:
    module = get_module(db, module_id)
    update_data = module_data.model_dump(exclude_unset=True)

    new_name = update_data.get("name")
    if new_name and new_name != module.name:
        exists = db.query(StudyModule).filter(StudyModule.name == new_name).first()
        if exists:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Module name already exists")

    for field, value in update_data.items():
        setattr(module, field, value)

    db.commit()
    db.refresh(module)
    return module


def delete_module(db: Session, module_id: int) -> None:
    module = get_module(db, module_id)
    # Use soft delete so historical sessions keep their module context.
    module.is_active = False
    db.commit()
