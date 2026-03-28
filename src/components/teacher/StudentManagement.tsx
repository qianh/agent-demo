import { useState } from 'react'

import type { DemoState, StudentSummary } from '../../types'

interface StudentManagementProps {
  state: DemoState
  onCreateStudent: (name: string) => Promise<void>
  onUpdateStudent: (studentId: number, name: string) => Promise<void>
  onDeleteStudent: (studentId: number) => Promise<void>
  onOpenDrawer: (studentId: number) => void
}

export function StudentManagement({
  state,
  onCreateStudent,
  onUpdateStudent,
  onDeleteStudent,
  onOpenDrawer,
}: StudentManagementProps) {
  const [newName, setNewName] = useState('')
  const [isAdding, setIsAdding] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editName, setEditName] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const handleAdd = async () => {
    const name = newName.trim()
    if (!name) return
    setIsAdding(true)
    try {
      await onCreateStudent(name)
      setNewName('')
    } finally {
      setIsAdding(false)
    }
  }

  const startEdit = (student: StudentSummary) => {
    setEditingId(student.id)
    setEditName(student.name)
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditName('')
  }

  const handleSaveEdit = async () => {
    const name = editName.trim()
    if (!name || editingId === null) return
    setIsSaving(true)
    try {
      await onUpdateStudent(editingId, name)
      setEditingId(null)
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async (student: StudentSummary) => {
    if (!confirm(`确认删除学生「${student.name}」？\n此操作将删除其所有文件和诊断记录，不可恢复。`)) return
    setDeletingId(student.id)
    try {
      await onDeleteStudent(student.id)
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <section className="teacher-dashboard">
      <div className="teacher-grid">
        {/* 左侧：添加学生 */}
        <aside className="teacher-card" style={{ alignSelf: 'start' }}>
          <div className="section-header">
            <h2>添加学生</h2>
          </div>
          <div className="teacher-section">
            <label className="input-label" htmlFor="new-student-name">学生姓名</label>
            <div className="input-row">
              <input
                id="new-student-name"
                className="question-input"
                placeholder="输入学生姓名"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') void handleAdd() }}
              />
              <button
                className="input-row-button"
                disabled={isAdding || !newName.trim()}
                onClick={() => void handleAdd()}
                type="button"
              >
                {isAdding ? '添加中…' : '添加'}
              </button>
            </div>
          </div>

          <div className="section-header" style={{ marginTop: 20 }}>
            <h2>班级概况</h2>
          </div>
          <div style={{ padding: '8px 0', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <StatRow label="学生总数" value={`${state.students.length} 名`} />
            <StatRow
              label="有诊断记录"
              value={`${state.students.filter((s) => s.diagnosisCount > 0).length} 名`}
            />
            <StatRow
              label="材料总数"
              value={`${state.students.reduce((sum, s) => sum + s.fileCount, 0)} 份`}
            />
          </div>
        </aside>

        {/* 右侧：学生列表 */}
        <div className="teacher-detail-column">
          <section className="teacher-card">
            <div className="section-header">
              <h2>学生列表</h2>
              <span>{state.students.length} 名</span>
            </div>

            {state.students.length === 0 ? (
              <p className="hero-text">暂无学生，请在左侧添加。</p>
            ) : (
              <div className="student-list">
                {state.students.map((student) => (
                  <div key={student.id} className="student-list-item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
                    {editingId === student.id ? (
                      /* 编辑行 */
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <input
                          className="question-input"
                          style={{ flex: 1 }}
                          value={editName}
                          autoFocus
                          onChange={(e) => setEditName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleSaveEdit()
                            if (e.key === 'Escape') cancelEdit()
                          }}
                        />
                        <button
                          className="input-row-button"
                          disabled={isSaving || !editName.trim()}
                          onClick={() => void handleSaveEdit()}
                          type="button"
                        >
                          {isSaving ? '保存中…' : '保存'}
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          style={{ background: 'none', border: '1px solid #e2e8f0', borderRadius: 6, padding: '6px 12px', cursor: 'pointer', color: 'var(--text-secondary)' }}
                        >
                          取消
                        </button>
                      </div>
                    ) : (
                      /* 展示行 */
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button
                          type="button"
                          style={{ flex: 1, textAlign: 'left', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                          onClick={() => onOpenDrawer(student.id)}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontWeight: 600 }}>{student.name}</span>
                            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                              {student.fileCount} 份材料 · {student.diagnosisCount} 次诊断
                            </span>
                          </div>
                          {student.weakPoints.length > 0 && (
                            <div style={{ marginTop: 4, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                              {student.weakPoints.slice(0, 3).map((wp) => (
                                <span key={wp} className="profile-tag" style={{ fontSize: 11 }}>{wp}</span>
                              ))}
                            </div>
                          )}
                        </button>

                        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                          <ActionBtn onClick={() => startEdit(student)} title="编辑">✏️</ActionBtn>
                          <ActionBtn
                            onClick={() => void handleDelete(student)}
                            title="删除"
                            danger
                            disabled={deletingId === student.id}
                          >
                            {deletingId === student.id ? '…' : '🗑'}
                          </ActionBtn>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </section>
  )
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
      <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function ActionBtn({
  children,
  onClick,
  title,
  danger,
  disabled,
}: {
  children: React.ReactNode
  onClick: () => void
  title: string
  danger?: boolean
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      style={{
        background: danger ? 'var(--red-tint)' : 'var(--blue-tint)',
        border: 'none',
        borderRadius: 6,
        padding: '4px 8px',
        cursor: disabled ? 'default' : 'pointer',
        fontSize: 14,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {children}
    </button>
  )
}
