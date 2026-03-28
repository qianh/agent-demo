from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class Classroom(Base):
    __tablename__ = "classrooms"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(80), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    students: Mapped[list["Student"]] = relationship(back_populates="classroom")


class Student(Base):
    __tablename__ = "students"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    classroom_id: Mapped[int] = mapped_column(ForeignKey("classrooms.id"))
    name: Mapped[str] = mapped_column(String(80))
    usage_count: Mapped[int] = mapped_column(Integer, default=0)
    last_active_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    classroom: Mapped["Classroom"] = relationship(back_populates="students")
    files: Mapped[list["StudentFile"]] = relationship(back_populates="student")
    batches: Mapped[list["DiagnosisBatch"]] = relationship(back_populates="student")
    file_diagnoses: Mapped[list["FileDiagnosis"]] = relationship(back_populates="student")


class StudentFile(Base):
    __tablename__ = "student_files"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id"))
    filename: Mapped[str] = mapped_column(String(255))
    mime_type: Mapped[str] = mapped_column(String(120))
    storage_path: Mapped[str] = mapped_column(Text())
    uploaded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    last_diagnosed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    diagnosis_count: Mapped[int] = mapped_column(Integer, default=0)
    latest_status: Mapped[str] = mapped_column(String(24), default="未诊断")
    latest_batch_id: Mapped[int | None] = mapped_column(Integer, nullable=True)

    student: Mapped["Student"] = relationship(back_populates="files")
    diagnoses: Mapped[list["FileDiagnosis"]] = relationship(back_populates="student_file")


class DiagnosisBatch(Base):
    __tablename__ = "diagnosis_batches"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id"))
    batch_name: Mapped[str] = mapped_column(String(120))
    file_count: Mapped[int] = mapped_column(Integer, default=0)
    success_count: Mapped[int] = mapped_column(Integer, default=0)
    failed_count: Mapped[int] = mapped_column(Integer, default=0)
    summary: Mapped[str] = mapped_column(Text(), default="")
    weak_points_json: Mapped[str] = mapped_column(Text(), default="[]")
    common_errors_json: Mapped[str] = mapped_column(Text(), default="[]")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    student: Mapped["Student"] = relationship(back_populates="batches")
    diagnoses: Mapped[list["FileDiagnosis"]] = relationship(back_populates="batch")


class FileDiagnosis(Base):
    __tablename__ = "file_diagnoses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    batch_id: Mapped[int] = mapped_column(ForeignKey("diagnosis_batches.id"))
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id"))
    student_file_id: Mapped[int] = mapped_column(ForeignKey("student_files.id"))
    status: Mapped[str] = mapped_column(String(24), default="已完成")
    topic: Mapped[str | None] = mapped_column(String(80), nullable=True)
    error_tag: Mapped[str | None] = mapped_column(String(80), nullable=True)
    mastery: Mapped[str | None] = mapped_column(String(24), nullable=True)
    explanation: Mapped[str | None] = mapped_column(Text(), nullable=True)
    suggestion: Mapped[str | None] = mapped_column(Text(), nullable=True)
    weak_points_json: Mapped[str] = mapped_column(Text(), default="[]")
    failure_reason: Mapped[str | None] = mapped_column(Text(), nullable=True)
    model_name: Mapped[str] = mapped_column(String(80))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    batch: Mapped["DiagnosisBatch"] = relationship(back_populates="diagnoses")
    student: Mapped["Student"] = relationship(back_populates="file_diagnoses")
    student_file: Mapped["StudentFile"] = relationship(back_populates="diagnoses")


# ── 知识库相关模型 ─────────────────────────────────────────────────────────────


class KnowledgeBase(Base):
    """知识库，按课程分类（如高中生物必修一）"""

    __tablename__ = "knowledge_bases"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(120))
    subject: Mapped[str] = mapped_column(String(80), default="生物")
    description: Mapped[str] = mapped_column(Text(), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    documents: Mapped[list["KBDocument"]] = relationship(back_populates="kb", cascade="all, delete-orphan")
    exam_papers: Mapped[list["ExamPaper"]] = relationship(back_populates="kb")


class KBDocument(Base):
    """知识库文档，支持三种类型：教材 / 习题库 / 备课笔记"""

    __tablename__ = "kb_documents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    kb_id: Mapped[int] = mapped_column(ForeignKey("knowledge_bases.id"))
    # textbook=教材  exercise=习题库  note=备课笔记
    doc_type: Mapped[str] = mapped_column(String(24))
    filename: Mapped[str] = mapped_column(String(255))
    mime_type: Mapped[str] = mapped_column(String(120))
    storage_path: Mapped[str] = mapped_column(Text())
    # pending | processing | ready | failed
    process_status: Mapped[str] = mapped_column(String(24), default="pending")
    chunk_count: Mapped[int] = mapped_column(Integer, default=0)
    uploaded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    kb: Mapped["KnowledgeBase"] = relationship(back_populates="documents")
    chunks: Mapped[list["KBChunk"]] = relationship(back_populates="document", cascade="all, delete-orphan")


class KBChunk(Base):
    """知识点分块，支持 RAG 向量检索"""

    __tablename__ = "kb_chunks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    document_id: Mapped[int] = mapped_column(ForeignKey("kb_documents.id"))
    chunk_index: Mapped[int] = mapped_column(Integer)
    content: Mapped[str] = mapped_column(Text())
    # 与 FileDiagnosis.topic 同一枚举：概念辨析 / 遗传规律 / 实验分析 / 图表解读 / 综合诊断
    topic_tag: Mapped[str | None] = mapped_column(String(80), nullable=True)
    # RAG 向量（embedding-3 生成，JSON 数组存储）
    embedding_json: Mapped[str | None] = mapped_column(Text(), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    document: Mapped["KBDocument"] = relationship(back_populates="chunks")


# ── 试卷相关模型 ───────────────────────────────────────────────────────────────


class ExamPaper(Base):
    """生成的试卷"""

    __tablename__ = "exam_papers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    kb_id: Mapped[int] = mapped_column(ForeignKey("knowledge_bases.id"))
    title: Mapped[str] = mapped_column(String(200))
    # mixed | ai_only | extract_only
    generation_mode: Mapped[str] = mapped_column(String(24), default="mixed")
    # 生成配置快照（JSON）
    config_json: Mapped[str] = mapped_column(Text(), default="{}")
    # generating | ready | failed
    status: Mapped[str] = mapped_column(String(24), default="generating")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    kb: Mapped["KnowledgeBase"] = relationship(back_populates="exam_papers")
    questions: Mapped[list["ExamQuestion"]] = relationship(
        back_populates="paper",
        order_by="ExamQuestion.order_index",
        cascade="all, delete-orphan",
    )


class ExamQuestion(Base):
    """试卷中的单道题目，可来自 AI 生成或知识库抽取"""

    __tablename__ = "exam_questions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    paper_id: Mapped[int] = mapped_column(ForeignKey("exam_papers.id"))
    order_index: Mapped[int] = mapped_column(Integer)
    # single_choice | multiple_choice | fill_blank | short_answer
    question_type: Mapped[str] = mapped_column(String(24), default="single_choice")
    # ai_generated | kb_extracted
    source: Mapped[str] = mapped_column(String(24), default="ai_generated")
    chunk_id: Mapped[int | None] = mapped_column(ForeignKey("kb_chunks.id"), nullable=True)

    stem: Mapped[str] = mapped_column(Text())
    options_json: Mapped[str] = mapped_column(Text(), default="[]")
    answer: Mapped[str] = mapped_column(Text(), default="")
    explanation: Mapped[str] = mapped_column(Text(), default="")
    topic_tag: Mapped[str | None] = mapped_column(String(80), nullable=True)
    difficulty: Mapped[str] = mapped_column(String(24), default="medium")

    is_modified: Mapped[bool] = mapped_column(default=False)
    modified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    paper: Mapped["ExamPaper"] = relationship(back_populates="questions")
    source_chunk: Mapped["KBChunk | None"] = relationship(foreign_keys=[chunk_id])
