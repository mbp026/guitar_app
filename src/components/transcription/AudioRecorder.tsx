/**
 * AudioRecorder
 *
 * Live microphone recording UI component.
 * Shows: waveform meter, duration timer, controls.
 * Calls onRecordingComplete when the user stops.
 */

import { useEffect, useRef } from 'react'
import { useAudioRecorder } from '../../hooks/useAudioRecorder'
import type { AudioBlob } from '../../types'

interface Props {
  onRecordingComplete: (blob: AudioBlob) => void
  disabled?: boolean
}

export default function AudioRecorder({ onRecordingComplete, disabled }: Props) {
  const { state, audioLevel, durationSec, start, pause, resume, stop, discard, error } =
    useAudioRecorder()

  // Format mm:ss
  const formatDuration = (s: number) => {
    const m = Math.floor(s / 60)
    const sec = s % 60
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
  }

  const handleStop = async () => {
    const blob = await stop()
    if (blob) onRecordingComplete(blob)
  }

  const isRecording = state === 'recording'
  const isPaused = state === 'paused'
  const isActive = isRecording || isPaused

  return (
    <div className="flex flex-col items-center gap-6 py-6">
      {/* Waveform Visualizer */}
      <div className="relative flex items-center justify-center w-40 h-40">
        {/* Outer pulse ring */}
        {isRecording && (
          <div className="absolute inset-0 rounded-full border-2 border-brand recording-pulse" />
        )}

        {/* Main button circle */}
        <button
          onClick={isActive ? handleStop : start}
          disabled={disabled || state === 'processing'}
          className={`relative z-10 w-28 h-28 rounded-full flex items-center justify-center transition-all shadow-lg ${
            isActive
              ? 'bg-brand shadow-brand/40'
              : 'bg-surface-card border-2 border-surface-border hover:border-brand/50'
          } disabled:opacity-50`}
        >
          {isActive ? (
            // Stop square icon
            <div className="w-8 h-8 rounded bg-white" />
          ) : (
            // Mic icon
            <svg className="w-10 h-10 text-text-secondary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
            </svg>
          )}
        </button>

        {/* Level bars around the circle */}
        {isRecording && <LevelRing level={audioLevel} />}
      </div>

      {/* Duration */}
      <div className={`text-4xl font-tab font-bold tabular-nums ${isRecording ? 'text-brand' : 'text-text-secondary'}`}>
        {formatDuration(durationSec)}
      </div>

      {/* Status label */}
      <div className="text-text-secondary text-sm">
        {state === 'idle' && 'Tap the mic to start recording'}
        {state === 'recording' && 'Recording… tap to stop'}
        {state === 'paused' && 'Paused'}
        {state === 'processing' && 'Processing…'}
        {state === 'done' && 'Recording complete'}
        {state === 'error' && <span className="text-red-400">{error}</span>}
      </div>

      {/* Pause / Resume / Discard controls */}
      {isActive && (
        <div className="flex gap-4">
          <button
            onClick={isPaused ? resume : pause}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-surface-border text-text-secondary text-sm"
          >
            {isPaused ? '▶ Resume' : '⏸ Pause'}
          </button>
          <button
            onClick={discard}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-500/40 text-red-400 text-sm"
          >
            ✕ Discard
          </button>
        </div>
      )}
    </div>
  )
}

// ─── Level Ring ───────────────────────────────────────────────────────────────

function LevelRing({ level }: { level: number }) {
  const BAR_COUNT = 24
  const bars = Array.from({ length: BAR_COUNT })

  return (
    <div className="absolute inset-0 pointer-events-none">
      {bars.map((_, i) => {
        const angle = (i / BAR_COUNT) * 360
        const barHeight = 4 + level * 24 + (Math.random() * level * 8)
        return (
          <div
            key={i}
            className="absolute left-1/2 top-1/2 origin-bottom"
            style={{
              width: 2,
              height: barHeight,
              marginLeft: -1,
              marginTop: -(70 + barHeight),
              transform: `rotate(${angle}deg)`,
              background: `rgba(232, 77, 61, ${0.4 + level * 0.6})`,
              borderRadius: 2,
            }}
          />
        )
      })}
    </div>
  )
}
