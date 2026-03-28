export interface BackendClassroom {
  id: number
  name: string
}

export interface BackendStudentListItem {
  id: number
  name: string
  class_name: string
  usage_count: number
  last_active_at: string | null
}

export interface BackendTeacherStudentCard {
  id: number
  name: string
  class_name: string
  file_count: number
  diagnosis_count: number
  usage_count: number
  last_active_at: string | null
  weak_points: string[]
  frequent_errors: string[]
}

export interface BackendScores {
  concept: number
  genetics: number
  experiment: number
  chart: number
}

export interface BackendStudentFile {
  id: number
  filename: string
  mime_type: string
  uploaded_at: string | null
  last_diagnosed_at: string | null
  diagnosis_count: number
  latest_status: '未诊断' | '已诊断' | '诊断失败'
  latest_batch_id: number | null
}

export interface BackendDiagnosisBatchSummary {
  id: number
  batch_name: string
  file_count: number
  success_count: number
  failed_count: number
  summary: string
  weak_points: string[]
  common_errors: string[]
  created_at: string | null
}

export interface BackendDiagnosisRecord {
  id: number
  batch_id: number
  batch_name: string
  student_file_id: number
  filename: string
  status: '已完成' | '失败'
  topic: string | null
  error_tag: string | null
  mastery: '薄弱' | '待巩固' | '良好' | null
  explanation: string | null
  suggestion: string | null
  weak_points: string[]
  failure_reason: string | null
  created_at: string | null
}

export interface BackendStudentDetail {
  id: number
  name: string
  class_name: string
  usage_count: number
  last_active_at: string | null
  weak_points: string[]
  frequent_errors: string[]
  scores: BackendScores
  files: BackendStudentFile[]
  batches: BackendDiagnosisBatchSummary[]
  recent_diagnoses: BackendDiagnosisRecord[]
}

export interface BackendDiagnosisBatchDetail extends BackendDiagnosisBatchSummary {
  diagnoses: BackendDiagnosisRecord[]
}

export interface BackendTeacherOverview {
  classroom: BackendClassroom | null
  weak_point_counts: Array<{ label: string; count: number }>
  students: BackendTeacherStudentCard[]
}

export interface BackendBootstrapResponse {
  classroom: BackendClassroom | null
  active_student_id: number | null
  students: BackendStudentListItem[]
  selected_student: BackendStudentDetail | null
  teacher_overview: BackendTeacherOverview
}

export interface BackendStudentMutationResponse {
  student_detail: BackendStudentDetail
  teacher_overview: BackendTeacherOverview
}

export interface BackendBatchMutationResponse extends BackendStudentMutationResponse {
  batch: BackendDiagnosisBatchDetail
}
