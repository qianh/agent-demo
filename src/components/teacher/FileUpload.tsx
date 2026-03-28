import { useRef, useState } from 'react'

interface FileUploadProps {
  files: File[]
  onChange: (files: File[]) => void
}

export function FileUpload({ files, onChange }: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const addFiles = (newFiles: FileList | null) => {
    if (!newFiles) return
    const next = [...files, ...Array.from(newFiles)]
    onChange(next)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    addFiles(e.dataTransfer.files)
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    addFiles(e.target.files)
    // reset so same file can be re-added after removal
    e.target.value = ''
  }

  const removeFile = (index: number) => {
    onChange(files.filter((_, i) => i !== index))
  }

  return (
    <div className="file-upload">
      <div
        className={`file-dropzone${isDragging ? ' is-dragging' : ''}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
        onDragLeave={(e) => {
          // only fire when leaving the dropzone itself, not a child
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setIsDragging(false)
          }
        }}
        onDrop={handleDrop}
        role="button"
        tabIndex={0}
        aria-label="上传学生文件，点击或拖拽"
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click() }}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          style={{ display: 'none' }}
          onChange={handleChange}
          aria-hidden="true"
          tabIndex={-1}
        />
        <div className="file-dropzone-icon">↑</div>
        <span className="file-dropzone-label">点击选择文件，或拖拽至此</span>
        <p className="file-dropzone-hint">支持多文件同时选择</p>
      </div>

      {files.length > 0 && (
        <ul className="file-list" aria-label="已选文件">
          {files.map((file, i) => (
            <li key={`${file.name}-${i}`} className="file-list-item">
              <span className="file-list-icon" aria-hidden="true">📄</span>
              <span className="file-list-name" title={file.name}>{file.name}</span>
              <button
                type="button"
                className="file-list-remove"
                onClick={() => removeFile(i)}
                aria-label={`移除 ${file.name}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
