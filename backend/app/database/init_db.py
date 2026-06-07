from sqlalchemy.orm import Session

from app.database.connection import Base, engine
from app.models.module import StudyModule
from app.models.study_event import StudyEvent
from app.models.study_session import StudySession


DEFAULT_MODULES = [
    {"name": "英语", "default_duration_minutes": 60, "color": "#F59E0B", "sort_order": 1},
    {"name": "408", "default_duration_minutes": 60, "color": "#3B82F6", "sort_order": 2},
    {"name": "高数", "default_duration_minutes": 60, "color": "#10B981", "sort_order": 3},
    {"name": "政治", "default_duration_minutes": 60, "color": "#8B5CF6", "sort_order": 4},
]


def create_tables() -> None:
    _ = (StudyModule, StudySession, StudyEvent)
    Base.metadata.create_all(bind=engine)


def init_default_modules(db: Session) -> None:
    for module_data in DEFAULT_MODULES:
        exists = db.query(StudyModule).filter(StudyModule.name == module_data["name"]).first()
        if not exists:
            db.add(StudyModule(**module_data))
    db.commit()


def init_db() -> None:
    create_tables()
    with Session(bind=engine) as db:
        init_default_modules(db)
