import { useEffect, useState } from 'react'

import {
  createExamPaper,
  listExamPapers,
  listKnowledgeBases,
  loadExamPaper,
  patchExamQuestion,
} from '../../../api/client'
import type {
  ExamPaperDetail,
  ExamPaperSummary,
  ExamQuestion,
  KnowledgeBase,
} from '../../../types'
import type { DemoState } from '../../../types'

const QUESTION_TYPE_LABELS: Record<string, string> = {
  single_choice: '单选题',
  multiple_choice: '多选题',
  fill_blank: '填空题',
  short_answer: '简答题',
}

const DIFFICULTY_LABELS: Record<string, string> = {
  easy: '简单',
  medium: '中等',
  hard: '较难',
}

const SOURCE_LABELS: Record<string, string> = {
  ai_generated: '🤖 AI生成',
  kb_extracted: '📚 知识库抽取',
}

interface ExamPanelProps {
  state: DemoState
}

export function ExamPanel({ state }: ExamPanelProps) {
  const [kbList, setKbList] = useState<KnowledgeBase[]>([])
  const [papers, setPapers] = useState<ExamPaperSummary[]>([])
  const [viewingPaper, setViewingPaper] = useState<ExamPaperDetail | null>(null)
  const [editingQuestion, setEditingQuestion] = useState<ExamQuestion | null>(null)

  // 生成配置
  const [selectedKbId, setSelectedKbId] = useState<number | ''>('')
  const [title, setTitle] = useState('')
  const [questionCount, setQuestionCount] = useState(20)
  const [aiRatio, setAiRatio] = useState(0.6)
  const [generationMode, setGenerationMode] = useState('mixed')
  const [difficulty, setDifficulty] = useState('medium')
  const [targetStudentIds, setTargetStudentIds] = useState<number[]>([])
  const [manualWeakPoints, setManualWeakPoints] = useState<string[]>([])
  const [isGenerating, setIsGenerating] = useState(false)

  const TOPIC_OPTIONS = ['概念辨析', '遗传规律', '实验分析', '图表解读', '综合诊断']

  useEffect(() => {
    void listKnowledgeBases().then(setKbList)
    void listExamPapers().then(setPapers)
  }, [])

  const toggleStudentTarget = (id: number) => {
    setTargetStudentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  const toggleWeakPoint = (point: string) => {
    setManualWeakPoints((prev) =>
      prev.includes(point) ? prev.filter((x) => x !== point) : [...prev, point],
    )
  }

  const handleGenerate = async () => {
    if (!selectedKbId || !title.trim()) return
    setIsGenerating(true)
    try {
      const paper = await createExamPaper({
        kb_id: Number(selectedKbId),
        title: title.trim(),
        question_count: questionCount,
        ai_ratio: aiRatio,
        generation_mode: generationMode,
        difficulty,
        target_student_ids: targetStudentIds,
        manual_weak_points: manualWeakPoints,
      })
      setPapers((prev) => [paper, ...prev])
      setViewingPaper(paper)
      setTitle('')
    } catch (e) {
      alert('试卷生成失败，请检查知识库文档是否已就绪。')
    } finally {
      setIsGenerating(false)
    }
  }

  const handleViewPaper = async (paperId: number) => {
    const paper = await loadExamPaper(paperId)
    setViewingPaper(paper)
  }

  const handleSaveQuestion = async (patch: {
    stem: string
    options: string[]
    answer: string
    explanation: string
  }) => {
    if (!viewingPaper || !editingQuestion) return
    const updated = await patchExamQuestion(viewingPaper.id, editingQuestion.id, patch)
    setViewingPaper((prev) =>
      prev
        ? { ...prev, questions: prev.questions.map((q) => (q.id === updated.id ? updated : q)) }
        : prev,
    )
    setEditingQuestion(null)
  }

  const handleExportHTML = (paperId: number) => {
    window.open(`/api/exam-papers/${paperId}/export/html`, '_blank')
  }

  const handlePrint = () => {
    window.print()
  }

  return (
    <section className="teacher-dashboard">
      <div className="teacher-grid">
        {/* 左侧：生成配置 + 试卷列表 */}
        <aside className="teacher-card">
          <div className="section-header"><h2>生成新试卷</h2></div>

          <div className="teacher-section">
            <label className="input-label">选择知识库</label>
            <select
              className="question-input"
              value={selectedKbId}
              onChange={(e) => setSelectedKbId(e.target.value ? Number(e.target.value) : '')}
            >
              <option value="">-- 请选择知识库 --</option>
              {kbList.map((kb) => (
                <option key={kb.id} value={kb.id}>{kb.name}（{kb.subject}）</option>
              ))}
            </select>

            <label className="input-label" style={{ marginTop: 10 }}>试卷标题</label>
            <input
              className="question-input"
              placeholder="如：第三单元遗传与进化 周测"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />

            <label className="input-label" style={{ marginTop: 10 }}>题目数量：{questionCount} 道</label>
            <input
              type="range" min={5} max={50} step={5}
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              style={{ width: '100%' }}
            />

            <label className="input-label" style={{ marginTop: 10 }}>生成方式</label>
            <div style={{ display: 'flex', gap: 6 }}>
              {[
                { value: 'ai_only', label: '🤖 AI出题' },
                { value: 'mixed', label: '🔀 混合' },
                { value: 'extract_only', label: '📚 抽取原题' },
              ].map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  style={{
                    flex: 1,
                    padding: '6px 4px',
                    fontSize: 12,
                    background: generationMode === value ? '#4f46e5' : '#f7fafc',
                    color: generationMode === value ? '#fff' : '#2d3748',
                    border: '1px solid #e2e8f0',
                    borderRadius: 6,
                    cursor: 'pointer',
                  }}
                  onClick={() => setGenerationMode(value)}
                >
                  {label}
                </button>
              ))}
            </div>

            {generationMode === 'mixed' && (
              <>
                <label className="input-label" style={{ marginTop: 10 }}>
                  AI 出题比例：{Math.round(aiRatio * 100)}%
                </label>
                <input
                  type="range" min={0.2} max={0.8} step={0.1}
                  value={aiRatio}
                  onChange={(e) => setAiRatio(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </>
            )}

            <label className="input-label" style={{ marginTop: 10 }}>难度</label>
            <div style={{ display: 'flex', gap: 6 }}>
              {(['easy', 'medium', 'hard'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  style={{
                    flex: 1,
                    padding: '6px 4px',
                    fontSize: 12,
                    background: difficulty === d ? '#4f46e5' : '#f7fafc',
                    color: difficulty === d ? '#fff' : '#2d3748',
                    border: '1px solid #e2e8f0',
                    borderRadius: 6,
                    cursor: 'pointer',
                  }}
                  onClick={() => setDifficulty(d)}
                >
                  {DIFFICULTY_LABELS[d]}
                </button>
              ))}
            </div>

            {/* 薄弱点联动 */}
            <label className="input-label" style={{ marginTop: 10 }}>
              联动学生薄弱点（可选）
            </label>
            <div className="student-list" style={{ maxHeight: 140, overflowY: 'auto' }}>
              {state.students.map((student) => (
                <label key={student.id} className="student-list-item" style={{ cursor: 'pointer' }}>
                  <span>
                    <input
                      type="checkbox"
                      checked={targetStudentIds.includes(student.id)}
                      onChange={() => toggleStudentTarget(student.id)}
                    />{' '}
                    {student.name}
                  </span>
                  <span style={{ fontSize: 11, color: '#888' }}>
                    {student.weakPoints.slice(0, 2).join('、')}
                  </span>
                </label>
              ))}
              {state.students.length === 0 && <p className="hero-text">暂无学生</p>}
            </div>

            <label className="input-label" style={{ marginTop: 10 }}>手动指定重点知识点</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {TOPIC_OPTIONS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  style={{
                    padding: '4px 10px',
                    fontSize: 12,
                    background: manualWeakPoints.includes(topic) ? '#4f46e5' : '#edf2f7',
                    color: manualWeakPoints.includes(topic) ? '#fff' : '#4a5568',
                    border: 'none',
                    borderRadius: 12,
                    cursor: 'pointer',
                  }}
                  onClick={() => toggleWeakPoint(topic)}
                >
                  {topic}
                </button>
              ))}
            </div>

            <button
              className="primary-button"
              style={{ marginTop: 16 }}
              disabled={isGenerating || !selectedKbId || !title.trim()}
              onClick={() => void handleGenerate()}
              type="button"
            >
              {isGenerating ? '⏳ 生成中...' : '🚀 生成试卷'}
            </button>
          </div>

          {/* 历史试卷 */}
          <div className="section-header" style={{ marginTop: 16 }}>
            <h2>历史试卷</h2>
          </div>
          <div className="student-list">
            {papers.length === 0 && <p className="hero-text">暂无试卷</p>}
            {papers.map((paper) => (
              <button
                key={paper.id}
                type="button"
                className={`student-list-item ${viewingPaper?.id === paper.id ? 'is-active' : ''}`}
                onClick={() => void handleViewPaper(paper.id)}
              >
                <span>{paper.title}</span>
                <span style={{ fontSize: 11 }}>
                  {paper.questionCount} 题 · {paper.status === 'ready' ? '✅' : paper.status === 'failed' ? '❌' : '⏳'}
                </span>
              </button>
            ))}
          </div>
        </aside>

        {/* 右侧：试卷预览 */}
        <div className="teacher-detail-column">
          {!viewingPaper ? (
            <section className="teacher-card">
              <div className="section-header"><h2>试卷预览</h2></div>
              <p className="hero-text">在左侧配置并生成试卷，或点击历史试卷查看。</p>
            </section>
          ) : (
            <section className="teacher-card">
              <div className="section-header">
                <div>
                  <h2>{viewingPaper.title}</h2>
                  <p>{viewingPaper.questionCount} 道题 · {viewingPaper.generationMode === 'mixed' ? '混合模式' : viewingPaper.generationMode === 'ai_only' ? 'AI出题' : '知识库抽取'}</p>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="input-row-button"
                    onClick={() => handleExportHTML(viewingPaper.id)}
                  >
                    📄 导出HTML
                  </button>
                  <button
                    type="button"
                    className="input-row-button"
                    onClick={handlePrint}
                  >
                    🖨️ 打印
                  </button>
                </div>
              </div>

              {viewingPaper.status !== 'ready' && (
                <p className="hero-text" style={{ padding: '12px 0' }}>
                  {viewingPaper.status === 'generating' ? '⏳ 试卷生成中，请稍后刷新...' : '❌ 试卷生成失败'}
                </p>
              )}

              {viewingPaper.questions.map((question) => (
                <div key={question.id} style={{ borderTop: '1px solid #e2e8f0', padding: '16px 0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <strong>第 {question.orderIndex} 题</strong>
                      <span className="status-pill">{QUESTION_TYPE_LABELS[question.questionType]}</span>
                      <span className="status-pill">{question.topicTag}</span>
                      <span className="status-pill">{DIFFICULTY_LABELS[question.difficulty]}</span>
                      <span style={{ fontSize: 11, color: '#888' }}>{SOURCE_LABELS[question.source]}</span>
                      {question.isModified && <span style={{ fontSize: 11, color: '#e6943a' }}>已修改</span>}
                    </div>
                    <button
                      type="button"
                      style={{ fontSize: 12, cursor: 'pointer', background: 'none', border: '1px solid #e2e8f0', borderRadius: 4, padding: '2px 8px' }}
                      onClick={() => setEditingQuestion(editingQuestion?.id === question.id ? null : question)}
                    >
                      {editingQuestion?.id === question.id ? '取消' : '✏️ 编辑'}
                    </button>
                  </div>

                  <p style={{ marginBottom: 8 }}>{question.stem}</p>

                  {question.options.length > 0 && (
                    <div style={{ marginBottom: 8 }}>
                      {question.options.map((opt, i) => (
                        <div key={i} style={{ marginBottom: 2, paddingLeft: 12 }}>
                          {'ABCDEFGH'[i]}. {opt}
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ fontSize: 13, color: '#2f855a', marginBottom: 4 }}>
                    <strong>答案：</strong>{question.answer}
                  </div>
                  <div style={{ fontSize: 12, color: '#718096' }}>
                    <strong>解析：</strong>{question.explanation}
                  </div>

                  {/* 内联编辑表单 */}
                  {editingQuestion?.id === question.id && (
                    <QuestionEditForm
                      question={question}
                      onSave={handleSaveQuestion}
                      onCancel={() => setEditingQuestion(null)}
                    />
                  )}
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
    </section>
  )
}

interface QuestionEditFormProps {
  question: ExamQuestion
  onSave: (patch: { stem: string; options: string[]; answer: string; explanation: string }) => Promise<void>
  onCancel: () => void
}

function QuestionEditForm({ question, onSave, onCancel }: QuestionEditFormProps) {
  const [stem, setStem] = useState(question.stem)
  const [options, setOptions] = useState<string[]>(question.options.length ? question.options : ['', '', '', ''])
  const [answer, setAnswer] = useState(question.answer)
  const [explanation, setExplanation] = useState(question.explanation)
  const [saving, setSaving] = useState(false)

  const handleSave = async () => {
    setSaving(true)
    await onSave({ stem, options: options.filter(Boolean), answer, explanation })
    setSaving(false)
  }

  return (
    <div style={{ marginTop: 12, padding: 12, background: '#f7fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
      <label className="input-label">题干</label>
      <textarea
        className="question-input"
        rows={3}
        value={stem}
        onChange={(e) => setStem(e.target.value)}
        style={{ width: '100%', resize: 'vertical' }}
      />
      {question.options.length > 0 && (
        <>
          <label className="input-label" style={{ marginTop: 8 }}>选项</label>
          {options.map((opt, i) => (
            <div key={i} style={{ display: 'flex', gap: 4, marginBottom: 4, alignItems: 'center' }}>
              <span style={{ width: 20 }}>{'ABCDEFGH'[i]}.</span>
              <input
                className="question-input"
                value={opt}
                onChange={(e) => setOptions((prev) => prev.map((o, idx) => idx === i ? e.target.value : o))}
              />
            </div>
          ))}
        </>
      )}
      <label className="input-label" style={{ marginTop: 8 }}>答案</label>
      <input
        className="question-input"
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
      />
      <label className="input-label" style={{ marginTop: 8 }}>解析</label>
      <textarea
        className="question-input"
        rows={2}
        value={explanation}
        onChange={(e) => setExplanation(e.target.value)}
        style={{ width: '100%', resize: 'vertical' }}
      />
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button
          type="button"
          className="primary-button"
          disabled={saving}
          onClick={() => void handleSave()}
        >
          {saving ? '保存中...' : '保存'}
        </button>
        <button type="button" className="input-row-button" onClick={onCancel}>取消</button>
      </div>
    </div>
  )
}
