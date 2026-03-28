import base64
import json
import re
from pathlib import Path

import fitz

from backend.app.schemas import BatchDiagnosisSummary, FileDiagnosisResult
from backend.app.zhipu_client import build_zhipu_client


FILE_SYSTEM_PROMPT = """
你是一名高中生物教师智能诊断助手。你会接收学生作业、试卷或图片材料，请直接从材料内容判断学生暴露出的学习问题。
不要做 OCR 流程说明，不要解释识别过程，只返回一个 JSON 对象。
JSON 字段必须严格包含：
- topic: 仅可使用 概念辨析 / 遗传规律 / 实验分析 / 图表解读 / 综合诊断
- error_tag: 仅可使用 概念混淆 / 遗传推理链断裂 / 审题遗漏条件 / 术语表达不准 / 图表信息提取偏差
- mastery: 仅可使用 薄弱 / 待巩固 / 良好
- explanation: 中文解释
- suggestion: 中文建议
- weak_points: 数组，列出 1 到 3 个需要加固的知识点
""".strip()

SUMMARY_SYSTEM_PROMPT = """
你是一名高中生物教师智能诊断助手。请根据一批单文件诊断结果，输出一个批次汇总 JSON，不要输出任何额外说明。
JSON 字段必须严格包含：
- summary: 中文总结
- weak_points: 数组，列出 1 到 4 个高频薄弱点
- common_errors: 数组，列出 1 到 4 个高频错因
""".strip()


class DiagnosisService:
    def __init__(self, client=None, model_name: str = "glm-4.7"):
        self.client = client
        self.model_name = model_name

    def diagnose_file(self, *, file_path: str, filename: str, mime_type: str) -> FileDiagnosisResult:
        client = self.client or build_zhipu_client()
        content = client.create_chat_completion(
            model=self.model_name,
            messages=[
                {"role": "system", "content": FILE_SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": self._build_file_message(
                        file_path=file_path,
                        filename=filename,
                        mime_type=mime_type,
                    ),
                },
            ],
        )
        return FileDiagnosisResult.model_validate(self._extract_payload(content))

    def summarize_batch(
        self,
        *,
        student_name: str,
        batch_name: str,
        file_results: list[dict],
    ) -> BatchDiagnosisSummary:
        client = self.client or build_zhipu_client()
        content = client.create_chat_completion(
            model=self.model_name,
            messages=[
                {"role": "system", "content": SUMMARY_SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": (
                        f"学生：{student_name}\n"
                        f"批次：{batch_name}\n"
                        "单文件诊断结果如下：\n"
                        f"{json.dumps(file_results, ensure_ascii=False)}"
                    ),
                },
            ],
        )
        return BatchDiagnosisSummary.model_validate(self._extract_payload(content))

    def _build_file_message(self, *, file_path: str, filename: str, mime_type: str) -> list[dict]:
        path = Path(file_path)
        blocks: list[dict] = [
            {
                "type": "text",
                "text": (
                    f"请分析这份高中生物材料，文件名：{filename}，MIME 类型：{mime_type}。"
                    "请从生物学习角度判断主要薄弱点、错因和补救建议，只输出 JSON。"
                ),
            }
        ]

        if mime_type.startswith("image/"):
            blocks.append(
                {
                    "type": "image_url",
                    "image_url": {"url": self._to_data_url(path.read_bytes(), mime_type)},
                }
            )
            return blocks

        if mime_type == "application/pdf" or path.suffix.lower() == ".pdf":
            pdf = fitz.open(path)
            try:
                for page in pdf[:3]:
                    pixmap = page.get_pixmap(matrix=fitz.Matrix(1.5, 1.5), alpha=False)
                    blocks.append(
                        {
                            "type": "image_url",
                            "image_url": {"url": self._to_data_url(pixmap.tobytes("png"), "image/png")},
                        }
                    )
            finally:
                pdf.close()

            if len(blocks) > 1:
                return blocks

        text = path.read_text(encoding="utf-8")
        blocks.append({"type": "text", "text": text[:12000]})
        return blocks

    @staticmethod
    def _to_data_url(content: bytes, mime_type: str) -> str:
        encoded = base64.b64encode(content).decode("utf-8")
        return f"data:{mime_type};base64,{encoded}"

    @staticmethod
    def _extract_payload(content: str) -> dict:
        code_fence_match = re.search(r"```json\s*(\{.*?\})\s*```", content, re.S)
        if code_fence_match:
            return json.loads(code_fence_match.group(1))

        json_match = re.search(r"(\{.*\})", content, re.S)
        if not json_match:
            raise ValueError("Model output does not contain JSON")

        return json.loads(json_match.group(1))
