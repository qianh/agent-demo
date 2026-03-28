import base64
from pathlib import Path

from backend.app.services.diagnosis import DiagnosisService


class FakeZhipuClient:
    def __init__(self, responses: list[str]):
        self.responses = responses
        self.calls = []

    def create_chat_completion(self, *, messages, model):
        self.calls.append({"messages": messages, "model": model})
        return self.responses.pop(0)


def test_diagnosis_service_sends_image_to_model_and_parses_json(tmp_path: Path):
    image_path = tmp_path / "paper.png"
    image_path.write_bytes(base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7Y6asAAAAASUVORK5CYII="))

    client = FakeZhipuClient(
        [
            """
        {
          "topic": "遗传规律",
          "error_tag": "遗传推理链断裂",
          "mastery": "薄弱",
          "explanation": "学生在系谱分析中没有形成固定推理顺序。",
          "suggestion": "先判断遗传方式，再列关键个体基因型。",
          "weak_points": ["遗传规律", "系谱分析"]
        }
        """
        ]
    )

    service = DiagnosisService(client=client, model_name="glm-4.7")
    result = service.diagnose_file(
        file_path=str(image_path),
        filename="paper.png",
        mime_type="image/png",
    )

    assert result.topic == "遗传规律"
    assert result.error_tag == "遗传推理链断裂"
    content = client.calls[0]["messages"][1]["content"]
    assert any(part["type"] == "image_url" for part in content)
    assert client.calls[0]["model"] == "glm-4.7"


def test_diagnosis_service_summarizes_batch_results():
    client = FakeZhipuClient(
        [
            """```json
        {
          "summary": "该批次主要暴露遗传规律与概念辨析两类问题。",
          "weak_points": ["遗传规律", "概念辨析"],
          "common_errors": ["遗传推理链断裂", "概念混淆"]
        }
        ```"""
        ]
    )

    service = DiagnosisService(client=client, model_name="glm-4.7")
    result = service.summarize_batch(
        student_name="林知远",
        batch_name="第一次作业诊断",
        file_results=[
            {
                "filename": "paper-1.png",
                "topic": "遗传规律",
                "error_tag": "遗传推理链断裂",
                "mastery": "薄弱",
            }
        ],
    )

    assert result.summary.startswith("该批次主要暴露")
    assert result.common_errors[0] == "遗传推理链断裂"
