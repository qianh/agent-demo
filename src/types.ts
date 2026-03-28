export type ErrorTag =
  | '概念混淆'
  | '遗传推理链断裂'
  | '审题遗漏条件'
  | '术语表达不准'
  | '图表信息提取偏差'

export type MasteryLevel = '薄弱' | '待巩固' | '良好'
export type FileStatus = '未诊断' | '已诊断' | '诊断失败'
export type DiagnosisStatus = '已完成' | '失败'

export interface WeakPointCount {
  label: string
  count: number
}

export interface StudentScores {
  concept: number
  genetics: number
  experiment: number
  chart: number
}

export interface StudentSummary {
  id: number
  name: string
  className: string
  usageCount: number
  fileCount: number
  diagnosisCount: number
  lastActiveAt: string
  weakPoints: string[]
  frequentErrors: ErrorTag[]
}

export interface StudentFileRecord {
  id: number
  filename: string
  mimeType: string
  uploadedAt: string
  lastDiagnosedAt: string | null
  diagnosisCount: number
  latestStatus: FileStatus
  latestBatchId: number | null
}

export interface DiagnosisBatchSummary {
  id: number
  batchName: string
  fileCount: number
  successCount: number
  failedCount: number
  summary: string
  weakPoints: string[]
  commonErrors: string[]
  createdAt: string
}

export interface DiagnosisRecord {
  id: number
  batchId: number
  batchName: string
  studentFileId: number
  filename: string
  status: DiagnosisStatus
  topic: string | null
  errorTag: ErrorTag | null
  mastery: MasteryLevel | null
  explanation: string | null
  suggestion: string | null
  weakPoints: string[]
  failureReason: string | null
  createdAt: string
}

export interface DiagnosisBatchDetail extends DiagnosisBatchSummary {
  diagnoses: DiagnosisRecord[]
}

export interface StudentDetail extends StudentSummary {
  scores: StudentScores
  files: StudentFileRecord[]
  batches: DiagnosisBatchSummary[]
  recentDiagnoses: DiagnosisRecord[]
}

export interface DemoState {
  classroomName: string | null
  activeStudentId: number | null
  weakPointCounts: WeakPointCount[]
  students: StudentSummary[]
  selectedStudent: StudentDetail | null
}
