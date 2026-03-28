import { useEffect, useState } from 'react'

import {
  createStudent,
  deleteStudent,
  loadBootstrap,
  resetBackendDemo,
  selectStudent,
  updateStudent,
} from './api/client'
import { TeacherDashboard } from './components/teacher/TeacherDashboard'
import type { DemoState } from './types'

function App() {
  const [state, setState] = useState<DemoState | null>(null)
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
  }

  const handleUpdateStudent = async (studentId: number, name: string) => {
    const nextState = await updateStudent(studentId, name)
    setState(nextState)
  }

  const handleDeleteStudent = async (studentId: number) => {
    const nextState = await deleteStudent(studentId)
    setState(nextState)
  }

  const handleSelectStudent = async (studentId: number) => {
    const nextState = await selectStudent(studentId)
    setState(nextState)
  }

  const handleReset = async () => {
    const nextState = await resetBackendDemo()
    setState(nextState)
  }
  void handleReset // exposed for future use

  if (!state) {
    return (
      <div className="app-shell">
        <header className="hero-shell">
          <div className="hero-copy">
            <span className="eyebrow">Teacher Demo</span>
            <h1>教师个人工作台</h1>
            <p className="hero-text">{error ?? '正在连接本地后端并加载教师工作台...'}</p>
          </div>
        </header>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <header className="hero-shell">
        <div className="hero-copy">
          <span className="eyebrow">Teacher Demo</span>
          <h1>教师个人工作台</h1>
          <p className="hero-text">
            智能管理学生学情，精准诊断薄弱点，个性化生成练习试卷。
          </p>
        </div>
      </header>

      <main className="content-shell">
        <TeacherDashboard
          state={state}
          onCreateStudent={handleCreateStudent}
          onUpdateStudent={handleUpdateStudent}
          onDeleteStudent={handleDeleteStudent}
          onSelectStudent={handleSelectStudent}
          onStateChange={setState}
        />
      </main>
    </div>
  )
}

export default App
