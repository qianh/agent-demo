import logging
import os

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

logger = logging.getLogger(__name__)

from backend.app.models import Classroom, DiagnosisBatch, FileDiagnosis, Student, StudentFile


def get_default_classroom(session: Session) -> Classroom:
    return session.scalars(select(Classroom).order_by(Classroom.id)).one()


def create_student(session: Session, *, name: str) -> dict:
    classroom = get_default_classroom(session)
    student = Student(name=name, classroom_id=classroom.id)
    session.add(student)
    session.commit()
    session.refresh(student)
    return {
        "id": student.id,
        "name": student.name,
        "class_name": classroom.name,
        "usage_count": student.usage_count,
        "last_active_at": student.last_active_at.isoformat() if student.last_active_at else None,
    }


def update_student(session: Session, student_id: int, *, name: str) -> dict:
    student = session.scalars(
        select(Student).where(Student.id == student_id).options(selectinload(Student.classroom))
    ).one()
    student.name = name
    session.commit()
    return {
        "id": student.id,
        "name": student.name,
        "class_name": student.classroom.name,
    }


def delete_student(session: Session, student_id: int) -> None:
    student = session.scalars(
        select(Student)
        .where(Student.id == student_id)
        .options(
            selectinload(Student.files),
            selectinload(Student.batches),
            selectinload(Student.file_diagnoses),
        )
    ).one()

    # 收集磁盘文件路径，稍后清理
    file_paths = [f.storage_path for f in student.files]

    # 按依赖顺序删除（FileDiagnosis 引用 batch 和 file，先删）
    for diagnosis in list(student.file_diagnoses):
        session.delete(diagnosis)
    session.flush()

    for batch in list(student.batches):
        session.delete(batch)
    session.flush()

    for student_file in list(student.files):
        session.delete(student_file)
    session.flush()

    session.delete(student)
    session.commit()

    # 清理磁盘文件
    for path in file_paths:
        if path and os.path.exists(path):
            try:
                os.unlink(path)
            except OSError:
                logger.warning("Failed to delete student file from disk: %s", path)


def list_students(session: Session) -> list[dict]:
    students = session.scalars(
        select(Student).join(Classroom).order_by(Student.id)
    ).all()
    return [
        {
            "id": student.id,
            "name": student.name,
            "class_name": student.classroom.name,
            "usage_count": student.usage_count,
            "last_active_at": student.last_active_at.isoformat() if student.last_active_at else None,
        }
        for student in students
    ]


def get_active_student_id(session: Session) -> int | None:
    student = session.scalars(select(Student).order_by(Student.id)).first()
    return student.id if student else None
