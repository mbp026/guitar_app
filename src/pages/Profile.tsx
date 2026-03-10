import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { upsertProfile } from '../services/supabaseClient'
import type { SkillLevel, TuningPreset } from '../types'

const SKILL_OPTIONS: { value: SkillLevel; label: string }[] = [
  { value: 'beginner',     label: '🌱 Beginner' },
  { value: 'intermediate', label: '⚡ Intermediate' },
  { value: 'advanced',     label: '🎸 Advanced' },
]

const TUNING_OPTIONS: { value: TuningPreset; label: string }[] = [
  { value: 'standard',       label: 'Standard (E A D G B e)' },
  { value: 'drop_d',         label: 'Drop D' },
  { value: 'half_step_down', label: 'Eb (½ step down)' },
  { value: 'open_g',         label: 'Open G' },
  { value: 'open_e',         label: 'Open E' },
  { value: 'dadgad',         label: 'DADGAD' },
]

export default function Profile() {
  const { user, signOut } = useAuth()
  const [skillLevel, setSkillLevel] = useState<SkillLevel>(user?.default_skill_level ?? 'intermediate')
  const [tuning, setTuning] = useState<TuningPreset>(user?.default_tuning ?? 'standard')
  const [saving, setSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState<string | null>(null)

  const handleSave = async () => {
    if (!user) return
    setSaving(true)
    try {
      await upsertProfile({ id: user.id, default_skill_level: skillLevel, default_tuning: tuning })
      setSaveMsg('Preferences saved!')
      setTimeout(() => setSaveMsg(null), 2500)
    } catch {
      setSaveMsg('Failed to save.')
    } finally {
      setSaving(false)
    }
  }

  const initials = (user?.display_name ?? user?.email ?? 'U')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div className="page-scroll">
      <div className="px-4 pt-5 pb-3">
        <h1 className="font-display text-text-primary text-xl font-bold">Profile</h1>
      </div>

      {/* Avatar + name */}
      <div className="flex flex-col items-center py-6 gap-3">
        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-brand to-tan
          flex items-center justify-center text-white text-2xl font-bold shadow-lg shadow-brand/20">
          {initials}
        </div>
        <div className="text-center">
          <div className="text-text-primary font-semibold text-base">
            {user?.display_name ?? 'Guitarist'}
          </div>
          <div className="text-text-secondary text-sm">{user?.email}</div>
        </div>
        <div className="flex gap-8 mt-2">
          <Stat label="Tabs saved" value={user?.tab_count ?? 0} />
        </div>
      </div>

      {/* Preferences */}
      <div className="px-4 space-y-5 pb-6">
        <section>
          <label className="text-text-secondary text-xs font-medium uppercase tracking-widest block mb-2">
            Default Difficulty
          </label>
          <div className="flex gap-2">
            {SKILL_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setSkillLevel(opt.value)}
                className={`flex-1 py-2.5 rounded-xl border text-sm font-medium transition-all ${
                  skillLevel === opt.value
                    ? 'bg-brand border-brand text-white'
                    : 'border-surface-border text-text-secondary bg-surface-raised hover:border-brand/30'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        <section>
          <label className="text-text-secondary text-xs font-medium uppercase tracking-widest block mb-2">
            Default Tuning
          </label>
          <div className="glass-card rounded-xl overflow-hidden border border-surface-border divide-y divide-surface-border">
            {TUNING_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setTuning(opt.value)}
                className={`w-full flex items-center justify-between px-4 py-3 text-sm transition-colors ${
                  tuning === opt.value
                    ? 'text-brand bg-brand/8'
                    : 'text-text-secondary hover:bg-surface-card'
                }`}
              >
                <span>{opt.label}</span>
                {tuning === opt.value && (
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" />
                  </svg>
                )}
              </button>
            ))}
          </div>
        </section>

        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full py-3 bg-brand hover:bg-brand-dark text-white font-semibold
            rounded-xl text-sm disabled:opacity-50 transition-colors
            focus:outline-none focus:ring-2 focus:ring-brand/40"
        >
          {saving ? 'Saving…' : 'Save Preferences'}
        </button>
        {saveMsg && (
          <p className="text-center text-xs text-emerald-400">{saveMsg}</p>
        )}

        <button
          onClick={signOut}
          className="w-full py-3 border border-red-500/40 text-red-400 font-semibold
            rounded-xl text-sm hover:border-red-500/60 hover:text-red-300
            transition-colors focus:outline-none"
        >
          Sign Out
        </button>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="text-center">
      <div className="font-display text-text-primary text-2xl font-bold">{value}</div>
      <div className="text-text-secondary text-xs">{label}</div>
    </div>
  )
}
