import { useEffect, useState } from 'react'

import {
  createDiagnosisBatch,
  createExamPaper,
  listKnowledgeBases,
  loadDiagnosisBatch,
  uploadStudentFiles,
} from '../../api/client'
import type { DiagnosisBatchDetail, DemoState, KnowledgeBase, StudentDetail } from '../../types'
import { FileUpload } from './FileUpload'
import { RadarChart } from './RadarChart'

interface StudentDetailDrawerProps {
  studentId: number | null
  state: DemoState
  onClose: () => void
  onStateChange: (nextState: DemoState) => void
}

export function StudentDetailDrawer({
  studentId,
  state,
  onClose,
  onStateChange,
}: StudentDetailDrawerProps) {
  const isOpen = studentId !== null
  const student: StudentDetail | null =
    state.selectedStudent?.id === studentId ? state.selectedStudent : null

  const [activeSection, setActiveSection] = useState<'profile' | 'files' | 'exam'>('profile')
  const [pendingFiles, setPendingFiles] = useState<File[]>([])
  const [selectedFileIds, setSelectedFileIds] = useState<number[]>([])
  const [batchName, setBatchName] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [isDiagnosing, setIsDiagnosing] = useState(false)
  const [selectedBatch, setSelectedBatch] = useState<DiagnosisBatchDetail | null>(null)

  // 出题相关
  const [kbList, setKbList] = useState<KnowledgeBase[]>([])
  const [selectedKbId, setSelectedKbId] = useState<number | null>(null)
  const [examTitle, setExamTitle] = useState('')
  const [questionCount, setQuestionCount] = useState(15)
  const [difficulty, setDifficulty] = useState('medium')
  const [isGenerating, setIsGenerating] = useState(false)
  const [generatedPaperId, setGeneratedPaperId] = useState<number | null>(null)

  useEffect(() => {
    if (isOpen) {
      void listKnowledgeBases().then((list) => {
        setKbList(list)
        setSelectedKbId((prev) => (prev === null && list.length > 0 ? list[0].id : prev))
      })
    }
  }, [isOpen])

  // 切换学生时重置状态
  useEffect(() => {
    setActiveSection('profile')
    setPendingFiles([])
    setSelectedFileIds([])
    setBatchName('')
    setSelectedBatch(null)
    setGeneratedPaperId(null)
  }, [studentId])

  // ESC 关闭
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const toggleFile = (fileId: number) => {
    setSelectedFileIds((prev) =>
      prev.includes(fileId) ? prev.filter((id) => id !== fileId) : [...prev, fileId]
    )
  }

  const handleUpload = async () => {
    if (!studentId || pendingFiles.length === 0) return
    setIsUploading(true)
    try {
      const nextState = await uploadStudentFiles(studentId, pendingFiles)
      onStateChange(nextState)
      setPendingFiles([])
    } finally {
      setIsUploading(false)
    }
  }

  const handleDiagnose = async () => {
    if (!studentId || selectedFileIds.length === 0) return
    const name = batchName.trim() || `批次诊断 ${new Date().toLocaleString()}`
    setIsDiagnosing(true)
    try {
      const { state: nextState, batch } = await createDiagnosisBatch(studentId, name, selectedFileIds)
      onStateChange(nextState)
      setSelectedBatch(batch)
      setSelectedFileIds([])
      setBatchName('')
    } finally {
      setIsDiagnosing(false)
    }
  }

  const handleLoadBatch = async (batchId: number) => {
    if (!studentId) return
    const batch = await loadDiagnosisBatch(studentId, batchId)
    setSelectedBatch(batch)
  }

  const handleGenerateExam = async () => {
    if (!selectedKbId || !student) return
    setIsGenerating(true)
    setGeneratedPaperId(null)
    try {
      const title = examTitle.trim() || `${student.name} 专项练习`
      const paper = await createExamPaper({
        kb_id: selectedKbId,
        title,
        question_count: questionCount,
        ai_ratio: 0.8,
        generation_mode: 'mixed',
        difficulty,
        target_student_ids: [student.id],
        manual_weak_points: student.weakPoints,
      })
      setGeneratedPaperId(paper.id)
    } finally {
      setIsGenerating(false)
    }
  }

  const SECTIONS = [
    { key: 'profile' as const, label: '学情画像' },
    { key: 'files' as const, label: '作业诊断' },
    { key: 'exam' as const, label: '个性出题' },
  ]

  return (
    <>
      {/* 遮罩 */}
      <div
        className={`drawer-overlay${isOpen ? ' is-open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* 抽屉 */}
      <aside className={`drawer-panel${isOpen ? ' is-open' : ''}`} role="dialog" aria-modal="true">
        <div className="drawer-header">
          <div>
            {student ? (
              <>
                <h2 style={{ margin: 0 }}>{student.name}</h2>
                <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                  {student.className} · 最近活跃 {formatDate(student.lastActiveAt)}
                </p>
              </>
            ) : (
              <h2 style={{ margin: 0 }}>加载中...</h2>
            )}
          </div>
          <button
            type="button"
            className="drawer-close"
            onClick={onClose}
            aria-label="关闭"
          >
            ✕
          </button>
        </div>

        {/* 子导航 */}
        <div className="drawer-tabs">
          {SECTIONS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              className={`drawer-tab${activeSection === key ? ' is-active' : ''}`}
              onClick={() => setActiveSection(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="drawer-body">
          {!student ? (
            <p className="hero-text">正在加载学生数据...</p>
          ) : activeSection === 'profile' ? (
            <ProfileSection student={student} />
          ) : activeSection === 'files' ? (
            <FilesSection
              student={student}
              pendingFiles={pendingFiles}
              setPendingFiles={setPendingFiles}
              selectedFileIds={selectedFileIds}
              toggleFile={toggleFile}
              batchName={batchName}
              setBatchName={setBatchName}
              isUploading={isUploading}
              isDiagnosing={isDiagnosing}
              selectedBatch={selectedBatch}
              onUpload={handleUpload}
              onDiagnose={handleDiagnose}
              onLoadBatch={handleLoadBatch}
            />
          ) : (
            <ExamSection
              student={student}
              kbList={kbList}
              selectedKbId={selectedKbId}
              setSelectedKbId={setSelectedKbId}
              examTitle={examTitle}
              setExamTitle={setExamTitle}
              questionCount={questionCount}
              setQuestionCount={setQuestionCount}
              difficulty={difficulty}
              setDifficulty={setDifficulty}
              isGenerating={isGenerating}
              generatedPaperId={generatedPaperId}
              onGenerate={handleGenerateExam}
            />
          )}
        </div>
      </aside>
    </>
  )
}

// ── 学情画像 ──────────────────────────────────────────────────────────────────

function ProfileSection({ student }: { student: StudentDetail }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 统计数据 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <MiniStat label="诊断次数" value={String(student.diagnosisCount)} />
        <MiniStat label="材料数量" value={String(student.files.length)} />
        <MiniStat label="诊断批次" value={String(student.batches.length)} />
        <MiniStat label="使用次数" value={String(student.usageCount)} />
      </div>

      {/* 薄弱点 */}
      {student.weakPoints.length > 0 && (
        <div className="teacher-card" style={{ padding: '12px 16px' }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>薄弱知识点</div>
          <div className="profile-tags">
            {student.weakPoints.map((wp) => (
              <span key={wp} className="profile-tag">{wp}</span>
            ))}
          </div>
        </div>
      )}

      {/* 高频错因 */}
      {student.frequentErrors.length > 0 && (
        <div className="teacher-card" style={{ padding: '12px 16px' }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>高频错因</div>
          <div className="profile-tags">
            {student.frequentErrors.map((err) => (
              <span key={err} className="error-pill">{err}</span>
            ))}
          </div>
        </div>
      )}

      {/* 雷达图 */}
      <RadarChart scores={student.scores} />
    </div>
  )
}

// ── 作业诊断 ──────────────────────────────────────────────────────────────────

interface FilesSectionProps {
  student: StudentDetail
  pendingFiles: File[]
  setPendingFiles: (files: File[]) => void
  selectedFileIds: number[]
  toggleFile: (id: number) => void
  batchName: string
  setBatchName: (name: string) => void
  isUploading: boolean
  isDiagnosing: boolean
  selectedBatch: DiagnosisBatchDetail | null
  onUpload: () => Promise<void>
  onDiagnose: () => Promise<void>
  onLoadBatch: (batchId: number) => Promise<void>
}

function FilesSection({
  student,
  pendingFiles,
  setPendingFiles,
  selectedFileIds,
  toggleFile,
  batchName,
  setBatchName,
  isUploading,
  isDiagnosing,
  selectedBatch,
  onUpload,
  onDiagnose,
  onLoadBatch,
}: FilesSectionProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 上传文件 */}
      <div className="teacher-card" style={{ padding: '12px 16px' }}>
        <div className="section-header" style={{ marginBottom: 10 }}>
          <h3 style={{ margin: 0, fontSize: 14 }}>上传作业 / 试卷</h3>
          <span>{student.files.length} 份材料</span>
        </div>
        <FileUpload files={pendingFiles} onChange={setPendingFiles} />
        <button
          className="primary-button"
          style={{ marginTop: 8 }}
          disabled={isUploading || pendingFiles.length === 0}
          onClick={() => void onUpload()}
          type="button"
        >
          {isUploading ? '上传中...' : `上传${pendingFiles.length > 0 ? ` ${pendingFiles.length} 份` : ''}文件`}
        </button>
      </div>

      {/* 文件列表 + 批次诊断 */}
      <div className="teacher-card" style={{ padding: '12px 16px' }}>
        <div className="section-header" style={{ marginBottom: 10 }}>
          <h3 style={{ margin: 0, fontSize: 14 }}>文件库</h3>
        </div>
        {student.files.length === 0 ? (
          <p className="hero-text">暂无文件，请先上传。</p>
        ) : (
          <div className="student-list">
            {student.files.map((file) => (
              <label key={file.id} className="student-list-item" style={{ cursor: 'pointer' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={selectedFileIds.includes(file.id)}
                    onChange={() => toggleFile(file.id)}
                  />
                  <span style={{ fontSize: 13 }}>{file.filename}</span>
                </span>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{file.latestStatus}</span>
              </label>
            ))}
          </div>
        )}

        {student.files.length > 0 && (
          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input
              className="question-input"
              placeholder="批次名称（可选）"
              value={batchName}
              onChange={(e) => setBatchName(e.target.value)}
            />
            <button
              className="primary-button"
              disabled={isDiagnosing || selectedFileIds.length === 0}
              onClick={() => void onDiagnose()}
              type="button"
            >
              {isDiagnosing ? '诊断中...' : `批量诊断 ${selectedFileIds.length > 0 ? `(${selectedFileIds.length} 份)` : ''}`}
            </button>
          </div>
        )}
      </div>

      {/* 诊断批次列表 */}
      {student.batches.length > 0 && (
        <div className="teacher-card" style={{ padding: '12px 16px' }}>
          <div className="section-header" style={{ marginBottom: 10 }}>
            <h3 style={{ margin: 0, fontSize: 14 }}>诊断批次</h3>
            <span>{student.batches.length} 个</span>
          </div>
          <div className="metric-grid">
            {student.batches.map((batch) => (
              <button
                key={batch.id}
                className="metric-card"
                style={{ textAlign: 'left', cursor: 'pointer' }}
                onClick={() => void onLoadBatch(batch.id)}
                type="button"
              >
                <div className="metric-title">{batch.batchName}</div>
                <strong>{batch.fileCount} 份</strong>
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                  {batch.summary?.slice(0, 40) || '点击查看详情'}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 当前批次详情 */}
      {selectedBatch && (
        <div className="teacher-card" style={{ padding: '12px 16px' }}>
          <div className="section-header" style={{ marginBottom: 10 }}>
            <h3 style={{ margin: 0, fontSize: 14 }}>{selectedBatch.batchName}</h3>
            <span>{selectedBatch.successCount} 成功 / {selectedBatch.failedCount} 失败</span>
          </div>
          {selectedBatch.summary && (
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
              {selectedBatch.summary}
            </p>
          )}
          <div className="suggestion-list">
            {selectedBatch.diagnoses.map((d) => (
              <div key={d.id}>
                <strong style={{ fontSize: 13 }}>{d.filename}</strong>
                <p style={{ fontSize: 12, margin: '4px 0 0' }}>
                  {d.status === '失败' ? d.failureReason : d.explanation}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ── 个性出题 ──────────────────────────────────────────────────────────────────

interface ExamSectionProps {
  student: StudentDetail
  kbList: KnowledgeBase[]
  selectedKbId: number | null
  setSelectedKbId: (id: number) => void
  examTitle: string
  setExamTitle: (t: string) => void
  questionCount: number
  setQuestionCount: (n: number) => void
  difficulty: string
  setDifficulty: (d: string) => void
  isGenerating: boolean
  generatedPaperId: number | null
  onGenerate: () => Promise<void>
}

function ExamSection({
  student,
  kbList,
  selectedKbId,
  setSelectedKbId,
  examTitle,
  setExamTitle,
  questionCount,
  setQuestionCount,
  difficulty,
  setDifficulty,
  isGenerating,
  generatedPaperId,
  onGenerate,
}: ExamSectionProps) {
  const DIFFICULTIES = [
    { value: 'easy', label: '基础' },
    { value: 'medium', label: '中等' },
    { value: 'hard', label: '提高' },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 学生薄弱点提示 */}
      {student.weakPoints.length > 0 && (
        <div className="teacher-card" style={{ padding: '12px 16px', background: 'var(--blue-tint)' }}>
          <div style={{ fontSize: 12, color: 'var(--blue)', fontWeight: 600, marginBottom: 6 }}>
            基于该学生薄弱点出题（80% 针对薄弱点，20% 巩固其他知识）
          </div>
          <div className="profile-tags">
            {student.weakPoints.map((wp) => (
              <span key={wp} className="profile-tag">{wp}</span>
            ))}
          </div>
        </div>
      )}

      {/* 出题配置 */}
      <div className="teacher-card" style={{ padding: '12px 16px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label className="input-label">选择知识库</label>
            {kbList.length === 0 ? (
              <p className="hero-text" style={{ fontSize: 12 }}>暂无知识库，请先在「知识库」页面创建。</p>
            ) : (
              <select
                className="question-input"
                value={selectedKbId ?? ''}
                onChange={(e) => setSelectedKbId(Number(e.target.value))}
                style={{ marginTop: 4 }}
              >
                {kbList.map((kb) => (
                  <option key={kb.id} value={kb.id}>
                    {kb.name}（{kb.subject} · {kb.documentCount} 份文档）
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="input-label">试卷标题</label>
            <input
              className="question-input"
              placeholder={`${student.name} 专项练习`}
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              style={{ marginTop: 4 }}
            />
          </div>

          <div>
            <label className="input-label">题目数量：{questionCount} 题</label>
            <input
              type="range"
              min={5}
              max={30}
              step={5}
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              style={{ width: '100%', marginTop: 4 }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-secondary)' }}>
              <span>5</span><span>10</span><span>15</span><span>20</span><span>25</span><span>30</span>
            </div>
          </div>

          <div>
            <label className="input-label">难度</label>
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              {DIFFICULTIES.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setDifficulty(value)}
                  style={{
                    flex: 1,
                    padding: '6px 0',
                    border: `1px solid ${difficulty === value ? 'var(--blue)' : '#e2e8f0'}`,
                    borderRadius: 6,
                    background: difficulty === value ? 'var(--blue-tint)' : 'white',
                    color: difficulty === value ? 'var(--blue)' : 'var(--text)',
                    fontWeight: difficulty === value ? 600 : 400,
                    cursor: 'pointer',
                    fontSize: 13,
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <button
            className="primary-button"
            disabled={isGenerating || !selectedKbId}
            onClick={() => void onGenerate()}
            type="button"
          >
            {isGenerating ? '生成中...' : '生成个性化试卷'}
          </button>
        </div>
      </div>

      {/* 生成结果 */}
      {generatedPaperId && (
        <div className="teacher-card" style={{ padding: '12px 16px', background: 'rgba(5,150,105,0.06)' }}>
          <div style={{ color: '#059669', fontWeight: 600, marginBottom: 4 }}>✅ 试卷生成成功！</div>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>
            试卷 ID: {generatedPaperId}，请前往「试题生成」Tab 查看和编辑完整试卷。
          </p>
        </div>
      )}
    </div>
  )
}

// ── 工具组件 ──────────────────────────────────────────────────────────────────

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="metric-card" style={{ textAlign: 'center', padding: '10px 8px' }}>
      <div className="metric-title" style={{ fontSize: 11 }}>{label}</div>
      <strong style={{ fontSize: 20 }}>{value}</strong>
    </div>
  )
}

function formatDate(iso: string): string {
  if (iso === '暂无记录') return iso
  try {
    return new Date(iso).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })
  } catch {
    return iso
  }
}
