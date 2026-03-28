"""从知识库 KBChunk 中通过 RAG 检索并改编为结构化题目"""

import json
import math
import re
from dataclasses import dataclass, field

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.models import KBChunk, KBDocument
from backend.app.services.kb import EmbeddingService
from backend.app.zhipu_client import build_zhipu_client


EXTRACT_SYSTEM_PROMPT = """
你是一名高中生物命题教师。请根据提供的知识点内容，改编出一道高质量生物试题。
只返回一个 JSON 对象，字段如下：
- question_type: 仅可使用 single_choice / multiple_choice / fill_blank / short_answer
- stem: 题干（中文，表述清晰）
- options: 选项数组（单选/多选题为 4 个，其他为空数组 []）
- answer: 正确答案（选择题为选项字母，填空/简答为文字）
- explanation: 解析（中文，说明原理）
- topic_tag: 知识点标签（仅可使用 概念辨析 / 遗传规律 / 实验分析 / 图表解读 / 综合诊断）
- difficulty: easy / medium / hard
不要输出任何额外说明。
""".strip()


@dataclass
class ExtractedQuestion:
    question_type: str
    stem: str
    options: list[str]
    answer: str
    explanation: str
    topic_tag: str | None
    difficulty: str
    chunk_id: int | None = None
    source: str = "kb_extracted"


class QuestionExtractorService:
    """
    RAG 出题流程：
      薄弱点文本 → Embedding → 余弦相似度检索 → 最相关 KBChunk → AI 改编题目
    """

    def __init__(
        self,
        client=None,
        model_name: str = "glm-4.7",
        embedding_service: EmbeddingService | None = None,
    ):
        self.client = client
        self.model_name = model_name
        self.embedding_service = embedding_service

    # ── 公开接口 ──────────────────────────────────────────────────────────────

    def fetch_chunks(
        self,
        session: Session,
        *,
        kb_id: int,
        count: int,
        topic_filter: list[str],
    ) -> list[dict]:
        """
        在主线程中完成 DB 查询 + RAG 检索，返回普通 dict 列表（可安全传入子线程）。

        检索策略（优先级从高到低）：
        1. 若有 EmbeddingService：生成查询向量 → 余弦相似度排序 → 取 top-K
        2. 若无向量（Embedding 未配置或 chunk 无向量）：退回 topic_tag 精确过滤
        3. 再不足则随机补充
        """
        all_chunks = self._load_chunks_with_embeddings(session, kb_id=kb_id)
        if not all_chunks:
            return []

        if self.embedding_service and topic_filter:
            selected = self._rag_search(all_chunks, topic_filter=topic_filter, count=count)
        else:
            selected = self._fallback_search(all_chunks, topic_filter=topic_filter, count=count)

        return selected[:count]

    def extract_from_chunks(
        self,
        chunk_data: list[dict],
        *,
        difficulty: str = "medium",
    ) -> list[ExtractedQuestion]:
        """纯 AI 调用，不依赖 Session，可安全在子线程中执行"""
        results = []
        for chunk in chunk_data:
            try:
                results.append(self._chunk_to_question(chunk, difficulty=difficulty))
            except Exception:
                continue
        return results

    def extract_questions(
        self,
        session: Session,
        *,
        kb_id: int,
        count: int,
        topic_filter: list[str],
        difficulty: str = "medium",
    ) -> list[ExtractedQuestion]:
        chunk_data = self.fetch_chunks(session, kb_id=kb_id, count=count, topic_filter=topic_filter)
        return self.extract_from_chunks(chunk_data, difficulty=difficulty)

    # ── RAG 核心：余弦相似度检索 ──────────────────────────────────────────────

    def _rag_search(
        self,
        all_chunks: list[dict],
        *,
        topic_filter: list[str],
        count: int,
    ) -> list[dict]:
        """
        1. 把 topic_filter 拼成查询语句生成 embedding
        2. 对所有有向量的 chunk 计算余弦相似度
        3. 无向量的 chunk 用 topic_tag 匹配打基础分，追加到结果中补位
        """
        query_text = "高中生物知识点：" + "、".join(topic_filter)
        try:
            query_vec = self.embedding_service.embed(query_text)
        except Exception:
            return self._fallback_search(all_chunks, topic_filter=topic_filter, count=count)

        chunks_with_vec = [(c, json.loads(c["embedding_json"])) for c in all_chunks if c.get("embedding_json")]
        chunks_no_vec = [c for c in all_chunks if not c.get("embedding_json")]

        # 有向量的按相似度排序
        scored = sorted(
            chunks_with_vec,
            key=lambda x: _cosine_similarity(query_vec, x[1]),
            reverse=True,
        )
        selected = [c for c, _ in scored[:count]]

        # 不足时用 topic_tag 匹配的无向量 chunk 补位
        if len(selected) < count:
            matched_no_vec = [
                c for c in chunks_no_vec
                if c.get("topic_tag") in topic_filter
            ]
            remaining = [c for c in chunks_no_vec if c not in matched_no_vec]
            import random
            random.shuffle(remaining)
            extra = (matched_no_vec + remaining)[: count - len(selected)]
            selected.extend(extra)

        return selected

    def _fallback_search(
        self,
        all_chunks: list[dict],
        *,
        topic_filter: list[str],
        count: int,
    ) -> list[dict]:
        """无向量时的退回方案：topic_tag 精确匹配 + 随机补充"""
        import random

        matched = [c for c in all_chunks if c.get("topic_tag") in topic_filter]
        unmatched = [c for c in all_chunks if c not in matched]
        random.shuffle(matched)
        random.shuffle(unmatched)
        return (matched + unmatched)[:count]

    # ── DB 查询 ───────────────────────────────────────────────────────────────

    @staticmethod
    def _load_chunks_with_embeddings(session: Session, *, kb_id: int) -> list[dict]:
        """加载知识库下所有 ready 状态 chunk，包含 embedding_json"""
        chunks = session.scalars(
            select(KBChunk)
            .join(KBDocument, KBChunk.document_id == KBDocument.id)
            .where(KBDocument.kb_id == kb_id, KBDocument.process_status == "ready")
        ).all()
        return [
            {
                "id": c.id,
                "content": c.content,
                "topic_tag": c.topic_tag,
                "embedding_json": c.embedding_json,
            }
            for c in chunks
        ]

    # ── AI 改编出题 ───────────────────────────────────────────────────────────

    def _chunk_to_question(self, chunk: dict, *, difficulty: str) -> ExtractedQuestion:
        client = self.client or build_zhipu_client()
        raw = client.create_chat_completion(
            model=self.model_name,
            messages=[
                {"role": "system", "content": EXTRACT_SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": (
                        f"请根据以下知识点内容出一道{_difficulty_label(difficulty)}题目：\n\n{chunk['content']}"
                    ),
                },
            ],
        )
        try:
            payload = _extract_json(raw)
        except Exception:
            payload = {}
        return ExtractedQuestion(
            question_type=payload.get("question_type", "single_choice"),
            stem=payload.get("stem", ""),
            options=payload.get("options", []),
            answer=str(payload.get("answer", "")),
            explanation=payload.get("explanation", ""),
            topic_tag=payload.get("topic_tag") or chunk.get("topic_tag"),
            difficulty=payload.get("difficulty", difficulty),
            chunk_id=chunk.get("id"),
            source="kb_extracted",
        )


# ── 工具函数 ──────────────────────────────────────────────────────────────────

def _cosine_similarity(a: list[float], b: list[float]) -> float:
    """纯 Python 余弦相似度，无需 numpy"""
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(x * x for x in b))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)


def _difficulty_label(difficulty: str) -> str:
    return {"easy": "简单", "medium": "中等", "hard": "较难"}.get(difficulty, "中等")


def _extract_json(content: str) -> dict:
    fence = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", content, re.S)
    if fence:
        return json.loads(fence.group(1))
    obj = re.search(r"(\{.*\})", content, re.S)
    if not obj:
        raise ValueError("Model output does not contain JSON")
    return json.loads(obj.group(1))
