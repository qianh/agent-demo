import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { DemoState } from '../../types'
import { TeacherDashboard } from './TeacherDashboard'

const state: DemoState = {
  classroomName: '默认班级',
  activeStudentId: 1,
  weakPointCounts: [
    { label: '遗传规律', count: 1 },
    { label: '概念辨析', count: 1 },
  ],
  students: [
    {
      id: 1,
      name: '林知远',
      className: '默认班级',
      usageCount: 6,
      fileCount: 2,
      diagnosisCount: 3,
      lastActiveAt: '2026-03-27T18:40:00+00:00',
      weakPoints: ['遗传规律', '概念辨析'],
      frequentErrors: ['概念混淆', '遗传推理链断裂'],
    },
    {
      id: 2,
      name: '周亦安',
      className: '默认班级',
      usageCount: 4,
      fileCount: 1,
      diagnosisCount: 1,
      lastActiveAt: '2026-03-27T17:10:00+00:00',
      weakPoints: ['图表解读'],
      frequentErrors: ['图表信息提取偏差'],
    },
  ],
  selectedStudent: {
    id: 1,
    name: '林知远',
    className: '默认班级',
    usageCount: 6,
    fileCount: 2,
    diagnosisCount: 3,
    lastActiveAt: '2026-03-27T18:40:00+00:00',
    weakPoints: ['遗传规律', '概念辨析'],
    frequentErrors: ['概念混淆', '遗传推理链断裂'],
    scores: { concept: 58, genetics: 52, experiment: 71, chart: 66 },
    files: [
      {
        id: 11,
        filename: 'paper-1.png',
        mimeType: 'image/png',
        uploadedAt: '2026-03-27T15:00:00+00:00',
        lastDiagnosedAt: '2026-03-27T16:00:00+00:00',
        diagnosisCount: 2,
        latestStatus: '已诊断',
        latestBatchId: 101,
      },
      {
        id: 12,
        filename: 'paper-2.jpg',
        mimeType: 'image/jpeg',
        uploadedAt: '2026-03-27T15:30:00+00:00',
        lastDiagnosedAt: null,
        diagnosisCount: 0,
        latestStatus: '未诊断',
        latestBatchId: null,
      },
    ],
    batches: [
      {
        id: 101,
        batchName: '第一次作业诊断',
        fileCount: 1,
        successCount: 1,
        failedCount: 0,
        summary: '已汇总第一次作业诊断',
        weakPoints: ['遗传规律'],
        commonErrors: ['遗传推理链断裂'],
        createdAt: '2026-03-27T16:00:00+00:00',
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
        createdAt: '2026-03-27T16:00:00+00:00',
      },
    ],
  },
}

describe('TeacherDashboard', () => {
  it('shows teacher workspace details for the selected student', () => {
    render(
      <TeacherDashboard
        selectedBatch={null}
        state={state}
        onCreateDiagnosisBatch={vi.fn()}
        onCreateStudent={vi.fn()}
        onLoadBatch={vi.fn()}
        onSelectStudent={vi.fn()}
        onUploadFiles={vi.fn()}
      />
    )

    expect(screen.getByText('班级薄弱点分布')).toBeInTheDocument()
    expect(screen.getByText('文件库')).toBeInTheDocument()
    expect(screen.getByText('批次诊断')).toBeInTheDocument()
    expect(screen.getByText('最近诊断记录')).toBeInTheDocument()
    expect(screen.getAllByText('paper-1.png').length).toBeGreaterThan(0)
  })

  it('supports selecting students, uploading files, and starting a diagnosis batch', async () => {
    const onSelectStudent = vi.fn().mockResolvedValue(undefined)
    const onUploadFiles = vi.fn().mockResolvedValue(undefined)
    const onCreateDiagnosisBatch = vi.fn().mockResolvedValue(undefined)

    render(
      <TeacherDashboard
        selectedBatch={null}
        state={state}
        onCreateDiagnosisBatch={onCreateDiagnosisBatch}
        onCreateStudent={vi.fn()}
        onLoadBatch={vi.fn()}
        onSelectStudent={onSelectStudent}
        onUploadFiles={onUploadFiles}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: '切换到 周亦安' }))
    expect(onSelectStudent).toHaveBeenCalledWith(2)

    const uploadFile = new File(['biology'], 'paper-3.png', { type: 'image/png' })
    fireEvent.change(screen.getByLabelText('上传学生文件'), {
      target: { files: [uploadFile] },
    })
    fireEvent.click(screen.getByRole('button', { name: '上传文件' }))
    expect(onUploadFiles).toHaveBeenCalledWith(1, [uploadFile])

    fireEvent.change(screen.getByLabelText('批次名称'), {
      target: { value: '第二次作业诊断' },
    })
    fireEvent.click(screen.getByLabelText('选择文件 paper-1.png'))
    fireEvent.click(screen.getByLabelText('选择文件 paper-2.jpg'))
    fireEvent.click(screen.getByRole('button', { name: '开始批量诊断' }))

    expect(onCreateDiagnosisBatch).toHaveBeenCalledWith(1, '第二次作业诊断', [11, 12])
  })
})
