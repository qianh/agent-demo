from pathlib import Path

from fastapi import FastAPI

from backend.app.api import router
from backend.app.config import get_settings
from backend.app.db import create_session_factory, init_database
from backend.app.services.diagnosis import DiagnosisService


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

    app = FastAPI(title="Biology Learning Diagnosis Backend")
    app.state.session_factory = session_factory
    app.state.diagnosis_service = resolved_diagnosis_service
    app.state.model_name = getattr(resolved_diagnosis_service, "model_name", settings.bigmodel_model)
    app.state.database_url = resolved_database_url
    app.state.upload_root = resolved_upload_root
    app.include_router(router)
    return app


app = create_app()
