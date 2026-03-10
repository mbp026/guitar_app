import { createClient } from '@supabase/supabase-js'
import type { SavedTab, UserProfile } from '../types'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY env variables')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// ─── Tabs ─────────────────────────────────────────────────────────────────────

export async function fetchUserTabs(userId: string): Promise<SavedTab[]> {
  const { data, error } = await supabase
    .from('saved_tabs')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data as SavedTab[]
}

export async function saveTab(
  userId: string,
  tab: Omit<SavedTab, 'id' | 'user_id' | 'created_at' | 'updated_at' | 'lyrics'> & { lyrics?: string | null },
): Promise<void> {
  const payload: Record<string, unknown> = {
    user_id: userId,
    title: tab.title,
    artist: tab.artist,
    skill_level: tab.skill_level,
    tuning: tab.tuning,
    capo: tab.capo,
    tab_data: tab.tab_data,
    is_favorite: tab.is_favorite,
  }
  if (tab.lyrics != null) payload.lyrics = tab.lyrics

  const { error } = await supabase
    .from('saved_tabs')
    .insert(payload)

  if (error) throw error
}

export async function deleteTab(tabId: string): Promise<void> {
  const { error } = await supabase.from('saved_tabs').delete().eq('id', tabId)
  if (error) throw error
}

export async function updateTabLyrics(tabId: string, lyrics: string): Promise<void> {
  const { error } = await supabase.from('saved_tabs').update({ lyrics }).eq('id', tabId)
  if (error) throw error
}

export async function toggleFavorite(tabId: string, isFavorite: boolean): Promise<void> {
  const { error } = await supabase
    .from('saved_tabs')
    .update({ is_favorite: isFavorite })
    .eq('id', tabId)
  if (error) throw error
}

// ─── Profile ──────────────────────────────────────────────────────────────────

export async function fetchProfile(userId: string): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()

  if (error) throw error
  return data as UserProfile | null
}

export async function upsertProfile(profile: Partial<UserProfile> & { id: string }): Promise<void> {
  const { error } = await supabase.from('profiles').upsert(profile)
  if (error) throw error
}
