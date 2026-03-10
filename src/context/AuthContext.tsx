import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { supabase, fetchProfile, upsertProfile } from '../services/supabaseClient'
import type { AuthState, UserProfile } from '../types'

const AuthContext = createContext<AuthState | null>(null)

function withTimeout<T>(promise: Promise<T>, ms = 10000): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Request timed out. Please try again.')), ms)
    ),
  ])
}

function fallbackProfile(user: { id: string; email?: string }): UserProfile {
  return {
    id: user.id,
    email: user.email ?? '',
    display_name: null,
    avatar_url: null,
    default_skill_level: 'intermediate',
    default_tuning: 'standard',
    tab_count: 0,
    created_at: new Date().toISOString(),
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const timeout = setTimeout(() => setLoading(false), 5000)

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      try {
        if (session?.user) {
          const profile = await fetchProfile(session.user.id)
          setUser(profile ?? fallbackProfile(session.user))
        } else {
          setUser(null)
        }
      } catch {
        // DB tables may not exist yet — still allow login using session data
        setUser(session?.user ? fallbackProfile(session.user) : null)
      } finally {
        clearTimeout(timeout)
        setLoading(false)
      }
    })

    return () => {
      clearTimeout(timeout)
      subscription.unsubscribe()
    }
  }, [])

  const signIn = async (email: string, password: string) => {
    const { error } = await withTimeout(supabase.auth.signInWithPassword({ email, password }))
    if (error) throw error
  }

  const signUp = async (email: string, password: string, displayName: string) => {
    const { data, error } = await withTimeout(supabase.auth.signUp({ email, password }))
    if (error) throw error

    // Fire-and-forget — don't block signup if the profiles table isn't ready yet
    if (data.user) {
      upsertProfile({
        id: data.user.id,
        email,
        display_name: displayName,
        default_skill_level: 'intermediate',
        default_tuning: 'standard',
        tab_count: 0,
      }).catch(() => {})
    }
  }

  const signOut = async () => {
    await supabase.auth.signOut()
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
