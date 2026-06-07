from collections import defaultdict
from datetime import date, datetime, timedelta
from typing import Any

from sqlalchemy.orm import Session

from app.models.study_session import StudySession
from app.services.timer_service import COMPLETED, INTERRUPTED


FINISHED_STATUSES = [COMPLETED, INTERRUPTED]


def _finished_sessions(db: Session) -> list[StudySession]:
    return (
        db.query(StudySession)
        .filter(StudySession.status.in_(FINISHED_STATUSES))
        .order_by(StudySession.start_time.asc(), StudySession.id.asc())
        .all()
    )


def _session_date(session: StudySession) -> date:
    timestamp = session.end_time or session.start_time
    return timestamp.date()


def _target_seconds(session: StudySession) -> int:
    return session.target_duration_minutes * 60


def _empty_period(period: str) -> dict[str, int | str]:
    return {
        "period": period,
        "target_seconds": 0,
        "focus_seconds": 0,
        "session_count": 0,
        "completed_count": 0,
        "interrupted_count": 0,
        "pause_count": 0,
        "pause_seconds": 0,
    }


def _add_session_to_period(record: dict[str, int | str], session: StudySession) -> None:
    record["focus_seconds"] = int(record["focus_seconds"]) + session.focus_duration_seconds
    record["session_count"] = int(record["session_count"]) + 1
    record["pause_count"] = int(record["pause_count"]) + session.pause_count
    record["pause_seconds"] = int(record["pause_seconds"]) + session.pause_duration_seconds
    record["target_seconds"] = int(record["target_seconds"]) + _target_seconds(session)

    if session.status == COMPLETED:
        record["completed_count"] = int(record["completed_count"]) + 1
    elif session.status == INTERRUPTED:
        record["interrupted_count"] = int(record["interrupted_count"]) + 1


def _safe_ratio(numerator: int | float, denominator: int | float) -> float:
    if denominator == 0:
        return 0.0
    return float(numerator) / float(denominator)


def get_summary(db: Session) -> dict[str, int | float]:
    sessions = _finished_sessions(db)
    now = datetime.utcnow()
    today = now.date()
    week_start = today - timedelta(days=today.weekday())
    month_start = today.replace(day=1)
    year_start = today.replace(month=1, day=1)

    total_focus = sum(session.focus_duration_seconds for session in sessions)
    completed_count = sum(1 for session in sessions if session.status == COMPLETED)
    interrupted_count = sum(1 for session in sessions if session.status == INTERRUPTED)
    total_count = len(sessions)
    today_completed = sum(
        1 for session in sessions
        if _session_date(session) == today and session.status == COMPLETED
    )
    total_pause_count = sum(session.pause_count for session in sessions)
    total_pause_seconds = sum(session.pause_duration_seconds for session in sessions)
    average_completion_ratio = _safe_ratio(
        sum(session.completion_ratio for session in sessions), total_count,
    )

    focus_by_date: dict[date, int] = defaultdict(int)
    for session in sessions:
        focus_by_date[_session_date(session)] += session.focus_duration_seconds

    current_streak = 0
    cursor = today
    while focus_by_date.get(cursor, 0) > 0:
        current_streak += 1
        cursor -= timedelta(days=1)

    return {
        "total_focus_seconds": total_focus,
        "today_focus_seconds": sum(
            session.focus_duration_seconds for session in sessions if _session_date(session) == today
        ),
        "week_focus_seconds": sum(
            session.focus_duration_seconds for session in sessions if _session_date(session) >= week_start
        ),
        "month_focus_seconds": sum(
            session.focus_duration_seconds for session in sessions if _session_date(session) >= month_start
        ),
        "year_focus_seconds": sum(
            session.focus_duration_seconds for session in sessions if _session_date(session) >= year_start
        ),
        "total_session_count": total_count,
        "completed_session_count": completed_count,
        "interrupted_session_count": interrupted_count,
        "completion_rate": _safe_ratio(completed_count, total_count),
        "average_completion_ratio": average_completion_ratio,
        "today_completed_count": today_completed,
        "total_pause_count": total_pause_count,
        "total_pause_seconds": total_pause_seconds,
        "effective_learning_days": len([day for day, focus in focus_by_date.items() if focus > 0]),
        "current_streak_days": current_streak,
    }


def get_daily_statistics(
    db: Session,
    days: int = 30,
    start_date: str | None = None,
    end_date: str | None = None,
) -> list[dict[str, int | str]]:
    sessions = _finished_sessions(db)
    today = datetime.utcnow().date()

    if start_date and end_date:
        start = date.fromisoformat(start_date)
        end = date.fromisoformat(end_date)
        if start > end:
            start, end = end, start
        days_count = (end - start).days + 1
        records = {
            (start + timedelta(days=index)).isoformat(): _empty_period(
                (start + timedelta(days=index)).isoformat()
            )
            for index in range(days_count)
        }
    else:
        start = today - timedelta(days=days - 1)
        records = {
            (start + timedelta(days=index)).isoformat(): _empty_period(
                (start + timedelta(days=index)).isoformat()
            )
            for index in range(days)
        }

    for session in sessions:
        session_day = _session_date(session)
        key = session_day.isoformat()
        if key in records:
            _add_session_to_period(records[key], session)

    return list(records.values())


def get_monthly_statistics(db: Session, year: int | None = None) -> list[dict[str, int | str]]:
    sessions = _finished_sessions(db)
    target_year = year or datetime.utcnow().year
    records = {
        f"{target_year}-{month:02d}": _empty_period(f"{target_year}-{month:02d}")
        for month in range(1, 13)
    }

    for session in sessions:
        session_day = _session_date(session)
        if session_day.year != target_year:
            continue
        key = f"{session_day.year}-{session_day.month:02d}"
        _add_session_to_period(records[key], session)

    return list(records.values())


def get_yearly_statistics(
    db: Session,
    start_year: int | None = None,
    end_year: int | None = None,
) -> list[dict[str, int | str]]:
    sessions = _finished_sessions(db)
    current_year = datetime.utcnow().year
    years = [session_year for session_year in (_session_date(session).year for session in sessions)]

    first_year = start_year or (min(years) if years else current_year)
    last_year = end_year or (max(years) if years else current_year)
    if first_year > last_year:
        first_year, last_year = last_year, first_year

    records = {str(year): _empty_period(str(year)) for year in range(first_year, last_year + 1)}

    for session in sessions:
        key = str(_session_date(session).year)
        if key in records:
            _add_session_to_period(records[key], session)

    return list(records.values())


def get_module_statistics(db: Session) -> list[dict[str, Any]]:
    sessions = _finished_sessions(db)
    total_focus = sum(session.focus_duration_seconds for session in sessions)
    grouped: dict[tuple[int | None, str], dict[str, Any]] = {}

    for session in sessions:
        key = (session.module_id, session.module_name_snapshot)
        if key not in grouped:
            grouped[key] = {
                "module_id": session.module_id,
                "module_name": session.module_name_snapshot,
                "focus_seconds": 0,
                "target_seconds": 0,
                "session_count": 0,
                "completed_count": 0,
                "interrupted_count": 0,
                "pause_count": 0,
                "pause_seconds": 0,
            }

        record = grouped[key]
        record["focus_seconds"] += session.focus_duration_seconds
        record["target_seconds"] += _target_seconds(session)
        record["session_count"] += 1
        record["pause_count"] += session.pause_count
        record["pause_seconds"] += session.pause_duration_seconds

        if session.status == COMPLETED:
            record["completed_count"] += 1
        elif session.status == INTERRUPTED:
            record["interrupted_count"] += 1

    results = []
    for record in grouped.values():
        record["completion_rate"] = _safe_ratio(record["completed_count"], record["session_count"])
        record["interruption_rate"] = _safe_ratio(record["interrupted_count"], record["session_count"])
        record["focus_share"] = _safe_ratio(record["focus_seconds"], total_focus)
        results.append(record)

    return sorted(results, key=lambda item: item["focus_seconds"], reverse=True)


def get_interruption_statistics(db: Session, limit: int = 100) -> dict[str, Any]:
    sessions = (
        db.query(StudySession)
        .filter(StudySession.status == INTERRUPTED)
        .order_by(StudySession.end_time.desc(), StudySession.id.desc())
        .limit(limit)
        .all()
    )

    total_focus = sum(session.interrupted_focus_seconds for session in sessions)
    total_unfinished = sum(session.unfinished_seconds for session in sessions)
    total_completion_ratio = sum(session.completion_ratio for session in sessions)
    count = len(sessions)

    return {
        "interrupted_session_count": count,
        "total_interrupted_focus_seconds": total_focus,
        "total_unfinished_seconds": total_unfinished,
        "average_interrupted_focus_seconds": _safe_ratio(total_focus, count),
        "average_unfinished_seconds": _safe_ratio(total_unfinished, count),
        "average_completion_ratio": _safe_ratio(total_completion_ratio, count),
        "records": [
            {
                "session_id": session.id,
                "module_id": session.module_id,
                "module_name": session.module_name_snapshot,
                "task_name": session.task_name,
                "start_time": session.start_time.isoformat(),
                "end_time": session.end_time.isoformat() if session.end_time else None,
                "interrupted_focus_seconds": session.interrupted_focus_seconds,
                "unfinished_seconds": session.unfinished_seconds,
                "completion_ratio": session.completion_ratio,
            }
            for session in sessions
        ],
    }


def get_pause_statistics(db: Session, limit: int = 100) -> dict[str, Any]:
    sessions = (
        db.query(StudySession)
        .filter(StudySession.pause_count > 0)
        .order_by(StudySession.end_time.desc().nullslast(), StudySession.id.desc())
        .limit(limit)
        .all()
    )

    total_pause_count = sum(session.pause_count for session in sessions)
    total_pause_seconds = sum(session.pause_duration_seconds for session in sessions)
    count = len(sessions)

    return {
        "session_with_pause_count": count,
        "total_pause_count": total_pause_count,
        "total_pause_seconds": total_pause_seconds,
        "average_pause_seconds_per_paused_session": _safe_ratio(total_pause_seconds, count),
        "records": [
            {
                "session_id": session.id,
                "module_id": session.module_id,
                "module_name": session.module_name_snapshot,
                "task_name": session.task_name,
                "start_time": session.start_time.isoformat(),
                "end_time": session.end_time.isoformat() if session.end_time else None,
                "status": session.status,
                "pause_count": session.pause_count,
                "pause_seconds": session.pause_duration_seconds,
            }
            for session in sessions
        ],
    }
