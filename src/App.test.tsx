import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import App from './App'
import { createStudent, loadBootstrap, resetBackendDemo } from './api/client'
import type { DemoState, StudentDetail } from './types'

vi.mock('./api/client', () => ({
  loadBootstrap: vi.fn(),
  createStudent: vi.fn(),
  selectStudent: vi.fn(),
  uploadStudentFiles: vi.fn(),
  createDiagnosisBatch: vi.fn(),
  loadDiagnosisBatch: vi.fn(),
  resetBackendDemo: vi.fn(),
}))

const selectedStudent: StudentDetail = {
  id: 1,
  name: '林知远',
  className: '默认班级',
  usageCount: 2,
  fileCount: 2,
  diagnosisCount: 3,
  lastActiveAt: '2026-03-27T10:00:00+00:00',
  weakPoints: ['遗传规律'],
  frequentErrors: ['遗传推理链断裂'],
  scores: { concept: 78, genetics: 68, experiment: 88, chart: 84 },
  files: [
    {
      id: 11,
      filename: 'paper-1.png',
      mimeType: 'image/png',
      uploadedAt: '2026-03-27T08:00:00+00:00',
      lastDiagnosedAt: '2026-03-27T09:00:00+00:00',
      diagnosisCount: 2,
      latestStatus: '已诊断',
      latestBatchId: 101,
    },
  ],
  batches: [
    {
      id: 101,
      batchName: '第一次作业诊断',
      fileCount: 1,
      successCount: 1,
      failedCount: 0,
      summary: '已汇总林知远的第一次作业诊断',
      weakPoints: ['遗传规律'],
      commonErrors: ['遗传推理链断裂'],
      createdAt: '2026-03-27T09:00:00+00:00',
    },
  ],
  recentDiagnoses: [
    {
      id: 201,
      batchId: 101,
      batchName: '第一次作业诊断',
      studentFileId: 11,
      filename: 'paper-1.png',
      status: '已完成',
      topic: '遗传规律',
      errorTag: '遗传推理链断裂',
      mastery: '待巩固',
      explanation: '已分析文件：paper-1.png',
      suggestion: '先判断遗传方式，再列关键个体基因型。',
      weakPoints: ['遗传规律'],
      failureReason: null,
      createdAt: '2026-03-27T09:00:00+00:00',
    },
  ],
}

const bootstrapState: DemoState = {
  classroomName: '默认班级',
  activeStudentId: 1,
  weakPointCounts: [{ label: '遗传规律', count: 1 }],
  students: [
    {
      id: 1,
      name: '林知远',
      className: '默认班级',
      usageCount: 2,
      fileCount: 2,
      diagnosisCount: 3,
      lastActiveAt: '2026-03-27T10:00:00+00:00',
      weakPoints: ['遗传规律'],
      frequentErrors: ['遗传推理链断裂'],
    },
  ],
  selectedStudent,
}

const emptyBootstrapState: DemoState = {
  classroomName: '默认班级',
  activeStudentId: null,
  weakPointCounts: [],
  students: [],
  selectedStudent: null,
}

describe('App', () => {
  beforeEach(() => {
    vi.mocked(loadBootstrap).mockResolvedValue(bootstrapState)
    vi.mocked(createStudent).mockResolvedValue(bootstrapState)
    vi.mocked(resetBackendDemo).mockResolvedValue(emptyBootstrapState)
  })

  it('loads the teacher-only workspace from the backend', async () => {
    render(<App />)

    expect(await screen.findByText('高中生物教师诊断工作台')).toBeInTheDocument()
    expect(screen.getByText('学生管理')).toBeInTheDocument()
    expect(screen.getByText('文件库')).toBeInTheDocument()
    expect(screen.getByText('批次诊断')).toBeInTheDocument()
  })

  it('shows the teacher empty-state when there are no students yet', async () => {
    vi.mocked(loadBootstrap).mockResolvedValueOnce(emptyBootstrapState)

    render(<App />)

    expect(await screen.findByText('当前还没有学生')).toBeInTheDocument()
    expect(screen.getByText('先添加学生，再上传作业或试卷文件。')).toBeInTheDocument()
  })

  it('creates a student through the teacher workflow', async () => {
    vi.mocked(loadBootstrap).mockResolvedValueOnce(emptyBootstrapState)

    render(<App />)

    expect(await screen.findByText('当前还没有学生')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('学生姓名'), {
      target: { value: '林知远' },
    })
    fireEvent.click(screen.getByRole('button', { name: '添加学生' }))

    expect(createStudent).toHaveBeenCalledWith('林知远')
  })
})
