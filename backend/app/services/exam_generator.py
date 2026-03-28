"""试题生成编排器：编排 AI 出题与知识库抽题，组装完整试卷"""

import json
import re
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass, field
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from backend.app.models import DiagnosisBatch, ExamPaper, ExamQuestion, Student
from backend.app.services.analytics import _loads_list
from backend.app.services.question_extractor import ExtractedQuestion, QuestionExtractorService
from backend.app.zhipu_client import build_zhipu_client


AI_QUESTION_SYSTEM_PROMPT = """
你是一名高中生物命题教师。请根据指定的题目分配要求，生成一套高质量的生物试题。
只返回一个 JSON 数组，每个元素包含：
- question_type: 仅可使用 single_choice / multiple_choice / fill_blank / short_answer
- stem: 题干（中文，表述清晰）
- options: 选项数组（单选/多选为 4 个，其他为 []）
- answer: 正确答案
- explanation: 解析（中文）
- topic_tag: 仅可使用 概念辨析 / 遗传规律 / 实验分析 / 图表解读 / 综合诊断
- difficulty: easy / medium / hard
不要输出任何额外说明。
""".strip()


@dataclass
class ExamConfig:
    question_count: int = 20
    ai_ratio: float = 0.6
    generation_mode: str = "mixed"   # mixed | ai_only | extract_only
    difficulty: str = "medium"
    target_student_ids: list[int] = field(default_factory=list)
    manual_weak_points: list[str] = field(default_factory=list)


class AIQuestionService:
    """直接调用 AI 生成新题目"""

    def __init__(self, client=None, model_name: str = "glm-4.7"):
        self.client = client
        self.model_name = model_name

    def generate_questions(
        self,
        *,
        topic_distribution: dict[str, int],
        difficulty: str = "medium",
    ) -> list[ExtractedQuestion]:
        if not topic_distribution or sum(topic_distribution.values()) == 0:
            return []

        client = self.client or build_zhipu_client()
        dist_desc = "、".join(f"{topic} {count} 道" for topic, count in topic_distribution.items())
        raw = client.create_chat_completion(
            model=self.model_name,
            messages=[
                {"role": "system", "content": AI_QUESTION_SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": (
                        f"请按以下分布生成题目，难度为{_difficulty_label(difficulty)}：\n{dist_desc}\n"
                        f"共生成 {sum(topic_distribution.values())} 道题。"
                    ),
                },
            ],
        )
        return _parse_question_array(raw)


class ExamGeneratorService:
    """编排整个试题生成流程"""

    def __init__(
        self,
        ai_question_service: AIQuestionService,
        extractor: QuestionExtractorService,
    ):
        self.ai_svc = ai_question_service
        self.extractor = extractor

    def generate_paper(
        self,
        session: Session,
        *,
        kb_id: int,
        title: str,
        config: ExamConfig,
    ) -> dict:
        # 创建试卷记录（generating 状态）
        paper = ExamPaper(
            kb_id=kb_id,
            title=title,
            generation_mode=config.generation_mode,
            config_json=json.dumps(
                {
                    "question_count": config.question_count,
                    "ai_ratio": config.ai_ratio,
                    "difficulty": config.difficulty,
                    "target_student_ids": config.target_student_ids,
                    "manual_weak_points": config.manual_weak_points,
                },
                ensure_ascii=False,
            ),
            status="generating",
        )
        session.add(paper)
        session.flush()

        try:
            questions = self._run_generation(session, paper=paper, kb_id=kb_id, config=config)
            for idx, q in enumerate(questions):
                session.add(
                    ExamQuestion(
                        paper_id=paper.id,
                        order_index=idx + 1,
                        question_type=q.question_type,
                        source=q.source,
                        chunk_id=q.chunk_id,
                        stem=q.stem,
                        options_json=json.dumps(q.options, ensure_ascii=False),
                        answer=q.answer,
                        explanation=q.explanation,
                        topic_tag=q.topic_tag,
                        difficulty=q.difficulty,
                    )
                )
            paper.status = "ready"
        except Exception as exc:
            paper.status = "failed"
            session.commit()
            raise exc

        session.commit()
        session.refresh(paper)
        return _serialize_paper_detail(paper)

    def update_question(
        self,
        session: Session,
        *,
        paper_id: int,
        question_id: int,
        stem: str | None = None,
        options: list[str] | None = None,
        answer: str | None = None,
        explanation: str | None = None,
    ) -> dict:
        question = session.scalars(
            select(ExamQuestion).where(
                ExamQuestion.id == question_id,
                ExamQuestion.paper_id == paper_id,
            )
        ).one()
        if stem is not None:
            question.stem = stem
        if options is not None:
            question.options_json = json.dumps(options, ensure_ascii=False)
        if answer is not None:
            question.answer = answer
        if explanation is not None:
            question.explanation = explanation
        question.is_modified = True
        question.modified_at = datetime.now(timezone.utc)
        session.commit()
        return _serialize_question(question)

    def reorder_questions(
        self,
        session: Session,
        *,
        paper_id: int,
        question_ids: list[int],
    ) -> dict:
        """按传入的 id 顺序重新设置 order_index"""
        questions = {
            q.id: q
            for q in session.scalars(
                select(ExamQuestion).where(ExamQuestion.paper_id == paper_id)
            ).all()
        }
        for new_idx, qid in enumerate(question_ids, 1):
            if qid in questions:
                questions[qid].order_index = new_idx
        session.commit()

        paper = session.scalars(
            select(ExamPaper)
            .where(ExamPaper.id == paper_id)
            .options(selectinload(ExamPaper.questions))
        ).one()
        return _serialize_paper_detail(paper)

    # ── 私有：生成编排 ────────────────────────────────────────────────────────

    def _run_generation(
        self,
        session: Session,
        *,
        paper: ExamPaper,
        kb_id: int,
        config: ExamConfig,
    ) -> list[ExtractedQuestion]:
        weak_points = _resolve_weak_points(session, config)
        topic_dist = _plan_topic_distribution(weak_points, config.question_count)

        mode = config.generation_mode
        ai_count = (
            config.question_count if mode == "ai_only"
            else (0 if mode == "extract_only"
                  else round(config.question_count * config.ai_ratio))
        )
        extract_count = config.question_count - ai_count

        ai_questions: list[ExtractedQuestion] = []
        extracted: list[ExtractedQuestion] = []

        # 先在主线程从数据库取出 chunk 数据（Session 不能跨线程使用）
        chunk_data: list[dict] = []
        if extract_count > 0:
            chunk_data = self.extractor.fetch_chunks(
                session,
                kb_id=kb_id,
                count=extract_count,
                topic_filter=weak_points,
            )

        # 再并行执行纯 AI 调用（不涉及数据库）
        with ThreadPoolExecutor(max_workers=2) as executor:
            futures = {}
            if ai_count > 0:
                ai_dist = _scale_distribution(topic_dist, ai_count)
                futures["ai"] = executor.submit(
                    self.ai_svc.generate_questions,
                    topic_distribution=ai_dist,
                    difficulty=config.difficulty,
                )
            if chunk_data:
                futures["extract"] = executor.submit(
                    self.extractor.extract_from_chunks,
                    chunk_data,
                    difficulty=config.difficulty,
                )
            for key, future in futures.items():
                try:
                    result = future.result()
                    if key == "ai":
                        ai_questions = result
                    else:
                        extracted = result
                except Exception:
                    pass

        all_questions = _interleave(ai_questions, extracted)
        return all_questions[: config.question_count]


# ── 辅助函数 ──────────────────────────────────────────────────────────────────

TOPIC_LIST = ["概念辨析", "遗传规律", "实验分析", "图表解读", "综合诊断"]


def _resolve_weak_points(session: Session, config: ExamConfig) -> list[str]:
    """合并手动指定薄弱点 + 从学生诊断记录中自动提取的薄弱点"""
    auto: list[str] = []
    if config.target_student_ids:
        from collections import Counter

        counter: Counter = Counter()
        batches = session.scalars(
            select(DiagnosisBatch).where(
                DiagnosisBatch.student_id.in_(config.target_student_ids)
            )
        ).all()
        for batch in batches:
            for point in _loads_list(batch.weak_points_json):
                counter[point] += 1
        auto = [p for p, _ in counter.most_common(5)]

    merged = list(dict.fromkeys(config.manual_weak_points + auto))
    return merged if merged else TOPIC_LIST


def _plan_topic_distribution(weak_points: list[str], total: int) -> dict[str, int]:
    """将 total 道题按薄弱点分配，薄弱点优先多分"""
    if not weak_points:
        weak_points = TOPIC_LIST

    base = total // len(weak_points)
    remainder = total % len(weak_points)
    dist: dict[str, int] = {topic: base for topic in weak_points}
    for i in range(remainder):
        dist[weak_points[i]] += 1
    return dist


def _scale_distribution(dist: dict[str, int], target: int) -> dict[str, int]:
    """将分布按比例缩放到 target 总量"""
    total = sum(dist.values())
    if total == 0:
        return {k: 0 for k in dist}
    scaled = {k: round(v / total * target) for k, v in dist.items()}
    # 修正误差
    diff = target - sum(scaled.values())
    for k in list(scaled.keys())[:abs(diff)]:
        scaled[k] += 1 if diff > 0 else -1
    return scaled


def _interleave(
    ai_questions: list[ExtractedQuestion],
    extracted: list[ExtractedQuestion],
) -> list[ExtractedQuestion]:
    """交叉穿插 AI 题目和抽取题目，避免连续出现同类来源"""
    result: list[ExtractedQuestion] = []
    i, j = 0, 0
    while i < len(ai_questions) and j < len(extracted):
        result.append(ai_questions[i])
        i += 1
        result.append(extracted[j])
        j += 1
    result.extend(ai_questions[i:])
    result.extend(extracted[j:])
    return result


def _parse_question_array(content: str) -> list[ExtractedQuestion]:
    code_fence = re.search(r"```(?:json)?\s*(\[.*?\])\s*```", content, re.S)
    if code_fence:
        raw_json = code_fence.group(1)
    else:
        arr_match = re.search(r"(\[.*\])", content, re.S)
        if not arr_match:
            return []
        raw_json = arr_match.group(1)

    try:
        items = json.loads(raw_json)
    except json.JSONDecodeError:
        return []

    results = []
    for item in items:
        if not isinstance(item, dict):
            continue
        results.append(
            ExtractedQuestion(
                question_type=item.get("question_type", "single_choice"),
                stem=item.get("stem", ""),
                options=item.get("options", []),
                answer=str(item.get("answer", "")),
                explanation=item.get("explanation", ""),
                topic_tag=item.get("topic_tag"),
                difficulty=item.get("difficulty", "medium"),
                source="ai_generated",
            )
        )
    return results


def _difficulty_label(difficulty: str) -> str:
    return {"easy": "简单", "medium": "中等", "hard": "较难"}.get(difficulty, "中等")


def _serialize_question(q: ExamQuestion) -> dict:
    return {
        "id": q.id,
        "paper_id": q.paper_id,
        "order_index": q.order_index,
        "question_type": q.question_type,
        "source": q.source,
        "chunk_id": q.chunk_id,
        "stem": q.stem,
        "options": _loads_list(q.options_json) if q.options_json else [],
        "answer": q.answer,
        "explanation": q.explanation,
        "topic_tag": q.topic_tag,
        "difficulty": q.difficulty,
        "is_modified": q.is_modified,
        "modified_at": q.modified_at.isoformat() if q.modified_at else None,
    }


def _serialize_paper_detail(paper: ExamPaper) -> dict:
    config = {}
    try:
        config = json.loads(paper.config_json or "{}")
    except Exception:
        pass
    return {
        "id": paper.id,
        "kb_id": paper.kb_id,
        "title": paper.title,
        "generation_mode": paper.generation_mode,
        "status": paper.status,
        "config": config,
        "question_count": len(paper.questions),
        "created_at": paper.created_at.isoformat() if paper.created_at else None,
        "questions": [_serialize_question(q) for q in (paper.questions or [])],
    }


def serialize_paper_summary(paper: ExamPaper) -> dict:
    config = {}
    try:
        config = json.loads(paper.config_json or "{}")
    except Exception:
        pass
    return {
        "id": paper.id,
        "kb_id": paper.kb_id,
        "title": paper.title,
        "generation_mode": paper.generation_mode,
        "status": paper.status,
        "config": config,
        "question_count": len(paper.questions) if paper.questions else 0,
        "created_at": paper.created_at.isoformat() if paper.created_at else None,
    }
