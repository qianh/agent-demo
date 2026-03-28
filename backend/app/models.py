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
