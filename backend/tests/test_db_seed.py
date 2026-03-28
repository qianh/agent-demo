from pathlib import Path

from sqlalchemy import select

from backend.app.db import create_session_factory, init_database
from backend.app.models import Classroom, Student


def test_init_database_creates_tables_and_starts_empty(tmp_path: Path):
    database_url = f"sqlite:///{tmp_path / 'biology.db'}"

    init_database(database_url)
    session_factory = create_session_factory(database_url)

    with session_factory() as session:
        classrooms = session.scalars(select(Classroom)).all()
        students = session.scalars(select(Student)).all()

    assert len(classrooms) == 1
    assert classrooms[0].name == "默认班级"
    assert students == []
