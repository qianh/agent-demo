import { useMemo, useState } from 'react'

import type { DemoState, DiagnosisBatchDetail } from '../../types'
import { ExamPanel } from './exam/ExamPanel'
import { KnowledgeBasePanel } from './knowledge/KnowledgeBasePanel'
import { ClassOverview } from './ClassOverview'
import { FileUpload } from './FileUpload'
import { RadarChart } from './RadarChart'

type TeacherTab = 'diagnosis' | 'knowledge' | 'exam'

interface TeacherDashboardProps {
  state: DemoState
  selectedBatch: DiagnosisBatchDetail | null
  onCreateStudent: (name: string) => Promise<void>
  onSelectStudent: (studentId: number) => Promise<void>
  onUploadFiles: (studentId: number, files: File[]) => Promise<void>
  onCreateDiagnosisBatch: (studentId: number, batchName: string, fileIds: number[]) => Promise<void>
  onLoadBatch: (studentId: number, batchId: number) => Promise<void>
}

export function TeacherDashboard({
  state,
  selectedBatch,
  onCreateDiagnosisBatch,
  onCreateStudent,
  onLoadBatch,
  onSelectStudent,
  onUploadFiles,
}: TeacherDashboardProps) {
  const [activeTab, setActiveTab] = useState<TeacherTab>('diagnosis')
  const [studentName, setStudentName] = useState('')
  const [batchName, setBatchName] = useState('')
  const [pendingFiles, setPendingFiles] = useState<File[]>([])
  const [selectedFileIds, setSelectedFileIds] = useState<number[]>([])
  const [isAddingStudent, setIsAddingStudent] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [isDiagnosing, setIsDiagnosing] = useState(false)

  const selectedStudent = state.selectedStudent
  const selectedBatchDiagnoses = useMemo(() => selectedBatch?.diagnoses ?? [], [selectedBatch])

  const toggleFile = (fileId: number) => {
    setSelectedFileIds((current) =>
      current.includes(fileId) ? current.filter((id) => id !== fileId) : [...current, fileId],
    )
  }

  const submitStudent = async () => {
    const trimmed = studentName.trim()
    if (!trimmed) {
      return
    }

    setIsAddingStudent(true)
    await onCreateStudent(trimmed)
    setStudentName('')
    setIsAddingStudent(false)
  }

  const submitUpload = async () => {
    if (!selectedStudent || pendingFiles.length === 0) {
      return
    }

    setIsUploading(true)
    await onUploadFiles(selectedStudent.id, pendingFiles)
    setPendingFiles([])
    setIsUploading(false)
  }

  const submitBatch = async () => {
    if (!selectedStudent || selectedFileIds.length === 0) {
      return
    }

    const resolvedBatchName = batchName.trim() || `批次诊断 ${new Date().toLocaleString()}`
    setIsDiagnosing(true)
    await onCreateDiagnosisBatch(selectedStudent.id, resolvedBatchName, selectedFileIds)
    setSelectedFileIds([])
    setBatchName('')
    setIsDiagnosing(false)
  }

  const TAB_CONFIG: { key: TeacherTab; label: string }[] = [
    { key: 'diagnosis', label: '📋 学情诊断' },
    { key: 'knowledge', label: '📚 知识库' },
    { key: 'exam', label: '📝 试题生成' },
  ]

  return (
    <section className="teacher-dashboard">
      <ClassOverview studentCount={state.students.length} weakPointCounts={state.weakPointCounts} />

      {/* 标签页导航 */}
      <div style={{ display: 'flex', gap: 8, margin: '16px 0', borderBottom: '2px solid #e2e8f0', paddingBottom: 0 }}>
        {TAB_CONFIG.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            style={{
              padding: '8px 20px',
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              fontSize: 14,
              fontWeight: activeTab === key ? 700 : 400,
              color: activeTab === key ? '#4f46e5' : '#718096',
              borderBottom: activeTab === key ? '2px solid #4f46e5' : '2px solid transparent',
              marginBottom: -2,
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'knowledge' && <KnowledgeBasePanel />}
      {activeTab === 'exam' && <ExamPanel state={state} />}
      {activeTab === 'diagnosis' && (
      <div className="teacher-grid" style={{ marginTop: 0 }}>
        <aside className="teacher-card">
          <div className="section-header">
            <h2>学生管理</h2>
          </div>
          <div className="teacher-section">
            <label className="input-label" htmlFor="student-name-input">
              学生姓名
            </label>
            <div className="input-row">
              <input
                id="student-name-input"
                className="question-input"
                onChange={(event) => setStudentName(event.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') void submitStudent() }}
                placeholder="输入学生姓名"
                value={studentName}
              />
              <button
                className="input-row-button"
                disabled={isAddingStudent}
                onClick={() => void submitStudent()}
                type="button"
              >
                {isAddingStudent ? '添加中…' : '添加学生'}
              </button>
            </div>
          </div>
          <div className="student-list">
            {state.students.map((student) => (
              <button
                aria-label={`切换到 ${student.name}`}
                key={student.id}
                className={`student-list-item ${student.id === state.activeStudentId ? 'is-active' : ''}`}
                onClick={() => void onSelectStudent(student.id)}
                type="button"
              >
                <span>{student.name}</span>
                <span>{student.fileCount} 份材料</span>
              </button>
            ))}
          </div>
        </aside>

        <div className="teacher-detail-column">
          {!selectedStudent ? (
            <section className="teacher-card">
              <div className="section-header">
                <h2>当前还没有学生</h2>
              </div>
              <p className="hero-text">先添加学生，再上传作业或试卷文件。</p>
            </section>
          ) : (
            <>
              <section className="teacher-card">
                <div className="section-header">
                  <div>
                    <h2>{selectedStudent.name}</h2>
                    <p>{selectedStudent.className}</p>
                  </div>
                  <span className="status-pill">最近活跃：{selectedStudent.lastActiveAt}</span>
                </div>
                <div className="profile-tags">
                  {selectedStudent.weakPoints.map((point) => (
                    <span key={point} className="profile-tag">
                      {point}
                    </span>
                  ))}
                </div>
              </section>

              <section className="teacher-card">
                <div className="section-header">
                  <h2>文件库</h2>
                  <span>{selectedStudent.files.length} 份材料</span>
                </div>
                <div className="teacher-section">
                  <label className="file-label">上传学生文件</label>
                  <FileUpload files={pendingFiles} onChange={setPendingFiles} />
                  <button
                    className="primary-button"
                    disabled={isUploading || pendingFiles.length === 0}
                    onClick={() => void submitUpload()}
                    type="button"
                  >
                    {isUploading ? '上传中...' : `上传${pendingFiles.length > 0 ? ` ${pendingFiles.length} 份` : ''}文件`}
                  </button>
                </div>
                <div className="teacher-section">
                  {selectedStudent.files.length === 0 ? (
                    <p className="hero-text">当前学生还没有上传材料。</p>
                  ) : (
                    <div className="student-list">
                      {selectedStudent.files.map((file) => (
                        <label key={file.id} className="student-list-item">
                          <span>
                            <input
                              aria-label={`选择文件 ${file.filename}`}
                              checked={selectedFileIds.includes(file.id)}
                              onChange={() => toggleFile(file.id)}
                              type="checkbox"
                            />{' '}
                            {file.filename}
                          </span>
                          <span>{file.latestStatus}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              <section className="teacher-card">
                <div className="section-header">
                  <h2>批次诊断</h2>
                  <span>{selectedStudent.batches.length} 个批次</span>
                </div>
                <div className="teacher-section">
                  <label className="input-label" htmlFor="batch-name-input">
                    批次名称
                  </label>
                  <input
                    id="batch-name-input"
                    className="question-input"
                    onChange={(event) => setBatchName(event.target.value)}
                    placeholder="例如：第二次作业诊断"
                    value={batchName}
                  />
                  <button
                    className="primary-button"
                    disabled={isDiagnosing || selectedFileIds.length === 0}
                    onClick={() => void submitBatch()}
                    type="button"
                  >
                    {isDiagnosing ? '诊断中...' : '开始批量诊断'}
                  </button>
                </div>
                <div className="teacher-section">
                  {selectedStudent.batches.length === 0 ? (
                    <p className="hero-text">当前还没有诊断批次。</p>
                  ) : (
                    <div className="metric-grid">
                      {selectedStudent.batches.map((batch) => (
                        <button
                          key={batch.id}
                          className="metric-card"
                          onClick={() => void onLoadBatch(selectedStudent.id, batch.id)}
                          type="button"
                        >
                          <div className="metric-title">{batch.batchName}</div>
                          <strong>{batch.fileCount} 份文件</strong>
                          <p>{batch.summary}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {selectedBatch ? (
                  <div className="teacher-section">
                    <h3>{selectedBatch.batchName}</h3>
                    <p>{selectedBatch.summary}</p>
                    <div className="suggestion-list">
                      {selectedBatchDiagnoses.map((diagnosis) => (
                        <div key={diagnosis.id}>
                          <strong>{diagnosis.filename}</strong>
                          <p>{diagnosis.status === '失败' ? diagnosis.failureReason : diagnosis.explanation}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </section>

              <section className="teacher-card">
                <div className="section-header">
                  <h2>最近诊断记录</h2>
                </div>
                {selectedStudent.recentDiagnoses.length === 0 ? (
                  <p className="hero-text">当前还没有单文件诊断记录。</p>
                ) : (
                  <div className="suggestion-list">
                    {selectedStudent.recentDiagnoses.map((diagnosis) => (
                      <div key={diagnosis.id}>
                        <strong>{diagnosis.filename}</strong>
                        <p>{diagnosis.status === '失败' ? diagnosis.failureReason : diagnosis.explanation}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="teacher-card">
                <div className="section-header">
                  <h2>高频错因</h2>
                </div>
                <div className="profile-tags">
                  {selectedStudent.frequentErrors.map((error) => (
                    <span key={error} className="error-pill">
                      {error}
                    </span>
                  ))}
                </div>
              </section>

              <RadarChart scores={selectedStudent.scores} />
            </>
          )}
        </div>
      </div>
      )}
    </section>
  )
}
