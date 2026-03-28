import type { WeakPointCount } from '../../types'

interface ClassOverviewProps {
  studentCount: number
  weakPointCounts: WeakPointCount[]
}

export function ClassOverview({ studentCount, weakPointCounts }: ClassOverviewProps) {
  return (
    <section className="teacher-card">
      <div className="section-header">
        <h2>班级薄弱点分布</h2>
        <span>{studentCount} 名学生</span>
      </div>
      {weakPointCounts.length === 0 ? (
        <p className="hero-text">当前还没有足够的诊断数据。</p>
      ) : (
        <div className="metric-grid">
          {weakPointCounts.map((item) => (
            <article key={item.label} className="metric-card">
              <div className="metric-title">{item.label}</div>
              <strong>{item.count} 人</strong>
              <div className="bar-track">
                <span
                  className="bar-fill"
                  style={{ width: `${studentCount > 0 ? (item.count / studentCount) * 100 : 0}%` }}
                />
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
