from typing import Literal

from pydantic import BaseModel, Field


TopicLiteral = Literal["概念辨析", "遗传规律", "实验分析", "图表解读", "综合诊断"]
ErrorTagLiteral = Literal["概念混淆", "遗传推理链断裂", "审题遗漏条件", "术语表达不准", "图表信息提取偏差"]
MasteryLiteral = Literal["薄弱", "待巩固", "良好"]


class FileDiagnosisResult(BaseModel):
    topic: TopicLiteral
    error_tag: ErrorTagLiteral
    mastery: MasteryLiteral
    explanation: str
    suggestion: str
    weak_points: list[str] = Field(default_factory=list)


class BatchDiagnosisSummary(BaseModel):
    summary: str
    weak_points: list[str] = Field(default_factory=list)
    common_errors: list[str] = Field(default_factory=list)
