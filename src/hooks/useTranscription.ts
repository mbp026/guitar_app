/**
 * useTranscription
 *
 * Manages the full transcription flow:
 *  1. Wizard config collection (modal)
 *  2. API call to backend
 *  3. Result state
 */

import { useCallback, useState } from 'react'
import { TranscriptionService } from '../services/TranscriptionService'
import type {
  AudioBlob,
  GuitarTab,
  MidiNote,
  RecordingState,
  TranscriptionConfig,
} from '../types'

interface UseTranscriptionReturn {
  transcriptionState: RecordingState
  uploadProgress: number          // 0–100
  tab: GuitarTab | null
  midiNotes: MidiNote[]
  error: string | null
  transcribe: (audio: AudioBlob, config: TranscriptionConfig) => Promise<void>
  transcribeFile: (file: File, config: TranscriptionConfig) => Promise<void>
  reset: () => void
}

export function useTranscription(): UseTranscriptionReturn {
  const [transcriptionState, setTranscriptionState] = useState<RecordingState>('idle')
  const [uploadProgress, setUploadProgress] = useState(0)
  const [tab, setTab] = useState<GuitarTab | null>(null)
  const [midiNotes, setMidiNotes] = useState<MidiNote[]>([])
  const [error, setError] = useState<string | null>(null)

  const transcribe = useCallback(
    async (audio: AudioBlob, config: TranscriptionConfig) => {
      setTranscriptionState('processing')
      setUploadProgress(0)
      setError(null)
      setTab(null)
      setMidiNotes([])

      try {
        const response = await TranscriptionService.transcribe(audio, config, setUploadProgress)

        // Attach pre-rendered ASCII lines
        const asciiLines = TranscriptionService.renderAsciiTab(response.tab)
        setTab({ ...response.tab, asciiLines })
        setMidiNotes(response.midiNotes)
        setTranscriptionState('done')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Transcription failed')
        setTranscriptionState('error')
      }
    },
    [],
  )

  const transcribeFile = useCallback(
    async (file: File, config: TranscriptionConfig) => {
      setTranscriptionState('processing')
      setUploadProgress(0)
      setError(null)
      setTab(null)
      setMidiNotes([])

      try {
        const response = await TranscriptionService.transcribeFile(
          file,
          config,
          setUploadProgress,
        )
        const asciiLines = TranscriptionService.renderAsciiTab(response.tab)
        setTab({ ...response.tab, asciiLines })
        setMidiNotes(response.midiNotes)
        setTranscriptionState('done')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Transcription failed')
        setTranscriptionState('error')
      }
    },
    [],
  )

  const reset = useCallback(() => {
    setTranscriptionState('idle')
    setUploadProgress(0)
    setTab(null)
    setMidiNotes([])
    setError(null)
  }, [])

  return {
    transcriptionState,
    uploadProgress,
    tab,
    midiNotes,
    error,
    transcribe,
    transcribeFile,
    reset,
  }
}
