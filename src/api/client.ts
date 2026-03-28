import type {
  DemoState,
  DiagnosisBatchDetail,
  DiagnosisRecord,
  StudentDetail,
  StudentFileRecord,
  StudentSummary,
} from '../types'
import type {
  BackendBatchMutationResponse,
  BackendBootstrapResponse,
  BackendDiagnosisBatchDetail,
  BackendDiagnosisRecord,
  BackendStudentDetail,
  BackendStudentMutationResponse,
  BackendTeacherOverview,
} from './types'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const isFormData = init?.body instanceof FormData
  const response = await fetch(path, {
    headers: isFormData
      ? init?.headers
      : {
          'Content-Type': 'application/json',
          ...(init?.headers ?? {}),
        },
    ...init,
  })

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`)
  }

  return response.json() as Promise<T>
}

function mapStudentSummary(student: BackendTeacherOverview['students'][number]): StudentSummary {
  return {
    id: student.id,
    name: student.name,
    className: student.class_name,
    usageCount: student.usage_count,
    fileCount: student.file_count,
    diagnosisCount: student.diagnosis_count,
    lastActiveAt: student.last_active_at ?? '暂无记录',
    weakPoints: student.weak_points,
    frequentErrors: student.frequent_errors as StudentSummary['frequentErrors'],
  }
}

function mapDiagnosisRecord(record: BackendDiagnosisRecord): DiagnosisRecord {
  return {
    id: record.id,
    batchId: record.batch_id,
    batchName: record.batch_name,
    studentFileId: record.student_file_id,
    filename: record.filename,
    status: record.status,
    topic: record.topic,
    errorTag: record.error_tag as DiagnosisRecord['errorTag'],
    mastery: record.mastery,
    explanation: record.explanation,
    suggestion: record.suggestion,
    weakPoints: record.weak_points,
    failureReason: record.failure_reason,
    createdAt: record.created_at ?? '',
  }
}

function mapStudentFile(file: BackendStudentDetail['files'][number]): StudentFileRecord {
  return {
    id: file.id,
    filename: file.filename,
    mimeType: file.mime_type,
    uploadedAt: file.uploaded_at ?? '',
    lastDiagnosedAt: file.last_diagnosed_at,
    diagnosisCount: file.diagnosis_count,
    latestStatus: file.latest_status,
    latestBatchId: file.latest_batch_id,
  }
}

function mapBatchDetail(batch: BackendDiagnosisBatchDetail): DiagnosisBatchDetail {
  return {
    id: batch.id,
    batchName: batch.batch_name,
    fileCount: batch.file_count,
    successCount: batch.success_count,
    failedCount: batch.failed_count,
    summary: batch.summary,
    weakPoints: batch.weak_points,
    commonErrors: batch.common_errors,
    createdAt: batch.created_at ?? '',
    diagnoses: batch.diagnoses.map(mapDiagnosisRecord),
  }
}

function mapStudentDetail(detail: BackendStudentDetail): StudentDetail {
  return {
    id: detail.id,
    name: detail.name,
    className: detail.class_name,
    usageCount: detail.usage_count,
    fileCount: detail.files.length,
    diagnosisCount: detail.recent_diagnoses.length,
    lastActiveAt: detail.last_active_at ?? '暂无记录',
    weakPoints: detail.weak_points,
    frequentErrors: detail.frequent_errors as StudentDetail['frequentErrors'],
    scores: detail.scores,
    files: detail.files.map(mapStudentFile),
    batches: detail.batches.map((batch) => ({
      id: batch.id,
      batchName: batch.batch_name,
      fileCount: batch.file_count,
      successCount: batch.success_count,
      failedCount: batch.failed_count,
      summary: batch.summary,
      weakPoints: batch.weak_points,
      commonErrors: batch.common_errors,
      createdAt: batch.created_at ?? '',
    })),
    recentDiagnoses: detail.recent_diagnoses.map(mapDiagnosisRecord),
  }
}

function buildState(
  teacherOverview: BackendTeacherOverview,
  selectedStudent: BackendStudentDetail | null,
  activeStudentId: number | null,
): DemoState {
  return {
    classroomName: teacherOverview.classroom?.name ?? null,
    activeStudentId,
    weakPointCounts: teacherOverview.weak_point_counts,
    students: teacherOverview.students.map(mapStudentSummary),
    selectedStudent: selectedStudent ? mapStudentDetail(selectedStudent) : null,
  }
}

export async function loadBootstrap(preferredStudentId?: number): Promise<DemoState> {
  const payload = await request<BackendBootstrapResponse>('/api/bootstrap')
  let selectedStudent = payload.selected_student
  let activeStudentId = payload.active_student_id

  if (
    preferredStudentId !== undefined &&
    preferredStudentId !== null &&
    preferredStudentId !== payload.active_student_id &&
    payload.teacher_overview.students.some((student) => student.id === preferredStudentId)
  ) {
    selectedStudent = await request<BackendStudentDetail>(`/api/students/${preferredStudentId}`)
    activeStudentId = preferredStudentId
  }

  return buildState(payload.teacher_overview, selectedStudent, activeStudentId)
}

export async function createStudent(name: string): Promise<DemoState> {
  const created = await request<{ id: number }>('/api/students', {
    method: 'POST',
    body: JSON.stringify({ name }),
  })
  return loadBootstrap(created.id)
}

export async function selectStudent(studentId: number): Promise<DemoState> {
  return loadBootstrap(studentId)
}

export async function uploadStudentFiles(studentId: number, files: File[]): Promise<DemoState> {
  const body = new FormData()
  files.forEach((file) => body.append('files', file))

  const payload = await request<BackendStudentMutationResponse>(`/api/students/${studentId}/files`, {
    method: 'POST',
    body,
  })
  return buildState(payload.teacher_overview, payload.student_detail, studentId)
}

export async function createDiagnosisBatch(
  studentId: number,
  batchName: string,
  fileIds: number[],
): Promise<{ state: DemoState; batch: DiagnosisBatchDetail }> {
  const payload = await request<BackendBatchMutationResponse>(`/api/students/${studentId}/diagnosis-batches`, {
    method: 'POST',
    body: JSON.stringify({
      batch_name: batchName,
      file_ids: fileIds,
    }),
  })
  return {
    state: buildState(payload.teacher_overview, payload.student_detail, studentId),
    batch: mapBatchDetail(payload.batch),
  }
}

export async function loadDiagnosisBatch(
  studentId: number,
  batchId: number,
): Promise<DiagnosisBatchDetail> {
  const payload = await request<BackendDiagnosisBatchDetail>(`/api/students/${studentId}/batches/${batchId}`)
  return mapBatchDetail(payload)
}

export async function resetBackendDemo(): Promise<DemoState> {
  const payload = await request<BackendBootstrapResponse>('/api/admin/reset', {
    method: 'POST',
  })
  return buildState(payload.teacher_overview, payload.selected_student, payload.active_student_id)
}
