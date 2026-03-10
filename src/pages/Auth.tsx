import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import TabinatorLogo from '../components/ui/TabinatorLogo'

export default function AuthPage() {
  const { signIn, signUp } = useAuth()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)
    setLoading(true)
    try {
      if (mode === 'signin') {
        await signIn(email, password)
      } else {
        await signUp(email, password, displayName)
        setSuccessMsg('Account created! Check your email to confirm, then sign in.')
        setMode('signin')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed')
    } finally {
      setLoading(false)
    }
  }

  const inputClass = [
    'w-full bg-surface-card border border-surface-border rounded-xl px-4 py-3',
    'text-text-primary placeholder-text-secondary text-sm',
    'focus:outline-none focus:border-brand/60 focus:ring-1 focus:ring-brand/20',
    'transition-colors',
  ].join(' ')

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center px-6 py-10">
      <div className="mb-10 flex flex-col items-center gap-3">
        <TabinatorLogo size="full" />
        <p className="text-text-secondary text-sm">Guitar audio → instant tabs</p>
      </div>

      <div className="w-full max-w-sm glass-card rounded-2xl p-6">
        <div className="flex gap-1 p-1 bg-surface rounded-xl mb-5">
          {(['signin', 'signup'] as const).map((m) => (
            <button
              key={m}
              onClick={() => { setMode(m); setError(null); setSuccessMsg(null) }}
              className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${
                mode === m ? 'bg-brand text-white' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {m === 'signin' ? 'Sign In' : 'Create Account'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'signup' && (
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Display name…"
              required
              autoComplete="name"
              className={inputClass}
            />
          )}
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email…"
            required
            autoComplete="email"
            spellCheck={false}
            className={inputClass}
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password…"
            required
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            minLength={8}
            className={inputClass}
          />

          {error && <p className="text-red-400 text-xs">{error}</p>}
          {successMsg && <p className="text-emerald-400 text-xs">{successMsg}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-brand hover:bg-brand-dark text-white font-semibold
              rounded-xl text-sm disabled:opacity-60 transition-colors
              focus:outline-none focus:ring-2 focus:ring-brand/40"
          >
            {loading ? 'Loading…' : mode === 'signin' ? 'Sign In' : 'Create Account'}
          </button>
        </form>
      </div>

      <p className="text-text-secondary text-xs mt-6 text-center max-w-xs">
        By continuing you agree to our Terms of Service and Privacy Policy.
      </p>
    </div>
  )
}
