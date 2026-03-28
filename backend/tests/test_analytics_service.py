from pathlib import Path

from sqlalchemy import select

from backend.app.db import create_session_factory, init_database
from backend.app.models import Classroom, DiagnosisBatch, FileDiagnosis, Student, StudentFile
from backend.app.services.analytics import get_student_detail, get_teacher_overview


def test_teacher_overview_aggregates_weak_points_and_errors(tmp_path: Path):
    database_url = f"sqlite:///{tmp_path / 'analytics.db'}"
    init_database(database_url)
    session_factory = create_session_factory(database_url)

    with session_factory() as session:
        classroom = session.scalars(select(Classroom).where(Classroom.name == "默认班级")).one()

        student = Student(name="林知远", classroom_id=classroom.id)
        session.add(student)
        session.flush()
        student_file = StudentFile(
            student_id=student.id,
            filename="paper-1.png",
            mime_type="image/png",
            storage_path="/tmp/paper-1.png",
            diagnosis_count=1,
            latest_status="已诊断",
        )
        session.add(student_file)
        session.flush()
        batch = DiagnosisBatch(
            student_id=student.id,
            batch_name="第一次作业诊断",
            file_count=1,
            success_count=1,
            failed_count=0,
            summary="已汇总本次作业诊断",
            weak_points_json='["遗传规律"]',
            common_errors_json='["遗传推理链断裂"]',
        )
        session.add(batch)
        session.flush()
        session.add(
            FileDiagnosis(
                batch_id=batch.id,
                student_id=student.id,
                student_file_id=student_file.id,
                status="已完成",
                topic="遗传规律",
                error_tag="遗传推理链断裂",
                mastery="薄弱",
                explanation="没有形成稳定推理顺序",
                suggestion="先判断遗传方式",
                weak_points_json='["遗传规律", "系谱分析"]',
                model_name="glm-4.7",
            )
        )
        session.commit()

        overview = get_teacher_overview(session)
        detail = get_student_detail(session, student.id)

    assert overview["weak_point_counts"][0]["label"] == "遗传规律"
    assert overview["weak_point_counts"][0]["count"] == 1
    assert detail["name"] == "林知远"
    assert detail["files"][0]["filename"] == "paper-1.png"
    assert detail["batches"][0]["batch_name"] == "第一次作业诊断"
    assert detail["frequent_errors"][0] == "遗传推理链断裂"
    assert detail["recent_diagnoses"][0]["filename"] == "paper-1.png"
