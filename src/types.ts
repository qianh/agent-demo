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

// ── 知识库类型 ──────────────────────────────────────────────────────────────────

export type DocType = 'textbook' | 'exercise' | 'note'
export type DocProcessStatus = 'pending' | 'processing' | 'ready' | 'failed'

export interface KBDocument {
  id: number
  kbId: number
  docType: DocType
  filename: string
  mimeType: string
  processStatus: DocProcessStatus
  chunkCount: number
  uploadedAt: string
}

export interface KnowledgeBase {
  id: number
  name: string
  subject: string
  description: string
  documentCount: number
  createdAt: string
}

export interface KnowledgeBaseDetail extends KnowledgeBase {
  documents: KBDocument[]
}

// ── 试卷类型 ────────────────────────────────────────────────────────────────────

export type QuestionType = 'single_choice' | 'multiple_choice' | 'fill_blank' | 'short_answer'
export type QuestionSource = 'ai_generated' | 'kb_extracted'
export type Difficulty = 'easy' | 'medium' | 'hard'
export type GenerationMode = 'mixed' | 'ai_only' | 'extract_only'
export type PaperStatus = 'generating' | 'ready' | 'failed'

export interface ExamQuestion {
  id: number
  paperId: number
  orderIndex: number
  questionType: QuestionType
  source: QuestionSource
  chunkId: number | null
  stem: string
  options: string[]
  answer: string
  explanation: string
  topicTag: string | null
  difficulty: Difficulty
  isModified: boolean
  modifiedAt: string | null
}

export interface ExamConfig {
  questionCount: number
  aiRatio: number
  difficulty: string
  targetStudentIds: number[]
  manualWeakPoints: string[]
}

export interface ExamPaperSummary {
  id: number
  kbId: number
  title: string
  generationMode: GenerationMode
  status: PaperStatus
  config: ExamConfig
  questionCount: number
  createdAt: string
}

export interface ExamPaperDetail extends ExamPaperSummary {
  questions: ExamQuestion[]
}
