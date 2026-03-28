import type { StudentScores } from '../../types'

interface RadarChartProps {
  scores: StudentScores
}

const scoreEntries: Array<[keyof StudentScores, string]> = [
  ['concept',    '概念辨析'],
  ['genetics',   '遗传规律'],
  ['experiment', '实验分析'],
  ['chart',      '图表解读'],
]

const CX = 120
const CY = 112
const MAX_R = 72

function buildPolygon(scores: StudentScores, cx = CX, cy = CY) {
  return scoreEntries
    .map(([key], i) => {
      const angle = -Math.PI / 2 + (i * Math.PI * 2) / scoreEntries.length
      const r = (scores[key] / 100) * MAX_R
      return `${(cx + Math.cos(angle) * r).toFixed(2)},${(cy + Math.sin(angle) * r).toFixed(2)}`
    })
    .join(' ')
}

function buildGridPolygon(ratio: number) {
  return scoreEntries
    .map((_, i) => {
      const angle = -Math.PI / 2 + (i * Math.PI * 2) / scoreEntries.length
      const r = MAX_R * ratio
      return `${(CX + Math.cos(angle) * r).toFixed(2)},${(CY + Math.sin(angle) * r).toFixed(2)}`
    })
    .join(' ')
}

export function RadarChart({ scores }: RadarChartProps) {
  const LABEL_R = MAX_R + 22

  const labels = scoreEntries.map(([key, label], i) => {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / scoreEntries.length
    const lx = CX + Math.cos(angle) * LABEL_R
    const ly = CY + Math.sin(angle) * LABEL_R
    const anchor: 'middle' | 'start' | 'end' =
      Math.abs(Math.cos(angle)) < 0.12 ? 'middle'
      : Math.cos(angle) > 0 ? 'start'
      : 'end'
    return { key, label, lx, ly, anchor, score: scores[key] }
  })

  const axisLines = scoreEntries.map((_, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / scoreEntries.length
    return {
      x2: (CX + Math.cos(angle) * MAX_R).toFixed(2),
      y2: (CY + Math.sin(angle) * MAX_R).toFixed(2),
    }
  })

  const dotPoints = scoreEntries.map(([key], i) => {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / scoreEntries.length
    const r = (scores[key] / 100) * MAX_R
    return {
      key,
      cx: (CX + Math.cos(angle) * r).toFixed(2),
      cy: (CY + Math.sin(angle) * r).toFixed(2),
    }
  })

  return (
    <section className="teacher-card">
      <div className="section-header">
        <h3>能力雷达图</h3>
      </div>
      <svg
        aria-label="能力雷达图"
        className="radar-chart"
        viewBox="0 -10 240 248"
        role="img"
      >
        {/* Grid polygons */}
        {[0.33, 0.66, 1].map((ratio) => (
          <polygon
            key={ratio}
            points={buildGridPolygon(ratio)}
            fill="none"
            stroke={ratio === 1 ? 'rgba(0,0,0,0.12)' : 'rgba(0,0,0,0.06)'}
            strokeWidth="1"
          />
        ))}

        {/* Axis lines */}
        {axisLines.map((line, i) => (
          <line
            key={i}
            x1={CX} y1={CY}
            x2={line.x2} y2={line.y2}
            stroke="rgba(0,0,0,0.08)"
            strokeWidth="1"
          />
        ))}

        {/* Data polygon */}
        <polygon className="radar-polygon" points={buildPolygon(scores)} />

        {/* Data point dots */}
        {dotPoints.map(({ key, cx, cy }) => (
          <circle
            key={key}
            cx={cx} cy={cy}
            r="3.5"
            fill="#0071e3"
            stroke="white"
            strokeWidth="1.5"
          />
        ))}

        {/* Axis labels */}
        {labels.map(({ key, label, lx, ly, anchor, score }) => (
          <g key={key}>
            <text
              x={lx} y={ly - 4}
              textAnchor={anchor}
              fill="#6e6e73"
              fontSize="10"
              fontFamily="-apple-system, sans-serif"
            >
              {label}
            </text>
            <text
              x={lx} y={ly + 10}
              textAnchor={anchor}
              fill="#1d1d1f"
              fontSize="12"
              fontFamily="SF Mono, ui-monospace, monospace"
              fontWeight="600"
            >
              {score}
            </text>
          </g>
        ))}

        {/* Center */}
        <circle cx={CX} cy={CY} r="2.5" fill="rgba(0,0,0,0.2)" />
      </svg>

      <div className="score-grid">
        {scoreEntries.map(([key, label]) => (
          <div key={key} className="score-item">
            <span>{label}</span>
            <strong>{scores[key]}</strong>
          </div>
        ))}
      </div>
    </section>
  )
}
