/**
 * useAudioRecorder
 *
 * React hook that wraps AudioRecorderSession with lifecycle management.
 * Drives the recording state machine and provides a live audio level.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { AudioRecorderSession } from '../services/TranscriptionService'
import type { AudioBlob, RecordingState } from '../types'

interface UseAudioRecorderReturn {
  state: RecordingState
  audioLevel: number          // 0.0 – 1.0, for meter animation
  durationSec: number
  start: () => Promise<void>
  pause: () => void
  resume: () => void
  stop: () => Promise<AudioBlob | null>
  discard: () => void
  error: string | null
}

export function useAudioRecorder(): UseAudioRecorderReturn {
  const [state, setState] = useState<RecordingState>('idle')
  const [audioLevel, setAudioLevel] = useState(0)
  const [durationSec, setDurationSec] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const sessionRef = useRef<AudioRecorderSession | null>(null)
  const rafRef = useRef<number>(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Level + duration polling
  const startPolling = useCallback(() => {
    // Audio level via rAF (~60fps)
    const pollLevel = () => {
      if (sessionRef.current) {
        setAudioLevel(sessionRef.current.getLevel())
      }
      rafRef.current = requestAnimationFrame(pollLevel)
    }
    rafRef.current = requestAnimationFrame(pollLevel)

    // Duration counter via setInterval (1s)
    timerRef.current = setInterval(() => {
      setDurationSec((prev) => prev + 1)
    }, 1000)
  }, [])

  const stopPolling = useCallback(() => {
    cancelAnimationFrame(rafRef.current)
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = null
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopPolling()
      sessionRef.current?.destroy()
    }
  }, [stopPolling])

  const start = useCallback(async () => {
    setError(null)
    setDurationSec(0)
    try {
      const session = await AudioRecorderSession.create()
      sessionRef.current = session
      session.start()
      setState('recording')
      startPolling()
    } catch (err) {
      const msg =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Microphone access denied. Please allow microphone permissions.'
          : `Could not start recording: ${err instanceof Error ? err.message : String(err)}`
      setError(msg)
      setState('error')
    }
  }, [startPolling])

  const pause = useCallback(() => {
    sessionRef.current?.pause()
    stopPolling()
    setState('paused')
  }, [stopPolling])

  const resume = useCallback(() => {
    sessionRef.current?.resume()
    startPolling()
    setState('recording')
  }, [startPolling])

  const stop = useCallback(async (): Promise<AudioBlob | null> => {
    if (!sessionRef.current) return null
    stopPolling()
    setState('processing')
    try {
      const blob = await sessionRef.current.stop()
      setState('done')
      setAudioLevel(0)
      return blob
    } catch (err) {
      setError(`Failed to finalize recording: ${err instanceof Error ? err.message : String(err)}`)
      setState('error')
      return null
    }
  }, [stopPolling])

  const discard = useCallback(() => {
    stopPolling()
    sessionRef.current?.destroy()
    sessionRef.current = null
    setState('idle')
    setAudioLevel(0)
    setDurationSec(0)
    setError(null)
  }, [stopPolling])

  return { state, audioLevel, durationSec, start, pause, resume, stop, discard, error }
}
