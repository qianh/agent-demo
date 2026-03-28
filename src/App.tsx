import { useEffect, useState } from 'react'

import {
  createDiagnosisBatch,
  createStudent,
  loadBootstrap,
  loadDiagnosisBatch,
  resetBackendDemo,
  selectStudent,
  uploadStudentFiles,
} from './api/client'
import { TeacherDashboard } from './components/teacher/TeacherDashboard'
import type { DemoState, DiagnosisBatchDetail } from './types'

function App() {
  const [state, setState] = useState<DemoState | null>(null)
  const [selectedBatch, setSelectedBatch] = useState<DiagnosisBatchDetail | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void loadBootstrap()
      .then((nextState) => {
        setState(nextState)
        setError(null)
      })
      .catch(() => setError('后端数据加载失败，请先启动 Python 服务端。'))
  }, [])

  const handleCreateStudent = async (name: string) => {
    const nextState = await createStudent(name)
    setState(nextState)
    setSelectedBatch(null)
  }

  const handleSelectStudent = async (studentId: number) => {
    const nextState = await selectStudent(studentId)
    setState(nextState)
    setSelectedBatch(null)
  }

  const handleUploadFiles = async (studentId: number, files: File[]) => {
    const nextState = await uploadStudentFiles(studentId, files)
    setState(nextState)
    setSelectedBatch(null)
  }

  const handleCreateDiagnosisBatch = async (
    studentId: number,
    batchName: string,
    fileIds: number[],
  ) => {
    const payload = await createDiagnosisBatch(studentId, batchName, fileIds)
    setState(payload.state)
    setSelectedBatch(payload.batch)
  }

  const handleLoadBatch = async (studentId: number, batchId: number) => {
    const batch = await loadDiagnosisBatch(studentId, batchId)
    setSelectedBatch(batch)
  }

  const handleReset = async () => {
    const nextState = await resetBackendDemo()
    setState(nextState)
    setSelectedBatch(null)
  }

  if (!state) {
    return (
      <div className="app-shell">
        <header className="hero-shell">
          <div className="hero-copy">
            <span className="eyebrow">Teacher Demo</span>
            <h1>高中生物教师诊断工作台</h1>
            <p className="hero-text">{error ?? '正在连接本地后端并加载教师工作台...'}</p>
          </div>
        </header>
      </div>
    )
  }

  const selectedStudent = state.selectedStudent
  const totalFiles = state.students.reduce((sum, student) => sum + student.fileCount, 0)

  return (
    <div className="app-shell">
      <header className="hero-shell">
        <div className="hero-copy">
          <span className="eyebrow">Teacher Demo</span>
          <h1>高中生物教师诊断工作台</h1>
          <p className="hero-text">
            教师统一管理学生、上传作业与试卷文件，并对单份材料和诊断批次进行持续追踪。
          </p>
        </div>
        <div className="hero-stats">
          <article className="hero-stat-card">
            <span>当前班级</span>
            <strong>{state.classroomName ?? '未设置'}</strong>
          </article>
          <article className="hero-stat-card">
            <span>学生人数</span>
            <strong>{state.students.length}</strong>
          </article>
          <article className="hero-stat-card">
            <span>材料总数</span>
            <strong>{totalFiles}</strong>
          </article>
        </div>
      </header>

      <main className="content-shell">
        <TeacherDashboard
          selectedBatch={selectedBatch}
          state={state}
          onCreateDiagnosisBatch={handleCreateDiagnosisBatch}
          onCreateStudent={handleCreateStudent}
          onLoadBatch={handleLoadBatch}
          onSelectStudent={handleSelectStudent}
          onUploadFiles={handleUploadFiles}
        />
      </main>
    </div>
  )
}

export default App
