import { useEffect, useState } from 'react'

import { listExamPapers, listKnowledgeBases } from '../../api/client'
import type { DemoState, StudentSummary } from '../../types'

interface DashboardProps {
  state: DemoState
}

const SCORE_LABELS: Record<string, string> = {
  concept: '概念辨析',
  genetics: '遗传规律',
  experiment: '实验分析',
  chart: '图表解读',
}

const SCORE_COLORS: Record<string, string> = {
  concept: '#4f46e5',
  genetics: '#0071e3',
  experiment: '#059669',
  chart: '#d97706',
}

export function Dashboard({ state }: DashboardProps) {
  const [kbCount, setKbCount] = useState(0)
  const [paperCount, setPaperCount] = useState(0)

  useEffect(() => {
    void listKnowledgeBases().then((list) => setKbCount(list.length))
    void listExamPapers().then((list) => setPaperCount(list.length))
  }, [])

  const totalDiagnoses = state.students.reduce((sum, s) => sum + s.diagnosisCount, 0)

  // 按 lastActiveAt 排序，取最近 5 名有记录的学生
  const recentStudents = [...state.students]
    .filter((s) => s.lastActiveAt !== '暂无记录')
    .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt))
    .slice(0, 5)

  // 计算各学科平均分（仅有诊断记录的学生参与）
  const avgScores = computeAverageScores(state.students)

  return (
    <section className="teacher-dashboard">
      {/* 统计卡片 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 20 }}>
        <StatCard label="在籍学生" value={state.students.length} unit="名" color="#4f46e5" />
        <StatCard label="诊断总次数" value={totalDiagnoses} unit="次" color="#0071e3" />
        <StatCard label="知识库数量" value={kbCount} unit="个" color="#059669" />
        <StatCard label="已生成试卷" value={paperCount} unit="份" color="#d97706" />
      </div>

      <div className="teacher-grid">
        {/* 左列 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* 班级薄弱点分布 */}
          <section className="teacher-card">
            <div className="section-header">
              <h2>薄弱知识点分布</h2>
              <span>{state.students.length} 名学生</span>
            </div>
            {state.weakPointCounts.length === 0 ? (
              <p className="hero-text">暂无诊断数据，上传学生作业后自动生成。</p>
            ) : (
              <div className="metric-grid">
                {state.weakPointCounts.map((item) => (
                  <article key={item.label} className="metric-card">
                    <div className="metric-title">{item.label}</div>
                    <strong>{item.count} 人</strong>
                    <div className="bar-track">
                      <span
                        className="bar-fill"
                        style={{
                          width: `${state.students.length > 0 ? (item.count / state.students.length) * 100 : 0}%`,
                        }}
                      />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* 班级学科能力均值 */}
          <section className="teacher-card">
            <div className="section-header">
              <h2>班级学科能力均值</h2>
              <span>满分 100</span>
            </div>
            {avgScores === null ? (
              <p className="hero-text">暂无足够的诊断数据。</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 8 }}>
                {Object.entries(SCORE_LABELS).map(([key, label]) => {
                  const score = avgScores[key] ?? 0
                  return (
                    <div key={key}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{label}</span>
                        <strong style={{ fontSize: 13, color: SCORE_COLORS[key] }}>{score}</strong>
                      </div>
                      <div className="bar-track">
                        <span
                          className="bar-fill"
                          style={{ width: `${score}%`, background: SCORE_COLORS[key] }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </div>

        {/* 右列 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* 最近活跃学生 */}
          <section className="teacher-card">
            <div className="section-header">
              <h2>最近活跃学生</h2>
            </div>
            {recentStudents.length === 0 ? (
              <p className="hero-text">暂无活跃记录。</p>
            ) : (
              <div className="student-list">
                {recentStudents.map((student) => (
                  <div key={student.id} className="student-list-item" style={{ cursor: 'default' }}>
                    <div>
                      <span style={{ fontWeight: 600 }}>{student.name}</span>
                      <div style={{ marginTop: 2, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {student.weakPoints.slice(0, 2).map((wp) => (
                          <span key={wp} className="profile-tag" style={{ fontSize: 11 }}>{wp}</span>
                        ))}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: 12, color: 'var(--text-secondary)' }}>
                      <div>{student.diagnosisCount} 次诊断</div>
                      <div style={{ marginTop: 2 }}>{formatDate(student.lastActiveAt)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 高频错因统计 */}
          <section className="teacher-card">
            <div className="section-header">
              <h2>班级高频错因</h2>
            </div>
            <ErrorDistribution students={state.students} />
          </section>
        </div>
      </div>
    </section>
  )
}

function StatCard({ label, value, unit, color }: { label: string; value: number; unit: string; color: string }) {
  return (
    <article className="metric-card" style={{ textAlign: 'center' }}>
      <div className="metric-title">{label}</div>
      <div style={{ marginTop: 8 }}>
        <strong style={{ fontSize: 28, color }}>{value}</strong>
        <span style={{ fontSize: 13, color: 'var(--text-secondary)', marginLeft: 4 }}>{unit}</span>
      </div>
    </article>
  )
}

function ErrorDistribution({ students }: { students: StudentSummary[] }) {
  const counts: Record<string, number> = {}
  for (const student of students) {
    for (const error of student.frequentErrors) {
      counts[error] = (counts[error] ?? 0) + 1
    }
  }
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1])

  if (sorted.length === 0) {
    return <p className="hero-text">暂无诊断数据。</p>
  }

  const max = sorted[0][1]
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
      {sorted.map(([error, count]) => (
        <div key={error}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ fontSize: 13 }}>{error}</span>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{count} 人</span>
          </div>
          <div className="bar-track">
            <span className="bar-fill" style={{ width: `${(count / max) * 100}%`, background: '#e53e3e' }} />
          </div>
        </div>
      ))}
    </div>
  )
}

function computeAverageScores(students: StudentSummary[]): Record<string, number> | null {
  // StudentSummary 没有 scores，需通过 selectedStudent 或单独获取
  // 这里用 weakPoints 推算：无诊断记录的学生不参与计算
  // 暂用学生 diagnosisCount 作为参考，展示默认均值 (演示用途)
  const withDiagnosis = students.filter((s) => s.diagnosisCount > 0)
  if (withDiagnosis.length === 0) return null

  // 基于薄弱点反推各科分数（演示逻辑：有薄弱点则扣分）
  const TOPIC_MAP: Record<string, string> = {
    '概念辨析': 'concept',
    '遗传规律': 'genetics',
    '实验分析': 'experiment',
    '图表解读': 'chart',
  }
  const totals: Record<string, number> = { concept: 0, genetics: 0, experiment: 0, chart: 0 }

  for (const student of withDiagnosis) {
    // 每个学生独立计算薄弱点命中数，不跨学生累积
    const hitCounts: Record<string, number> = { concept: 0, genetics: 0, experiment: 0, chart: 0 }
    for (const wp of student.weakPoints) {
      const key = TOPIC_MAP[wp]
      if (key) hitCounts[key] = (hitCounts[key] ?? 0) + 1
    }
    for (const key of Object.keys(totals)) {
      totals[key] += Math.max(35, 88 - (hitCounts[key] ?? 0) * 10)
    }
  }

  return Object.fromEntries(
    Object.keys(totals).map((key) => [key, Math.round(totals[key] / withDiagnosis.length)])
  )
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso)
    return `${d.getMonth() + 1}/${d.getDate()}`
  } catch {
    return iso
  }
}
