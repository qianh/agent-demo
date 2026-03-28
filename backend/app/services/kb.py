"""知识库管理服务：CRUD、文档上传、视觉模型理解、AI 分块、Embedding 向量化"""

import base64
import json
import re
from dataclasses import dataclass
from pathlib import Path
from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from backend.app.models import KBChunk, KBDocument, KnowledgeBase
from backend.app.zhipu_client import ZhipuChatClient, build_zhipu_client


# ── Prompt ────────────────────────────────────────────────────────────────────

VISION_EXTRACT_PROMPT = """
你是一名高中生物教师助手。请仔细阅读这份生物学习材料（可能是教材、习题或笔记），
完整提取其中的所有知识点、概念解释、题目内容及答案。
输出格式：纯文本，保留原始结构，不要添加额外说明。
""".strip()

CHUNK_SYSTEM_PROMPT = """
你是一名高中生物教师助手。请将以下文本切分为独立的知识点片段，每段对应一个具体的生物学知识点或题目。
对每个片段，判断它属于哪个主题（仅可使用：概念辨析 / 遗传规律 / 实验分析 / 图表解读 / 综合诊断）。
只返回一个 JSON 数组，每个元素包含：
- content: 知识点原文内容（保持完整，不要省略）
- topic_tag: 主题标签
不要输出任何额外说明。
""".strip()


# ── 数据类 ────────────────────────────────────────────────────────────────────

@dataclass
class ChunkResult:
    content: str
    topic_tag: str | None
    embedding: list[float] | None = None


# ── EmbeddingService ──────────────────────────────────────────────────────────

class EmbeddingService:
    """调用 embedding-3 为文本生成向量，用于 RAG 检索"""

    def __init__(self, client: ZhipuChatClient | None = None, model_name: str = "embedding-3", dimensions: int = 512):
        self.client = client
        self.model_name = model_name
        self.dimensions = dimensions

    def embed(self, text: str) -> list[float]:
        client = self.client or build_zhipu_client()
        return client.create_embedding(
            text=text[:8000],  # embedding-3 最大输入限制
            model=self.model_name,
            dimensions=self.dimensions,
        )

    def embed_batch(self, texts: list[str]) -> list[list[float]]:
        """逐条生成（embedding-3 不支持批量），失败单条返回空列表"""
        results = []
        for text in texts:
            try:
                results.append(self.embed(text))
            except Exception:
                results.append([])
        return results


# ── ChunkingService ───────────────────────────────────────────────────────────

class ChunkingService:
    """
    文档处理管道：
      图片/PDF → 视觉模型提取文本 → AI 分块打标 → Embedding 向量化
      文本文件 → 直接读取          → AI 分块打标 → Embedding 向量化
    """

    def __init__(
        self,
        client: ZhipuChatClient | None = None,
        chat_model: str = "glm-4.7",
        vision_model: str = "glm-4v-plus",
        embedding_service: EmbeddingService | None = None,
    ):
        self.client = client
        self.chat_model = chat_model
        self.vision_model = vision_model
        self.embedding_service = embedding_service  # 可选，若为 None 则不生成向量

    def process_document(self, path: Path, mime_type: str) -> list[ChunkResult]:
        """完整管道：文件 → 文本提取 → 分块 → Embedding"""
        text = self._extract_text_via_vision(path, mime_type)
        if not text.strip():
            return []
        chunks = self._chunk_text(text)
        if self.embedding_service:
            self._attach_embeddings(chunks)
        return chunks

    # ── 第一步：视觉模型提取文本 ──────────────────────────────────────────────

    def _extract_text_via_vision(self, path: Path, mime_type: str) -> str:
        """
        图片/PDF → 调用视觉模型（glm-4v-plus）理解内容并返回文本描述
        纯文本文件 → 直接读取
        """
        if mime_type.startswith("text/") or path.suffix.lower() in (".txt", ".md"):
            try:
                return path.read_text(encoding="utf-8")
            except Exception:
                return ""

        if mime_type.startswith("image/"):
            return self._vision_understand([path.read_bytes()], mime_type)

        if mime_type == "application/pdf" or path.suffix.lower() == ".pdf":
            page_images = self._pdf_to_images(path)
            if page_images:
                return self._vision_understand(page_images, "image/png")
            # PDF 无法转图片时退回文本提取
            return self._extract_pdf_text_fallback(path)

        return ""

    def _vision_understand(self, image_bytes_list: list[bytes], mime_type: str) -> str:
        """将一组图片传给视觉模型，返回提取的文本内容"""
        client = self.client or build_zhipu_client()
        content_blocks: list[dict] = [
            {"type": "text", "text": VISION_EXTRACT_PROMPT}
        ]
        for img_bytes in image_bytes_list[:6]:  # 最多 6 张，避免超 token
            data_url = f"data:{mime_type};base64,{base64.b64encode(img_bytes).decode()}"
            content_blocks.append({"type": "image_url", "image_url": {"url": data_url}})

        return client.create_chat_completion(
            model=self.vision_model,
            messages=[{"role": "user", "content": content_blocks}],
        )

    @staticmethod
    def _pdf_to_images(path: Path) -> list[bytes]:
        try:
            import fitz
            pdf = fitz.open(path)
            images = []
            try:
                for page in pdf:
                    pixmap = page.get_pixmap(matrix=fitz.Matrix(1.5, 1.5), alpha=False)
                    images.append(pixmap.tobytes("png"))
            finally:
                pdf.close()
            return images
        except Exception:
            return []

    @staticmethod
    def _extract_pdf_text_fallback(path: Path) -> str:
        try:
            import fitz
            pdf = fitz.open(path)
            pages = []
            try:
                for page in pdf:
                    pages.append(page.get_text())
            finally:
                pdf.close()
            return "\n".join(pages)
        except Exception:
            return ""

    # ── 第二步：AI 分块打标 ───────────────────────────────────────────────────

    def _chunk_text(self, text: str, max_chars: int = 10000) -> list[ChunkResult]:
        client = self.client or build_zhipu_client()
        truncated = text[:max_chars]
        raw = client.create_chat_completion(
            model=self.chat_model,
            messages=[
                {"role": "system", "content": CHUNK_SYSTEM_PROMPT},
                {"role": "user", "content": f"请对以下文本进行分块：\n\n{truncated}"},
            ],
        )
        return self._parse_chunks(raw)

    @staticmethod
    def _parse_chunks(content: str) -> list[ChunkResult]:
        fence = re.search(r"```(?:json)?\s*(\[.*?\])\s*```", content, re.S)
        raw_json = fence.group(1) if fence else None
        if not raw_json:
            arr = re.search(r"(\[.*\])", content, re.S)
            raw_json = arr.group(1) if arr else None
        if not raw_json:
            return []
        try:
            items = json.loads(raw_json)
        except json.JSONDecodeError:
            return []
        return [
            ChunkResult(content=str(item["content"]), topic_tag=item.get("topic_tag"))
            for item in items
            if isinstance(item, dict) and "content" in item
        ]

    # ── 第三步：Embedding 向量化 ──────────────────────────────────────────────

    def _attach_embeddings(self, chunks: list[ChunkResult]) -> None:
        """为每个 chunk 生成并挂载 embedding，失败则保持 None"""
        if not self.embedding_service:
            return
        texts = [c.content for c in chunks]
        vectors = self.embedding_service.embed_batch(texts)
        for chunk, vec in zip(chunks, vectors):
            chunk.embedding = vec if vec else None


# ── 知识库 CRUD ───────────────────────────────────────────────────────────────

def create_knowledge_base(
    session: Session,
    *,
    name: str,
    subject: str = "生物",
    description: str = "",
) -> dict:
    kb = KnowledgeBase(name=name, subject=subject, description=description)
    session.add(kb)
    session.commit()
    session.refresh(kb)
    return _serialize_kb(kb)


def list_knowledge_bases(session: Session) -> list[dict]:
    kbs = session.scalars(
        select(KnowledgeBase)
        .options(selectinload(KnowledgeBase.documents))
        .order_by(KnowledgeBase.id.desc())
    ).all()
    return [_serialize_kb(kb) for kb in kbs]


def get_kb_detail(session: Session, kb_id: int) -> dict:
    kb = session.scalars(
        select(KnowledgeBase)
        .where(KnowledgeBase.id == kb_id)
        .options(
            selectinload(KnowledgeBase.documents).selectinload(KBDocument.chunks)
        )
    ).one()
    return _serialize_kb_detail(kb)


def upload_kb_document(
    session: Session,
    *,
    kb_id: int,
    doc_type: str,
    filename: str,
    content_type: str,
    content: bytes,
    upload_root: str,
    chunking_service: ChunkingService,
) -> dict:
    """保存文档 → 视觉模型提取文本 → AI 分块 → Embedding 存储"""
    kb = session.scalars(select(KnowledgeBase).where(KnowledgeBase.id == kb_id)).one()

    target_dir = Path(upload_root) / "kb" / str(kb.id)
    target_dir.mkdir(parents=True, exist_ok=True)
    safe_name = Path(filename).name
    stored_path = target_dir / f"{uuid4().hex}_{safe_name}"
    stored_path.write_bytes(content)

    doc = KBDocument(
        kb_id=kb.id,
        doc_type=doc_type,
        filename=safe_name,
        mime_type=content_type,
        storage_path=str(stored_path),
        process_status="processing",
    )
    session.add(doc)
    session.flush()

    try:
        chunk_results = chunking_service.process_document(stored_path, content_type)
        for idx, chunk in enumerate(chunk_results):
            session.add(
                KBChunk(
                    document_id=doc.id,
                    chunk_index=idx,
                    content=chunk.content,
                    topic_tag=chunk.topic_tag,
                    embedding_json=(
                        json.dumps(chunk.embedding) if chunk.embedding else None
                    ),
                )
            )
        doc.chunk_count = len(chunk_results)
        doc.process_status = "ready"
    except Exception:
        doc.process_status = "failed"

    session.commit()
    return _serialize_document(doc)


def delete_kb_document(session: Session, *, kb_id: int, doc_id: int) -> None:
    doc = session.scalars(
        select(KBDocument).where(KBDocument.id == doc_id, KBDocument.kb_id == kb_id)
    ).one()
    try:
        Path(doc.storage_path).unlink(missing_ok=True)
    except Exception:
        pass
    session.delete(doc)
    session.commit()


def delete_knowledge_base(session: Session, *, kb_id: int) -> None:
    kb = session.scalars(
        select(KnowledgeBase)
        .where(KnowledgeBase.id == kb_id)
        .options(selectinload(KnowledgeBase.documents))
    ).one()
    for doc in kb.documents:
        try:
            Path(doc.storage_path).unlink(missing_ok=True)
        except Exception:
            pass
    session.delete(kb)
    session.commit()


# ── 序列化辅助 ────────────────────────────────────────────────────────────────

def _serialize_kb(kb: KnowledgeBase) -> dict:
    return {
        "id": kb.id,
        "name": kb.name,
        "subject": kb.subject,
        "description": kb.description,
        "document_count": len(kb.documents) if kb.documents is not None else 0,
        "created_at": kb.created_at.isoformat() if kb.created_at else None,
    }


def _serialize_kb_detail(kb: KnowledgeBase) -> dict:
    return {
        **_serialize_kb(kb),
        "documents": [_serialize_document(doc) for doc in (kb.documents or [])],
    }


def _serialize_document(doc: KBDocument) -> dict:
    return {
        "id": doc.id,
        "kb_id": doc.kb_id,
        "doc_type": doc.doc_type,
        "filename": doc.filename,
        "mime_type": doc.mime_type,
        "process_status": doc.process_status,
        "chunk_count": doc.chunk_count,
        "uploaded_at": doc.uploaded_at.isoformat() if doc.uploaded_at else None,
    }
