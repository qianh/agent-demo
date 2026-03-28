from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.models import Classroom


def seed_default_classroom(session: Session, *, classroom_name: str) -> None:
    classroom = session.scalars(select(Classroom).order_by(Classroom.id)).first()
    if classroom is None:
        session.add(Classroom(name=classroom_name))
        session.commit()
