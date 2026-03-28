import json
import shutil
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from backend.app.models import DiagnosisBatch, FileDiagnosis, Student, StudentFile
from backend.app.services.analytics import get_batch_detail, get_student_detail, get_teacher_overview


@dataclass
class UploadedFileInput:
    filename: str
    content_type: str
    content: bytes


def clear_upload_root(upload_root: str) -> None:
    path = Path(upload_root)
    if path.exists():
        shutil.rmtree(path)
    path.mkdir(parents=True, exist_ok=True)


def store_student_files(
    session: Session,
    *,
    student_id: int,
    uploaded_files: list[UploadedFileInput],
    upload_root: str,
) -> dict:
    student = session.scalars(select(Student).where(Student.id == student_id)).one()
    target_dir = Path(upload_root) / str(student.id)
    target_dir.mkdir(parents=True, exist_ok=True)

    now = datetime.now(timezone.utc)
    student.last_active_at = now

    for upload in uploaded_files:
        safe_filename = Path(upload.filename or "unnamed").name
        stored_name = f"{uuid4().hex}_{safe_filename}"
        stored_path = target_dir / stored_name
        stored_path.write_bytes(upload.content)

        session.add(
            StudentFile(
                student_id=student.id,
                filename=safe_filename,
                mime_type=upload.content_type or "application/octet-stream",
                storage_path=str(stored_path),
                latest_status="未诊断",
            )
        )

    session.commit()
    return {
        "student_detail": get_student_detail(session, student.id),
        "teacher_overview": get_teacher_overview(session),
    }


def run_diagnosis_batch(
    session: Session,
    *,
    student_id: int,
    file_ids: list[int],
    batch_name: str,
    diagnosis_service,
    model_name: str,
) -> dict:
    student = session.scalars(
        select(Student)
        .where(Student.id == student_id)
        .options(selectinload(Student.files))
    ).one()

    student_files = session.scalars(
        select(StudentFile)
        .where(StudentFile.student_id == student_id, StudentFile.id.in_(file_ids))
        .order_by(StudentFile.id)
    ).all()
    if len(student_files) != len(file_ids):
        raise ValueError("One or more files do not belong to the selected student")

    batch = DiagnosisBatch(
        student_id=student.id,
        batch_name=batch_name,
        file_count=len(student_files),
        success_count=0,
        failed_count=0,
        summary="",
        weak_points_json="[]",
        common_errors_json="[]",
    )
    session.add(batch)
    session.flush()

    now = datetime.now(timezone.utc)
    student.last_active_at = now
    successful_results: list[dict] = []

    for student_file in student_files:
        student_file.diagnosis_count += 1
        student_file.last_diagnosed_at = now
        student_file.latest_batch_id = batch.id
        student.usage_count += 1

        try:
            diagnosis = diagnosis_service.diagnose_file(
                file_path=student_file.storage_path,
                filename=student_file.filename,
                mime_type=student_file.mime_type,
            )
            student_file.latest_status = "已诊断"
            batch.success_count += 1
            session.add(
                FileDiagnosis(
                    batch_id=batch.id,
                    student_id=student.id,
                    student_file_id=student_file.id,
                    status="已完成",
                    topic=diagnosis.topic,
                    error_tag=diagnosis.error_tag,
                    mastery=diagnosis.mastery,
                    explanation=diagnosis.explanation,
                    suggestion=diagnosis.suggestion,
                    weak_points_json=json.dumps(diagnosis.weak_points, ensure_ascii=False),
                    model_name=model_name,
                )
            )
            successful_results.append(
                {
                    "filename": student_file.filename,
                    "topic": diagnosis.topic,
                    "error_tag": diagnosis.error_tag,
                    "mastery": diagnosis.mastery,
                    "weak_points": diagnosis.weak_points,
                }
            )
        except Exception as exc:
            student_file.latest_status = "诊断失败"
            batch.failed_count += 1
            session.add(
                FileDiagnosis(
                    batch_id=batch.id,
                    student_id=student.id,
                    student_file_id=student_file.id,
                    status="失败",
                    failure_reason=str(exc),
                    model_name=model_name,
                )
            )

    if successful_results:
        summary = diagnosis_service.summarize_batch(
            student_name=student.name,
            batch_name=batch_name,
            file_results=successful_results,
        )
        batch.summary = summary.summary
        batch.weak_points_json = json.dumps(summary.weak_points, ensure_ascii=False)
        batch.common_errors_json = json.dumps(summary.common_errors, ensure_ascii=False)
    else:
        batch.summary = "本批次文件诊断全部失败。"

    session.commit()
    return {
        "batch": get_batch_detail(session, student.id, batch.id),
        "student_detail": get_student_detail(session, student.id),
        "teacher_overview": get_teacher_overview(session),
    }
