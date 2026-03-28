import { useState } from 'react'

import type { DemoState } from '../../types'
import { Dashboard } from './Dashboard'
import { ExamPanel } from './exam/ExamPanel'
import { KnowledgeBasePanel } from './knowledge/KnowledgeBasePanel'
import { StudentDetailDrawer } from './StudentDetailDrawer'
import { StudentManagement } from './StudentManagement'

type TeacherTab = 'dashboard' | 'students' | 'knowledge' | 'exam'

interface TeacherDashboardProps {
  state: DemoState
  onCreateStudent: (name: string) => Promise<void>
  onUpdateStudent: (studentId: number, name: string) => Promise<void>
  onDeleteStudent: (studentId: number) => Promise<void>
  onSelectStudent: (studentId: number) => Promise<void>
  onStateChange: (nextState: DemoState) => void
}

export function TeacherDashboard({
  state,
  onCreateStudent,
  onUpdateStudent,
  onDeleteStudent,
  onSelectStudent,
  onStateChange,
}: TeacherDashboardProps) {
  const [activeTab, setActiveTab] = useState<TeacherTab>('dashboard')
  const [drawerStudentId, setDrawerStudentId] = useState<number | null>(null)

  const handleOpenDrawer = async (studentId: number) => {
    await onSelectStudent(studentId)
    setDrawerStudentId(studentId)
  }

  const handleCloseDrawer = () => {
    setDrawerStudentId(null)
  }

  const TAB_CONFIG: { key: TeacherTab; label: string }[] = [
    { key: 'dashboard', label: '📊 仪表盘' },
    { key: 'students', label: '👥 学生管理' },
    { key: 'knowledge', label: '📚 知识库' },
    { key: 'exam', label: '📋 试卷管理' },
  ]

  return (
    <section className="teacher-dashboard">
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

      {activeTab === 'dashboard' && <Dashboard state={state} />}

      {activeTab === 'students' && (
        <StudentManagement
          state={state}
          onCreateStudent={onCreateStudent}
          onUpdateStudent={onUpdateStudent}
          onDeleteStudent={onDeleteStudent}
          onOpenDrawer={(studentId) => void handleOpenDrawer(studentId)}
        />
      )}

      {activeTab === 'knowledge' && <KnowledgeBasePanel />}

      {activeTab === 'exam' && <ExamPanel />}

      {/* 学生详情抽屉（全局，任意 Tab 下可打开） */}
      <StudentDetailDrawer
        studentId={drawerStudentId}
        state={state}
        onClose={handleCloseDrawer}
        onStateChange={onStateChange}
      />
    </section>
  )
}
