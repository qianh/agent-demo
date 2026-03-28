from pathlib import Path

from fastapi import FastAPI

from backend.app.api import router
from backend.app.config import get_settings
from backend.app.db import create_session_factory, init_database
from backend.app.services.diagnosis import DiagnosisService
from backend.app.services.exam_generator import AIQuestionService, ExamGeneratorService
from backend.app.services.kb import ChunkingService, EmbeddingService
from backend.app.services.question_extractor import QuestionExtractorService


def create_app(*, database_url: str | None = None, diagnosis_service=None, upload_root: str | None = None) -> FastAPI:
    settings = get_settings()
    resolved_database_url = database_url or settings.database_url
    resolved_upload_root = upload_root or settings.upload_root

    init_database(resolved_database_url)
    session_factory = create_session_factory(resolved_database_url)
    resolved_diagnosis_service = diagnosis_service or DiagnosisService(
        model_name=settings.bigmodel_model
    )
    Path(resolved_upload_root).mkdir(parents=True, exist_ok=True)

    # RAG Embedding 服务
    embedding_service = EmbeddingService(
        model_name=settings.bigmodel_embedding_model,
        dimensions=settings.bigmodel_embedding_dimensions,
    )

    # 知识库分块服务：视觉模型理解文件 + Embedding 向量化
    chunking_service = ChunkingService(
        chat_model=settings.bigmodel_model,
        vision_model=settings.bigmodel_vision_model,
        embedding_service=embedding_service,
    )

    # 试题生成服务
    ai_question_service = AIQuestionService(model_name=settings.bigmodel_model)
    extractor_service = QuestionExtractorService(
        model_name=settings.bigmodel_model,
        embedding_service=embedding_service,
    )
    exam_generator = ExamGeneratorService(
        ai_question_service=ai_question_service,
        extractor=extractor_service,
    )

    app = FastAPI(title="Biology Learning Diagnosis Backend")
    app.state.session_factory = session_factory
    app.state.diagnosis_service = resolved_diagnosis_service
    app.state.model_name = getattr(resolved_diagnosis_service, "model_name", settings.bigmodel_model)
    app.state.database_url = resolved_database_url
    app.state.upload_root = resolved_upload_root
    app.state.chunking_service = chunking_service
    app.state.embedding_service = embedding_service
    app.state.exam_generator = exam_generator
    app.include_router(router)
    return app


app = create_app()
