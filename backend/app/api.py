from fastapi import APIRouter, File, HTTPException, Request, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import select

from backend.app.db import reset_database
from backend.app.models import ExamPaper
from backend.app.services.analytics import (
    get_batch_detail,
    get_classroom_summary,
    get_student_detail,
    get_teacher_overview,
)
from backend.app.services.exam_generator import ExamConfig, _serialize_paper_detail, serialize_paper_summary
from backend.app.services.files import UploadedFileInput, clear_upload_root, run_diagnosis_batch, store_student_files
from backend.app.services.kb import (
    ChunkingService,
    create_knowledge_base,
    delete_kb_document,
    delete_knowledge_base,
    get_kb_detail,
    list_knowledge_bases,
    upload_kb_document,
)
from backend.app.services.pdf_export import render_paper_html, render_paper_to_pdf
from backend.app.services.students import create_student, delete_student, get_active_student_id, list_students, update_student


router = APIRouter(prefix="/api")


class StudentCreateRequest(BaseModel):
    name: str


class StudentUpdateRequest(BaseModel):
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


@router.patch("/students/{student_id}")
def update_student_endpoint(request: Request, student_id: int, payload: StudentUpdateRequest) -> dict:
    with request.app.state.session_factory() as session:
        from sqlalchemy.exc import NoResultFound
        try:
            return update_student(session, student_id, name=payload.name)
        except NoResultFound as exc:
            raise HTTPException(status_code=404, detail="Student not found") from exc
        except Exception as exc:
            raise HTTPException(status_code=500, detail="Failed to update student") from exc


@router.delete("/students/{student_id}", status_code=204)
def delete_student_endpoint(request: Request, student_id: int) -> None:
    with request.app.state.session_factory() as session:
        from sqlalchemy.exc import NoResultFound
        try:
            delete_student(session, student_id)
        except NoResultFound as exc:
            raise HTTPException(status_code=404, detail="Student not found") from exc
        except Exception as exc:
            raise HTTPException(status_code=500, detail="Failed to delete student") from exc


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


# ── 知识库 API ─────────────────────────────────────────────────────────────────


class KnowledgeBaseCreateRequest(BaseModel):
    name: str
    subject: str = "生物"
    description: str = ""


@router.get("/kb")
def list_kb(request: Request) -> list:
    with request.app.state.session_factory() as session:
        return list_knowledge_bases(session)


@router.post("/kb")
def create_kb(request: Request, payload: KnowledgeBaseCreateRequest) -> dict:
    with request.app.state.session_factory() as session:
        return create_knowledge_base(
            session,
            name=payload.name,
            subject=payload.subject,
            description=payload.description,
        )


@router.get("/kb/{kb_id}")
def kb_detail(request: Request, kb_id: int) -> dict:
    with request.app.state.session_factory() as session:
        try:
            return get_kb_detail(session, kb_id)
        except Exception as exc:
            raise HTTPException(status_code=404, detail="Knowledge base not found") from exc


@router.delete("/kb/{kb_id}")
def remove_kb(request: Request, kb_id: int) -> dict:
    with request.app.state.session_factory() as session:
        try:
            delete_knowledge_base(session, kb_id=kb_id)
            return {"ok": True}
        except Exception as exc:
            raise HTTPException(status_code=404, detail="Knowledge base not found") from exc


@router.post("/kb/{kb_id}/documents")
async def upload_kb_doc(
    request: Request,
    kb_id: int,
    doc_type: str = "textbook",
    file: UploadFile = File(...),
) -> dict:
    content = await file.read()
    with request.app.state.session_factory() as session:
        try:
            return upload_kb_document(
                session,
                kb_id=kb_id,
                doc_type=doc_type,
                filename=file.filename or "unnamed",
                content_type=file.content_type or "application/octet-stream",
                content=content,
                upload_root=request.app.state.upload_root,
                chunking_service=request.app.state.chunking_service,
            )
        except Exception as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.delete("/kb/{kb_id}/documents/{doc_id}")
def remove_kb_doc(request: Request, kb_id: int, doc_id: int) -> dict:
    with request.app.state.session_factory() as session:
        try:
            delete_kb_document(session, kb_id=kb_id, doc_id=doc_id)
            return {"ok": True}
        except Exception as exc:
            raise HTTPException(status_code=404, detail="Document not found") from exc


# ── 试卷 API ──────────────────────────────────────────────────────────────────


class ExamPaperCreateRequest(BaseModel):
    kb_id: int
    title: str
    question_count: int = 20
    ai_ratio: float = 0.6
    generation_mode: str = "mixed"
    difficulty: str = "medium"
    target_student_ids: list[int] = Field(default_factory=list)
    manual_weak_points: list[str] = Field(default_factory=list)


class QuestionPatchRequest(BaseModel):
    stem: str | None = None
    options: list[str] | None = None
    answer: str | None = None
    explanation: str | None = None


class ReorderRequest(BaseModel):
    question_ids: list[int]


@router.post("/exam-papers")
def create_exam_paper(request: Request, payload: ExamPaperCreateRequest) -> dict:
    config = ExamConfig(
        question_count=payload.question_count,
        ai_ratio=payload.ai_ratio,
        generation_mode=payload.generation_mode,
        difficulty=payload.difficulty,
        target_student_ids=payload.target_student_ids,
        manual_weak_points=payload.manual_weak_points,
    )
    with request.app.state.session_factory() as session:
        try:
            return request.app.state.exam_generator.generate_paper(
                session,
                kb_id=payload.kb_id,
                title=payload.title,
                config=config,
            )
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"试卷生成失败：{exc}") from exc


@router.get("/exam-papers")
def list_exam_papers(request: Request, kb_id: int | None = None) -> list:
    with request.app.state.session_factory() as session:
        from sqlalchemy.orm import selectinload

        query = select(ExamPaper).options(selectinload(ExamPaper.questions)).order_by(ExamPaper.id.desc())
        if kb_id is not None:
            query = query.where(ExamPaper.kb_id == kb_id)
        papers = session.scalars(query).all()
        return [serialize_paper_summary(p) for p in papers]


@router.get("/exam-papers/{paper_id}")
def exam_paper_detail(request: Request, paper_id: int) -> dict:
    with request.app.state.session_factory() as session:
        from sqlalchemy.orm import selectinload

        paper = session.scalars(
            select(ExamPaper)
            .where(ExamPaper.id == paper_id)
            .options(selectinload(ExamPaper.questions))
        ).first()
        if paper is None:
            raise HTTPException(status_code=404, detail="Exam paper not found")
        return _serialize_paper_detail(paper)


@router.patch("/exam-papers/{paper_id}/questions/{question_id}")
def patch_question(
    request: Request,
    paper_id: int,
    question_id: int,
    payload: QuestionPatchRequest,
) -> dict:
    with request.app.state.session_factory() as session:
        try:
            return request.app.state.exam_generator.update_question(
                session,
                paper_id=paper_id,
                question_id=question_id,
                stem=payload.stem,
                options=payload.options,
                answer=payload.answer,
                explanation=payload.explanation,
            )
        except Exception as exc:
            raise HTTPException(status_code=404, detail="Question not found") from exc


@router.post("/exam-papers/{paper_id}/questions/reorder")
def reorder_questions(request: Request, paper_id: int, payload: ReorderRequest) -> dict:
    with request.app.state.session_factory() as session:
        try:
            return request.app.state.exam_generator.reorder_questions(
                session,
                paper_id=paper_id,
                question_ids=payload.question_ids,
            )
        except Exception as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/exam-papers/{paper_id}/export/html")
def export_paper_html(request: Request, paper_id: int) -> Response:
    with request.app.state.session_factory() as session:
        from sqlalchemy.orm import selectinload

        paper = session.scalars(
            select(ExamPaper)
            .where(ExamPaper.id == paper_id)
            .options(selectinload(ExamPaper.questions))
        ).first()
        if paper is None:
            raise HTTPException(status_code=404, detail="Exam paper not found")
        detail = _serialize_paper_detail(paper)
        html = render_paper_html(title=detail["title"], questions=detail["questions"])
        return Response(
            content=html,
            media_type="text/html; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="exam_{paper_id}.html"'},
        )


@router.get("/exam-papers/{paper_id}/export/pdf")
def export_paper_pdf(request: Request, paper_id: int) -> Response:
    with request.app.state.session_factory() as session:
        from sqlalchemy.orm import selectinload

        paper = session.scalars(
            select(ExamPaper)
            .where(ExamPaper.id == paper_id)
            .options(selectinload(ExamPaper.questions))
        ).first()
        if paper is None:
            raise HTTPException(status_code=404, detail="Exam paper not found")
        detail = _serialize_paper_detail(paper)
        pdf_bytes = render_paper_to_pdf(title=detail["title"], questions=detail["questions"])
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="exam_{paper_id}.pdf"'},
        )
