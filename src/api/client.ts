import type {
  DemoState,
  DiagnosisBatchDetail,
  DiagnosisRecord,
  ExamPaperDetail,
  ExamPaperSummary,
  ExamQuestion,
  KBDocument,
  KnowledgeBase,
  KnowledgeBaseDetail,
  StudentDetail,
  StudentFileRecord,
  StudentSummary,
} from '../types'
import type {
  BackendBatchMutationResponse,
  BackendBootstrapResponse,
  BackendDiagnosisBatchDetail,
  BackendDiagnosisRecord,
  BackendExamPaperDetail,
  BackendExamPaperSummary,
  BackendExamQuestion,
  BackendKBDetail,
  BackendKBDocument,
  BackendKnowledgeBase,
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

export async function updateStudent(studentId: number, name: string): Promise<DemoState> {
  await request(`/api/students/${studentId}`, {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  })
  return loadBootstrap(studentId)
}

export async function deleteStudent(studentId: number): Promise<DemoState> {
  await request(`/api/students/${studentId}`, { method: 'DELETE' })
  return loadBootstrap()
}

export async function resetBackendDemo(): Promise<DemoState> {
  const payload = await request<BackendBootstrapResponse>('/api/admin/reset', {
    method: 'POST',
  })
  return buildState(payload.teacher_overview, payload.selected_student, payload.active_student_id)
}

// ── 知识库 API ─────────────────────────────────────────────────────────────────

function mapKBDocument(doc: BackendKBDocument): KBDocument {
  return {
    id: doc.id,
    kbId: doc.kb_id,
    docType: doc.doc_type,
    filename: doc.filename,
    mimeType: doc.mime_type,
    processStatus: doc.process_status,
    chunkCount: doc.chunk_count,
    uploadedAt: doc.uploaded_at ?? '',
  }
}

function mapKnowledgeBase(kb: BackendKnowledgeBase): KnowledgeBase {
  return {
    id: kb.id,
    name: kb.name,
    subject: kb.subject,
    description: kb.description,
    documentCount: kb.document_count,
    createdAt: kb.created_at ?? '',
  }
}

function mapKBDetail(kb: BackendKBDetail): KnowledgeBaseDetail {
  return {
    ...mapKnowledgeBase(kb),
    documents: kb.documents.map(mapKBDocument),
  }
}

export async function listKnowledgeBases(): Promise<KnowledgeBase[]> {
  const data = await request<BackendKnowledgeBase[]>('/api/kb')
  return data.map(mapKnowledgeBase)
}

export async function createKnowledgeBase(payload: {
  name: string
  subject?: string
  description?: string
}): Promise<KnowledgeBase> {
  const data = await request<BackendKnowledgeBase>('/api/kb', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return mapKnowledgeBase(data)
}

export async function loadKBDetail(kbId: number): Promise<KnowledgeBaseDetail> {
  const data = await request<BackendKBDetail>(`/api/kb/${kbId}`)
  return mapKBDetail(data)
}

export async function deleteKnowledgeBase(kbId: number): Promise<void> {
  await request(`/api/kb/${kbId}`, { method: 'DELETE' })
}

export async function uploadKBDocument(
  kbId: number,
  file: File,
  docType: 'textbook' | 'exercise' | 'note',
): Promise<KBDocument> {
  const body = new FormData()
  body.append('file', file)
  const data = await request<BackendKBDocument>(
    `/api/kb/${kbId}/documents?doc_type=${docType}`,
    { method: 'POST', body },
  )
  return mapKBDocument(data)
}

export async function deleteKBDocument(kbId: number, docId: number): Promise<void> {
  await request(`/api/kb/${kbId}/documents/${docId}`, { method: 'DELETE' })
}

// ── 试卷 API ──────────────────────────────────────────────────────────────────

function mapExamQuestion(q: BackendExamQuestion): ExamQuestion {
  return {
    id: q.id,
    paperId: q.paper_id,
    orderIndex: q.order_index,
    questionType: q.question_type,
    source: q.source,
    chunkId: q.chunk_id,
    stem: q.stem,
    options: q.options,
    answer: q.answer,
    explanation: q.explanation,
    topicTag: q.topic_tag,
    difficulty: q.difficulty,
    isModified: q.is_modified,
    modifiedAt: q.modified_at,
  }
}

function mapExamPaperSummary(p: BackendExamPaperSummary): ExamPaperSummary {
  return {
    id: p.id,
    kbId: p.kb_id,
    title: p.title,
    generationMode: p.generation_mode,
    status: p.status,
    config: {
      questionCount: p.config.question_count,
      aiRatio: p.config.ai_ratio,
      difficulty: p.config.difficulty,
      targetStudentIds: p.config.target_student_ids,
      manualWeakPoints: p.config.manual_weak_points,
    },
    questionCount: p.question_count,
    createdAt: p.created_at ?? '',
  }
}

function mapExamPaperDetail(p: BackendExamPaperDetail): ExamPaperDetail {
  return {
    ...mapExamPaperSummary(p),
    questions: p.questions.map(mapExamQuestion),
  }
}

export async function createExamPaper(payload: {
  kb_id: number
  title: string
  question_count?: number
  ai_ratio?: number
  generation_mode?: string
  difficulty?: string
  target_student_ids?: number[]
  manual_weak_points?: string[]
}): Promise<ExamPaperDetail> {
  const data = await request<BackendExamPaperDetail>('/api/exam-papers', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return mapExamPaperDetail(data)
}

export async function listExamPapers(kbId?: number): Promise<ExamPaperSummary[]> {
  const url = kbId !== undefined ? `/api/exam-papers?kb_id=${kbId}` : '/api/exam-papers'
  const data = await request<BackendExamPaperSummary[]>(url)
  return data.map(mapExamPaperSummary)
}

export async function loadExamPaper(paperId: number): Promise<ExamPaperDetail> {
  const data = await request<BackendExamPaperDetail>(`/api/exam-papers/${paperId}`)
  return mapExamPaperDetail(data)
}

export async function patchExamQuestion(
  paperId: number,
  questionId: number,
  patch: { stem?: string; options?: string[]; answer?: string; explanation?: string },
): Promise<ExamQuestion> {
  const data = await request<BackendExamQuestion>(
    `/api/exam-papers/${paperId}/questions/${questionId}`,
    { method: 'PATCH', body: JSON.stringify(patch) },
  )
  return mapExamQuestion(data)
}

export async function reorderExamQuestions(
  paperId: number,
  questionIds: number[],
): Promise<ExamPaperDetail> {
  const data = await request<BackendExamPaperDetail>(
    `/api/exam-papers/${paperId}/questions/reorder`,
    { method: 'POST', body: JSON.stringify({ question_ids: questionIds }) },
  )
  return mapExamPaperDetail(data)
}
