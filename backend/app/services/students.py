from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.models import Classroom, Student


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
