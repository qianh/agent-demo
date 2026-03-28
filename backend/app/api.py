from fastapi import APIRouter, File, HTTPException, Request, UploadFile
from pydantic import BaseModel, Field

from backend.app.db import reset_database
from backend.app.services.analytics import (
    get_batch_detail,
    get_classroom_summary,
    get_student_detail,
    get_teacher_overview,
)
from backend.app.services.files import UploadedFileInput, clear_upload_root, run_diagnosis_batch, store_student_files
from backend.app.services.students import create_student, get_active_student_id, list_students


router = APIRouter(prefix="/api")


class StudentCreateRequest(BaseModel):
    name: str


class DiagnosisBatchCreateRequest(BaseModel):
    batch_name: str
    file_ids: list[int] = Field(min_length=1)


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/bootstrap")
def bootstrap(request: Request) -> dict:
    with request.app.state.session_factory() as session:
        active_student_id = get_active_student_id(session)
        return {
            "classroom": get_classroom_summary(session),
            "active_student_id": active_student_id,
            "students": list_students(session),
            "selected_student": (
                get_student_detail(session, active_student_id) if active_student_id is not None else None
            ),
            "teacher_overview": get_teacher_overview(session),
        }


@router.get("/teacher/overview")
def teacher_overview(request: Request) -> dict:
    with request.app.state.session_factory() as session:
        return get_teacher_overview(session)


@router.post("/admin/reset")
def reset_demo(request: Request) -> dict:
    reset_database(request.app.state.database_url)
    clear_upload_root(request.app.state.upload_root)
    with request.app.state.session_factory() as session:
        active_student_id = get_active_student_id(session)
        return {
            "classroom": get_classroom_summary(session),
            "active_student_id": active_student_id,
            "students": list_students(session),
            "selected_student": (
                get_student_detail(session, active_student_id) if active_student_id is not None else None
            ),
            "teacher_overview": get_teacher_overview(session),
        }


@router.get("/students/{student_id}")
def student_detail(request: Request, student_id: int) -> dict:
    with request.app.state.session_factory() as session:
        try:
            return get_student_detail(session, student_id)
        except Exception as exc:
            raise HTTPException(status_code=404, detail="Student not found") from exc


@router.post("/students")
def create_student_endpoint(request: Request, payload: StudentCreateRequest) -> dict:
    with request.app.state.session_factory() as session:
        return create_student(session, name=payload.name)


@router.post("/students/{student_id}/files")
async def upload_student_files(
    request: Request,
    student_id: int,
    files: list[UploadFile] = File(...),
) -> dict:
    uploaded_files = [
        UploadedFileInput(
            filename=file.filename or "unnamed",
            content_type=file.content_type or "application/octet-stream",
            content=await file.read(),
        )
        for file in files
    ]

    with request.app.state.session_factory() as session:
        try:
            return store_student_files(
                session,
                student_id=student_id,
                uploaded_files=uploaded_files,
                upload_root=request.app.state.upload_root,
            )
        except Exception as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/students/{student_id}/diagnosis-batches")
def create_diagnosis_batch(
    request: Request,
    student_id: int,
    payload: DiagnosisBatchCreateRequest,
) -> dict:
    with request.app.state.session_factory() as session:
        try:
            return run_diagnosis_batch(
                session,
                student_id=student_id,
                file_ids=payload.file_ids,
                batch_name=payload.batch_name,
                diagnosis_service=request.app.state.diagnosis_service,
                model_name=request.app.state.model_name,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except Exception as exc:
            raise HTTPException(status_code=500, detail="Diagnosis batch failed") from exc


@router.get("/students/{student_id}/batches/{batch_id}")
def student_batch_detail(request: Request, student_id: int, batch_id: int) -> dict:
    with request.app.state.session_factory() as session:
        try:
            return get_batch_detail(session, student_id, batch_id)
        except Exception as exc:
            raise HTTPException(status_code=404, detail="Batch not found") from exc
