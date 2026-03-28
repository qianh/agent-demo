import json
from collections import Counter

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from backend.app.models import Classroom, DiagnosisBatch, FileDiagnosis, Student


def _loads_list(raw: str | None) -> list[str]:
    if not raw:
        return []
    try:
        value = json.loads(raw)
    except json.JSONDecodeError:
        return []
    return [item for item in value if isinstance(item, str)]


def _student_with_relations(session: Session, student_id: int) -> Student:
    statement = (
        select(Student)
        .where(Student.id == student_id)
        .options(
            selectinload(Student.classroom),
            selectinload(Student.files),
            selectinload(Student.batches),
            selectinload(Student.file_diagnoses).selectinload(FileDiagnosis.student_file),
            selectinload(Student.file_diagnoses).selectinload(FileDiagnosis.batch),
        )
    )
    return session.scalars(statement).one()


def _score_from_hits(hits: int) -> int:
    return max(35, 88 - hits * 10)


def _successful_diagnoses(student: Student) -> list[FileDiagnosis]:
    return [diagnosis for diagnosis in student.file_diagnoses if diagnosis.status == "已完成"]


def _derive_scores(student: Student) -> dict[str, int]:
    topic_counts = Counter(
        diagnosis.topic for diagnosis in _successful_diagnoses(student) if diagnosis.topic
    )
    return {
        "concept": _score_from_hits(topic_counts.get("概念辨析", 0)),
        "genetics": _score_from_hits(topic_counts.get("遗传规律", 0)),
        "experiment": _score_from_hits(topic_counts.get("实验分析", 0)),
        "chart": _score_from_hits(topic_counts.get("图表解读", 0)),
    }


def _derive_weak_points(student: Student) -> list[str]:
    weak_points = Counter()
    for diagnosis in _successful_diagnoses(student):
        points = _loads_list(diagnosis.weak_points_json)
        if points:
            for point in points:
                weak_points[point] += 1
        elif diagnosis.topic:
            weak_points[diagnosis.topic] += 1
    return [point for point, _ in weak_points.most_common(4)]


def _derive_frequent_errors(student: Student) -> list[str]:
    error_counts = Counter(
        diagnosis.error_tag for diagnosis in _successful_diagnoses(student) if diagnosis.error_tag
    )
    return [error for error, _ in error_counts.most_common(4)]


def _serialize_file(student_file) -> dict:
    return {
        "id": student_file.id,
        "filename": student_file.filename,
        "mime_type": student_file.mime_type,
        "uploaded_at": student_file.uploaded_at.isoformat() if student_file.uploaded_at else None,
        "last_diagnosed_at": (
            student_file.last_diagnosed_at.isoformat() if student_file.last_diagnosed_at else None
        ),
        "diagnosis_count": student_file.diagnosis_count,
        "latest_status": student_file.latest_status,
        "latest_batch_id": student_file.latest_batch_id,
    }


def _serialize_batch(batch: DiagnosisBatch) -> dict:
    return {
        "id": batch.id,
        "batch_name": batch.batch_name,
        "file_count": batch.file_count,
        "success_count": batch.success_count,
        "failed_count": batch.failed_count,
        "summary": batch.summary,
        "weak_points": _loads_list(batch.weak_points_json),
        "common_errors": _loads_list(batch.common_errors_json),
        "created_at": batch.created_at.isoformat() if batch.created_at else None,
    }


def _serialize_diagnosis(diagnosis: FileDiagnosis) -> dict:
    return {
        "id": diagnosis.id,
        "batch_id": diagnosis.batch_id,
        "batch_name": diagnosis.batch.batch_name if diagnosis.batch else "",
        "student_file_id": diagnosis.student_file_id,
        "filename": diagnosis.student_file.filename if diagnosis.student_file else "",
        "status": diagnosis.status,
        "topic": diagnosis.topic,
        "error_tag": diagnosis.error_tag,
        "mastery": diagnosis.mastery,
        "explanation": diagnosis.explanation,
        "suggestion": diagnosis.suggestion,
        "weak_points": _loads_list(diagnosis.weak_points_json),
        "failure_reason": diagnosis.failure_reason,
        "created_at": diagnosis.created_at.isoformat() if diagnosis.created_at else None,
    }


def get_classroom_summary(session: Session) -> dict | None:
    classroom = session.scalars(select(Classroom).order_by(Classroom.id)).first()
    if classroom is None:
        return None
    return {
        "id": classroom.id,
        "name": classroom.name,
    }


def get_student_detail(session: Session, student_id: int) -> dict:
    student = _student_with_relations(session, student_id)
    weak_points = _derive_weak_points(student)
    frequent_errors = _derive_frequent_errors(student)

    files = sorted(student.files, key=lambda item: item.id, reverse=True)
    batches = sorted(student.batches, key=lambda item: item.id, reverse=True)
    diagnoses = sorted(student.file_diagnoses, key=lambda item: item.id, reverse=True)

    return {
        "id": student.id,
        "name": student.name,
        "class_name": student.classroom.name,
        "usage_count": student.usage_count,
        "last_active_at": student.last_active_at.isoformat() if student.last_active_at else None,
        "weak_points": weak_points,
        "frequent_errors": frequent_errors,
        "scores": _derive_scores(student),
        "files": [_serialize_file(student_file) for student_file in files],
        "batches": [_serialize_batch(batch) for batch in batches[:8]],
        "recent_diagnoses": [_serialize_diagnosis(diagnosis) for diagnosis in diagnoses[:10]],
    }


def get_batch_detail(session: Session, student_id: int, batch_id: int) -> dict:
    batch = session.scalars(
        select(DiagnosisBatch)
        .where(DiagnosisBatch.id == batch_id, DiagnosisBatch.student_id == student_id)
        .options(
            selectinload(DiagnosisBatch.diagnoses).selectinload(FileDiagnosis.student_file),
        )
    ).one()
    diagnoses = sorted(batch.diagnoses, key=lambda item: item.id, reverse=True)
    return {
        **_serialize_batch(batch),
        "diagnoses": [_serialize_diagnosis(diagnosis) for diagnosis in diagnoses],
    }


def get_teacher_overview(session: Session) -> dict:
    students = session.scalars(
        select(Student).options(
            selectinload(Student.classroom),
            selectinload(Student.files),
            selectinload(Student.file_diagnoses).selectinload(FileDiagnosis.student_file),
            selectinload(Student.file_diagnoses).selectinload(FileDiagnosis.batch),
        )
    ).all()

    weak_point_counts = Counter()
    student_cards = []
    for student in students:
        weak_points = _derive_weak_points(student)
        for point in weak_points:
            weak_point_counts[point] += 1
        student_cards.append(
            {
                "id": student.id,
                "name": student.name,
                "class_name": student.classroom.name,
                "file_count": len(student.files),
                "diagnosis_count": len(student.file_diagnoses),
                "usage_count": student.usage_count,
                "last_active_at": student.last_active_at.isoformat() if student.last_active_at else None,
                "weak_points": weak_points,
                "frequent_errors": _derive_frequent_errors(student),
            }
        )

    return {
        "classroom": get_classroom_summary(session),
        "weak_point_counts": [
            {"label": label, "count": count}
            for label, count in weak_point_counts.most_common()
        ],
        "students": student_cards,
    }
