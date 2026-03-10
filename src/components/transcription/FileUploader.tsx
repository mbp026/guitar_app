/**
 * FileUploader
 *
 * Drag-and-drop + tap-to-select file upload for MP3/WAV audio.
 * Validates file type + size before calling onFileSelected.
 */

import { useCallback, useRef, useState } from 'react'
import { validateAudioFile, ACCEPTED_AUDIO_TYPES } from '../../services/TranscriptionService'

interface Props {
  onFileSelected: (file: File) => void
  disabled?: boolean
}

export default function FileUploader({ onFileSelected, disabled }: Props) {
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFile = useCallback(
    (file: File) => {
      setError(null)
      const validation = validateAudioFile(file)
      if (!validation.valid) {
        setError(validation.error ?? 'Invalid file')
        return
      }
      setSelectedFile(file)
      onFileSelected(file)
    },
    [onFileSelected],
  )

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)
      const file = e.dataTransfer.files[0]
      if (file) handleFile(file)
    },
    [handleFile],
  )

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    // Reset so same file can be selected again
    e.target.value = ''
  }

  const formatSize = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  return (
    <div className="w-full">
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_AUDIO_TYPES.join(',')}
        className="hidden"
        onChange={onInputChange}
        disabled={disabled}
      />

      {/* Drop zone */}
      <button
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        disabled={disabled}
        className={`w-full rounded-2xl border-2 border-dashed p-8 flex flex-col items-center gap-3 transition-all ${
          isDragging
            ? 'border-brand bg-brand/10'
            : selectedFile
            ? 'border-emerald-500/60 bg-emerald-500/5'
            : 'border-surface-border bg-surface/50 hover:border-brand/40'
        } disabled:opacity-50`}
      >
        {selectedFile ? (
          <>
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center">
              <svg className="w-6 h-6 text-emerald-400" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="text-center">
              <p className="text-text-primary text-sm font-medium truncate max-w-[200px]">
                {selectedFile.name}
              </p>
              <p className="text-text-secondary text-xs mt-0.5">
                {formatSize(selectedFile.size)}
              </p>
            </div>
            <p className="text-text-secondary text-xs">Tap to select a different file</p>
          </>
        ) : (
          <>
            <div className="w-12 h-12 rounded-full bg-surface-card flex items-center justify-center">
              <svg className="w-6 h-6 text-text-secondary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 8.25H7.5a2.25 2.25 0 00-2.25 2.25v9a2.25 2.25 0 002.25 2.25h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25H15m0-3l-3-3m0 0l-3 3m3-3V15" />
              </svg>
            </div>
            <div className="text-center">
              <p className="text-text-primary text-sm font-medium">
                {isDragging ? 'Drop it here!' : 'Upload audio file'}
              </p>
              <p className="text-text-secondary text-xs mt-1">
                MP3, WAV, OGG, FLAC · Max 50 MB
              </p>
            </div>
          </>
        )}
      </button>

      {error && (
        <p className="mt-2 text-red-400 text-xs text-center">{error}</p>
      )}
    </div>
  )
}
