from pathlib import Path

from fastapi.testclient import TestClient

from backend.app.main import create_app
from backend.app.schemas import BatchDiagnosisSummary, FileDiagnosisResult


class FakeDiagnosisService:
    model_name = "glm-4.7"

    def __init__(self):
        self.file_calls = []
        self.batch_calls = []

    def diagnose_file(self, *, file_path: str, filename: str, mime_type: str) -> FileDiagnosisResult:
        self.file_calls.append(
            {
                "file_path": file_path,
                "filename": filename,
                "mime_type": mime_type,
            }
        )
        return FileDiagnosisResult(
            topic="遗传规律",
            error_tag="遗传推理链断裂",
            mastery="待巩固",
            explanation=f"已分析文件：{filename}",
            suggestion="先判断遗传方式，再列关键个体基因型。",
            weak_points=["遗传规律", "系谱分析"],
        )

    def summarize_batch(
        self,
        *,
        student_name: str,
        batch_name: str,
        file_results: list[dict],
    ) -> BatchDiagnosisSummary:
        self.batch_calls.append(
            {
                "student_name": student_name,
                "batch_name": batch_name,
                "file_results": file_results,
            }
        )
        return BatchDiagnosisSummary(
            summary=f"已汇总 {student_name} 的 {batch_name}",
            weak_points=["遗传规律", "系谱分析"],
            common_errors=["遗传推理链断裂"],
        )


def test_api_supports_teacher_student_file_and_batch_flow(tmp_path: Path):
    database_url = f"sqlite:///{tmp_path / 'api.db'}"
    upload_root = tmp_path / "uploads"
    diagnosis_service = FakeDiagnosisService()
    app = create_app(
        database_url=database_url,
        diagnosis_service=diagnosis_service,
        upload_root=str(upload_root),
    )
    client = TestClient(app)

    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    bootstrap = client.get("/api/bootstrap")
    assert bootstrap.status_code == 200
    payload = bootstrap.json()
    assert payload["classroom"]["name"] == "默认班级"
    assert payload["active_student_id"] is None
    assert payload["students"] == []
    assert payload["selected_student"] is None
    assert payload["teacher_overview"]["students"] == []

    create_student = client.post(
        "/api/students",
        json={"name": "林知远"},
    )
    assert create_student.status_code == 200
    created_student = create_student.json()
    assert created_student["name"] == "林知远"
    assert created_student["class_name"] == "默认班级"

    student_detail = client.get(f"/api/students/{created_student['id']}")
    assert student_detail.status_code == 200
    assert student_detail.json()["files"] == []

    upload = client.post(
        f"/api/students/{created_student['id']}/files",
        files=[
            ("files", ("paper-1.png", b"paper-image-1", "image/png")),
            ("files", ("paper-2.jpg", b"paper-image-2", "image/jpeg")),
        ],
    )
    assert upload.status_code == 200
    upload_payload = upload.json()
    assert len(upload_payload["student_detail"]["files"]) == 2
    assert upload_payload["student_detail"]["files"][0]["latest_status"] == "未诊断"
    assert len([path for path in upload_root.rglob("*") if path.is_file()]) == 2

    file_ids = [file["id"] for file in upload_payload["student_detail"]["files"]]
    diagnosis = client.post(
        f"/api/students/{created_student['id']}/diagnosis-batches",
        json={
            "batch_name": "第一次作业诊断",
            "file_ids": file_ids,
        },
    )
    assert diagnosis.status_code == 200
    diagnosis_payload = diagnosis.json()
    assert diagnosis_payload["batch"]["batch_name"] == "第一次作业诊断"
    assert diagnosis_payload["batch"]["file_count"] == 2
    assert diagnosis_payload["batch"]["summary"] == "已汇总 林知远 的 第一次作业诊断"
    assert len(diagnosis_payload["batch"]["diagnoses"]) == 2
    assert diagnosis_payload["student_detail"]["files"][0]["diagnosis_count"] == 1
    assert diagnosis_payload["student_detail"]["files"][0]["latest_status"] == "已诊断"
    assert diagnosis_payload["student_detail"]["frequent_errors"][0] == "遗传推理链断裂"

    batch_id = diagnosis_payload["batch"]["id"]
    batch_detail = client.get(f"/api/students/{created_student['id']}/batches/{batch_id}")
    assert batch_detail.status_code == 200
    assert len(batch_detail.json()["diagnoses"]) == 2

    rediagnose = client.post(
        f"/api/students/{created_student['id']}/diagnosis-batches",
        json={
            "batch_name": "第二次作业诊断",
            "file_ids": [file_ids[0]],
        },
    )
    assert rediagnose.status_code == 200
    assert rediagnose.json()["student_detail"]["files"][0]["diagnosis_count"] == 2
    assert len(rediagnose.json()["student_detail"]["recent_diagnoses"]) == 3
    assert len(diagnosis_service.file_calls) == 3
    assert len(diagnosis_service.batch_calls) == 2

    overview = client.get("/api/teacher/overview")
    assert overview.status_code == 200
    overview_payload = overview.json()
    assert overview_payload["weak_point_counts"][0]["label"] == "遗传规律"
    assert overview_payload["students"][0]["file_count"] == 2
    assert overview_payload["students"][0]["diagnosis_count"] == 3

    reset = client.post("/api/admin/reset")
    assert reset.status_code == 200
    assert reset.json()["active_student_id"] is None
    assert reset.json()["students"] == []
    assert not [path for path in upload_root.rglob("*") if path.is_file()]
