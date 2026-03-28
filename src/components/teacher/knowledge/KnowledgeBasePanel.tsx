import { useEffect, useRef, useState } from 'react'

import {
  createKnowledgeBase,
  deleteKBDocument,
  deleteKnowledgeBase,
  listKnowledgeBases,
  loadKBDetail,
  uploadKBDocument,
} from '../../../api/client'
import type { DocType, KnowledgeBase, KnowledgeBaseDetail } from '../../../types'

const DOC_TYPE_LABELS: Record<DocType, string> = {
  textbook: '📖 教材',
  exercise: '📝 习题库',
  note: '🗒️ 备课笔记',
}

const PROCESS_STATUS_LABELS: Record<string, string> = {
  pending: '等待处理',
  processing: '分块中...',
  ready: '✅ 已就绪',
  failed: '❌ 失败',
}

export function KnowledgeBasePanel() {
  const [kbList, setKbList] = useState<KnowledgeBase[]>([])
  const [selectedKb, setSelectedKb] = useState<KnowledgeBaseDetail | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newSubject, setNewSubject] = useState('生物')
  const [newDesc, setNewDesc] = useState('')
  const [uploadDocType, setUploadDocType] = useState<DocType>('textbook')
  const [isUploading, setIsUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void listKnowledgeBases().then(setKbList)
  }, [])

  const handleSelectKb = async (kb: KnowledgeBase) => {
    const detail = await loadKBDetail(kb.id)
    setSelectedKb(detail)
  }

  const handleCreateKb = async () => {
    if (!newName.trim()) return
    setIsCreating(true)
    const created = await createKnowledgeBase({
      name: newName.trim(),
      subject: newSubject.trim() || '生物',
      description: newDesc.trim(),
    })
    setKbList((prev) => [created, ...prev])
    setNewName('')
    setNewDesc('')
    setIsCreating(false)
  }

  const handleDeleteKb = async (kb: KnowledgeBase) => {
    if (!confirm(`确认删除知识库「${kb.name}」及其所有文档？`)) return
    await deleteKnowledgeBase(kb.id)
    setKbList((prev) => prev.filter((k) => k.id !== kb.id))
    if (selectedKb?.id === kb.id) setSelectedKb(null)
  }

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedKb || !e.target.files?.length) return
    setIsUploading(true)
    for (const file of Array.from(e.target.files)) {
      try {
        await uploadKBDocument(selectedKb.id, file, uploadDocType)
      } catch {
        // 单文件失败不阻断其他文件
      }
    }
    const refreshed = await loadKBDetail(selectedKb.id)
    setSelectedKb(refreshed)
    if (fileInputRef.current) fileInputRef.current.value = ''
    setIsUploading(false)
  }

  const handleDeleteDoc = async (docId: number) => {
    if (!selectedKb) return
    await deleteKBDocument(selectedKb.id, docId)
    const refreshed = await loadKBDetail(selectedKb.id)
    setSelectedKb(refreshed)
  }

  return (
    <section className="teacher-dashboard">
      <div className="teacher-grid">
        {/* 左侧：知识库列表 */}
        <aside className="teacher-card">
          <div className="section-header">
            <h2>知识库列表</h2>
          </div>

          {/* 创建知识库 */}
          <div className="teacher-section">
            <label className="input-label">新建知识库</label>
            <input
              className="question-input"
              placeholder="知识库名称（如：高中生物必修一）"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void handleCreateKb() }}
            />
            <input
              className="question-input"
              placeholder="学科（默认：生物）"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              style={{ marginTop: 6 }}
            />
            <input
              className="question-input"
              placeholder="描述（可选）"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              style={{ marginTop: 6 }}
            />
            <button
              className="primary-button"
              disabled={isCreating || !newName.trim()}
              onClick={() => void handleCreateKb()}
              type="button"
              style={{ marginTop: 8 }}
            >
              {isCreating ? '创建中...' : '+ 创建知识库'}
            </button>
          </div>

          {/* 知识库列表 */}
          <div className="student-list">
            {kbList.length === 0 && <p className="hero-text">暂无知识库，请先创建。</p>}
            {kbList.map((kb) => (
              <div
                key={kb.id}
                className={`student-list-item ${selectedKb?.id === kb.id ? 'is-active' : ''}`}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', cursor: 'pointer', flex: 1, textAlign: 'left', padding: 0 }}
                  onClick={() => void handleSelectKb(kb)}
                >
                  <span>{kb.name}</span>
                  <span style={{ fontSize: 12, color: '#888' }}>{kb.subject} · {kb.documentCount} 份文档</span>
                </button>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#e53e3e', fontSize: 16 }}
                  title="删除知识库"
                  onClick={() => void handleDeleteKb(kb)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </aside>

        {/* 右侧：知识库详情 */}
        <div className="teacher-detail-column">
          {!selectedKb ? (
            <section className="teacher-card">
              <div className="section-header"><h2>请选择一个知识库</h2></div>
              <p className="hero-text">在左侧选择知识库，查看并管理其中的文档。</p>
            </section>
          ) : (
            <>
              <section className="teacher-card">
                <div className="section-header">
                  <div>
                    <h2>{selectedKb.name}</h2>
                    <p>{selectedKb.subject}{selectedKb.description ? ` · ${selectedKb.description}` : ''}</p>
                  </div>
                  <span className="status-pill">{selectedKb.documentCount} 份文档</span>
                </div>
              </section>

              <section className="teacher-card">
                <div className="section-header">
                  <h2>上传文档</h2>
                </div>
                <div className="teacher-section">
                  <label className="input-label">文档类型</label>
                  <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                    {(Object.entries(DOC_TYPE_LABELS) as [DocType, string][]).map(([type, label]) => (
                      <button
                        key={type}
                        type="button"
                        className={`input-row-button ${uploadDocType === type ? 'is-active' : ''}`}
                        style={{
                          background: uploadDocType === type ? '#4f46e5' : '#f7fafc',
                          color: uploadDocType === type ? '#fff' : '#2d3748',
                          border: '1px solid #e2e8f0',
                          borderRadius: 6,
                          padding: '6px 12px',
                          cursor: 'pointer',
                        }}
                        onClick={() => setUploadDocType(type)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.txt,.md,.png,.jpg,.jpeg"
                    onChange={(e) => void handleUploadFile(e)}
                    disabled={isUploading}
                    style={{ display: 'block', marginTop: 8 }}
                  />
                  {isUploading && <p className="hero-text" style={{ marginTop: 8 }}>上传并分块处理中...</p>}
                </div>
              </section>

              {/* 按类型分组展示文档 */}
              {(['textbook', 'exercise', 'note'] as DocType[]).map((type) => {
                const docs = selectedKb.documents.filter((d) => d.docType === type)
                if (docs.length === 0) return null
                return (
                  <section key={type} className="teacher-card">
                    <div className="section-header">
                      <h2>{DOC_TYPE_LABELS[type]}</h2>
                      <span>{docs.length} 份</span>
                    </div>
                    <div className="student-list">
                      {docs.map((doc) => (
                        <div
                          key={doc.id}
                          className="student-list-item"
                          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                        >
                          <div>
                            <span>{doc.filename}</span>
                            <span style={{ fontSize: 12, color: '#888', marginLeft: 8 }}>
                              {PROCESS_STATUS_LABELS[doc.processStatus]} · {doc.chunkCount} 个知识点
                            </span>
                          </div>
                          <button
                            type="button"
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#e53e3e' }}
                            onClick={() => void handleDeleteDoc(doc.id)}
                          >
                            删除
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>
                )
              })}
            </>
          )}
        </div>
      </div>
    </section>
  )
}
