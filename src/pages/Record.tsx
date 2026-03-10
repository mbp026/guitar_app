/**
 * Record Page
 *
 * Central transcription workflow:
 *  1. Choose input mode: Mic Record or File Upload
 *  2. After audio is captured → open Transcription Wizard modal
 *  3. Send to backend → display result in TabDisplay
 *  4. Option to save to Supabase
 */

import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useTranscription } from '../hooks/useTranscription'
import AudioRecorder from '../components/transcription/AudioRecorder'
import FileUploader from '../components/transcription/FileUploader'
import TranscriptionWizard from '../components/transcription/TranscriptionWizard'
import TabDisplay from '../components/transcription/TabDisplay'
import { saveTab } from '../services/supabaseClient'
import type { AudioBlob, TranscriptionConfig } from '../types'

type InputMode = 'mic' | 'upload'

export default function Record() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [mode, setMode] = useState<InputMode>(
    searchParams.get('mode') === 'upload' ? 'upload' : 'mic',
  )
  const [pendingAudio, setPendingAudio] = useState<AudioBlob | null>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [wizardOpen, setWizardOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState<string | null>(null)

  const { transcriptionState, uploadProgress, tab, error, transcribe, transcribeFile, reset } =
    useTranscription()

  // Open wizard when audio is ready
  useEffect(() => {
    if (pendingAudio || pendingFile) setWizardOpen(true)
  }, [pendingAudio, pendingFile])

  const handleRecordingComplete = useCallback((blob: AudioBlob) => {
    setPendingAudio(blob)
    setPendingFile(null)
  }, [])

  const handleFileSelected = useCallback((file: File) => {
    setPendingFile(file)
    setPendingAudio(null)
  }, [])

  const handleWizardConfirm = useCallback(
    async (config: TranscriptionConfig) => {
      setWizardOpen(false)
      if (pendingAudio) await transcribe(pendingAudio, config)
      else if (pendingFile) await transcribeFile(pendingFile, config)
    },
    [pendingAudio, pendingFile, transcribe, transcribeFile],
  )

  const handleWizardCancel = useCallback(() => {
    setWizardOpen(false)
    setPendingAudio(null)
    setPendingFile(null)
  }, [])

  const handleSave = async () => {
    if (!tab || !user) return
    setIsSaving(true)
    setSavedMsg(null)
    try {
      const timeout = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Save timed out — check your connection.')), 15000),
      )
      await Promise.race([
        saveTab(user.id, {
          title: tab.title,
          artist: tab.artist ?? null,
          skill_level: tab.skillLevel,
          tuning: tab.setup.tuning,
          capo: tab.setup.capo,
          tab_data: tab,
          is_favorite: false,
        }),
        timeout,
      ])
      navigate('/library')
    } catch (err) {
      setSavedMsg(err instanceof Error ? err.message : 'Failed to save. Try again.')
      setIsSaving(false)
    }
  }

  const handleStartOver = () => {
    reset()
    setPendingAudio(null)
    setPendingFile(null)
    setSavedMsg(null)
  }

  // ── Tab result view ──
  if (tab) {
    return (
      <div className="flex flex-col h-full">
        <div className="flex items-center gap-3 px-4 pt-4 pb-2 flex-shrink-0">
          <button onClick={handleStartOver} aria-label="Start new transcription" className="text-text-secondary text-sm flex items-center gap-1 hover:text-text-primary transition-colors">
            ← New
          </button>
        </div>
        {savedMsg && (
          <div className="mx-4 mb-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex-shrink-0">
            {savedMsg}
          </div>
        )}
        <div className="flex-1 overflow-hidden">
          <TabDisplay tab={tab} onSave={handleSave} isSaving={isSaving} />
        </div>
      </div>
    )
  }

  // ── Processing view ──
  if (transcriptionState === 'processing') {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-5 px-6">
        <div className="relative w-20 h-20">
          <div className="absolute inset-0 rounded-full border-4 border-surface-border" />
          <div
            className="absolute inset-0 rounded-full border-4 border-brand border-t-transparent animate-spin"
          />
        </div>
        <div className="text-center">
          <p className="text-text-primary font-semibold text-base">Transcribing…</p>
          <p className="text-text-secondary text-sm mt-1">
            Basic Pitch is analyzing your audio
          </p>
          {uploadProgress > 0 && uploadProgress < 100 && (
            <p className="text-brand text-sm mt-2 font-tab">{uploadProgress}% uploaded</p>
          )}
        </div>
      </div>
    )
  }

  // ── Error view ──
  if (transcriptionState === 'error' && error) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 px-6">
        <div className="text-4xl">❌</div>
        <p className="text-text-primary font-semibold">Transcription Failed</p>
        <p className="text-text-secondary text-sm text-center">{error}</p>
        <button onClick={handleStartOver} className="bg-brand hover:bg-brand-dark text-white px-5 py-2.5 rounded-xl font-semibold text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-brand/40">
          Try Again
        </button>
      </div>
    )
  }

  // ── Main input view ──
  return (
    <div className="page-scroll">
      {/* Page header */}
      <div className="px-4 pt-5 pb-3">
        <h1 className="font-display text-text-primary text-xl font-bold">Transcribe</h1>
        <p className="text-text-secondary text-sm mt-0.5">Record or upload guitar audio</p>
      </div>

      {/* Mode toggle */}
      <div className="mx-4 mb-5">
        <div className="flex gap-1 p-1 bg-surface-raised rounded-xl border border-surface-border">
          {(['mic', 'upload'] as InputMode[]).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${
                mode === m
                  ? 'bg-brand text-white shadow'
                  : 'text-text-secondary'
              }`}
            >
              {m === 'mic' ? '🎙️ Microphone' : '📁 Upload File'}
            </button>
          ))}
        </div>
      </div>

      {/* Input area */}
      <div className="px-4">
        {mode === 'mic' ? (
          <div className="glass-card rounded-2xl">
            <AudioRecorder onRecordingComplete={handleRecordingComplete} />
          </div>
        ) : (
          <FileUploader onFileSelected={handleFileSelected} />
        )}
      </div>

      {/* Tips */}
      <div className="px-4 mt-5 pb-6">
        <div className="glass-card rounded-2xl p-4">
          <p className="text-text-secondary text-xs font-medium uppercase tracking-widest mb-3">
            Tips for Best Results
          </p>
          <ul className="space-y-2 text-text-secondary text-sm">
            {[
              mode === 'mic'
                ? 'Hold the phone 20–30 cm from the guitar body'
                : 'Direct recordings (no reverb) produce cleaner tabs',
              'Single-note runs work better than dense chord strumming',
              'For chords, pick each string slowly first to help pitch detection',
            ].map((tip, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-tan mt-0.5">•</span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Wizard */}
      <TranscriptionWizard
        open={wizardOpen}
        onConfirm={handleWizardConfirm}
        onCancel={handleWizardCancel}
      />
    </div>
  )
}
