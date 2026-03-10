/**
 * TranscriptionWizard
 *
 * A bottom-sheet style modal that collects:
 *  1. Skill level (Beginner / Intermediate / Advanced)
 *  2. Capo fret (0-12)
 *  3. Tuning preset
 *
 * Returns the config via onConfirm callback.
 */

import { useState } from 'react'
import type { GuitarSetup, SkillLevel, TranscriptionConfig, TuningPreset } from '../../types'

interface Props {
  open: boolean
  onConfirm: (config: TranscriptionConfig) => void
  onCancel: () => void
}

const SKILL_OPTIONS: { value: SkillLevel; label: string; description: string; icon: string }[] = [
  {
    value: 'beginner',
    label: 'Beginner',
    description: 'Root-position triads & open chords',
    icon: '🌱',
  },
  {
    value: 'intermediate',
    label: 'Intermediate',
    description: 'Barre chords, power chords, single notes',
    icon: '⚡',
  },
  {
    value: 'advanced',
    label: 'Advanced',
    description: 'Full polyphonic — extensions & complex voicings',
    icon: '🎸',
  },
]

const TUNING_OPTIONS: { value: TuningPreset; label: string; notes: string }[] = [
  { value: 'standard',        label: 'Standard',        notes: 'E A D G B e' },
  { value: 'drop_d',          label: 'Drop D',          notes: 'D A D G B e' },
  { value: 'half_step_down',  label: 'Eb (½ step ↓)',   notes: 'Eb Ab Db Gb Bb eb' },
  { value: 'open_g',          label: 'Open G',          notes: 'D G D G B D' },
  { value: 'open_e',          label: 'Open E',          notes: 'E B E G# B E' },
  { value: 'dadgad',          label: 'DADGAD',          notes: 'D A D G A D' },
]

export default function TranscriptionWizard({ open, onConfirm, onCancel }: Props) {
  const [skillLevel, setSkillLevel] = useState<SkillLevel>('intermediate')
  const [capo, setCapo] = useState(0)
  const [tuning, setTuning] = useState<TuningPreset>('standard')

  if (!open) return null

  const handleConfirm = () => {
    const setup: GuitarSetup = { capo, tuning }
    onConfirm({ skillLevel, setup })
  }

  return (
    // Backdrop
    <div className="fixed inset-0 z-50 flex items-end" onClick={onCancel}>
      {/* Sheet */}
      <div
        className="w-full bg-surface-raised rounded-t-2xl border-t border-surface-border p-5 pb-safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Handle */}
        <div className="w-10 h-1 bg-surface-border rounded-full mx-auto mb-5" />

        <h2 className="text-text-primary text-lg font-semibold mb-1">Transcription Settings</h2>
        <p className="text-text-secondary text-sm mb-5">Choose how Tabinator should interpret your audio.</p>

        {/* ── Skill Level ── */}
        <section className="mb-5">
          <label className="text-text-secondary text-xs font-medium uppercase tracking-widest mb-2 block">
            Difficulty
          </label>
          <div className="flex flex-col gap-2">
            {SKILL_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setSkillLevel(opt.value)}
                className={`flex items-center gap-3 p-3 rounded-xl border transition-all text-left ${
                  skillLevel === opt.value
                    ? 'border-brand bg-brand/10 text-text-primary'
                    : 'border-surface-border bg-surface/50 text-text-secondary'
                }`}
              >
                <span className="text-xl">{opt.icon}</span>
                <div>
                  <div className="text-sm font-semibold">{opt.label}</div>
                  <div className="text-xs opacity-70">{opt.description}</div>
                </div>
                {skillLevel === opt.value && (
                  <div className="ml-auto w-4 h-4 rounded-full bg-brand flex items-center justify-center">
                    <svg className="w-2.5 h-2.5 text-white" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M9 12l2 2 4-4" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
                    </svg>
                  </div>
                )}
              </button>
            ))}
          </div>
        </section>

        {/* ── Capo ── */}
        <section className="mb-5">
          <label className="text-text-secondary text-xs font-medium uppercase tracking-widest mb-2 block">
            Capo Fret — <span className="text-brand font-bold">{capo === 0 ? 'None' : `Fret ${capo}`}</span>
          </label>
          <div className="flex gap-1.5 flex-wrap">
            {Array.from({ length: 13 }, (_, i) => i).map((fret) => (
              <button
                key={fret}
                onClick={() => setCapo(fret)}
                className={`w-9 h-9 rounded-lg text-sm font-semibold transition-all ${
                  capo === fret
                    ? 'bg-brand text-white'
                    : 'bg-surface border border-surface-border text-text-secondary'
                }`}
              >
                {fret}
              </button>
            ))}
          </div>
        </section>

        {/* ── Tuning ── */}
        <section className="mb-6">
          <label className="text-text-secondary text-xs font-medium uppercase tracking-widest mb-2 block">
            Tuning
          </label>
          <div className="grid grid-cols-2 gap-2">
            {TUNING_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setTuning(opt.value)}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  tuning === opt.value
                    ? 'border-brand bg-brand/10 text-text-primary'
                    : 'border-surface-border bg-surface/50 text-text-secondary'
                }`}
              >
                <div className="text-sm font-medium">{opt.label}</div>
                <div className="text-xs opacity-60 font-tab mt-0.5">{opt.notes}</div>
              </button>
            ))}
          </div>
        </section>

        {/* ── Actions ── */}
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-3 rounded-xl border border-surface-border text-text-secondary font-medium text-sm"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            className="flex-1 py-3 rounded-xl bg-brand text-white font-semibold text-sm"
          >
            Transcribe
          </button>
        </div>
      </div>
    </div>
  )
}
