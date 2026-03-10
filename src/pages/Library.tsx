import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { fetchUserTabs, deleteTab, toggleFavorite } from '../services/supabaseClient'
import TabDisplay from '../components/transcription/TabDisplay'
import { TranscriptionService } from '../services/TranscriptionService'
import type { GuitarTab, SavedTab, SkillLevel } from '../types'

type Filter = 'all' | SkillLevel | 'favorites'

export default function Library() {
  const { user } = useAuth()
  const [tabs, setTabs] = useState<SavedTab[]>([])
  const [filter, setFilter] = useState<Filter>('all')
  const [loading, setLoading] = useState(true)
  const [selectedTab, setSelectedTab] = useState<GuitarTab | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const load = async () => {
    if (!user) return
    setLoading(true)
    try {
      const data = await fetchUserTabs(user.id)
      setTabs(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [user])

  const filtered = tabs.filter((t) => {
    if (filter === 'favorites') return t.is_favorite
    if (filter === 'all') return true
    return t.skill_level === filter
  })

  const handleDelete = async (id: string) => {
    setDeletingId(id)
    try {
      await deleteTab(id)
      setTabs((prev) => prev.filter((t) => t.id !== id))
    } finally {
      setDeletingId(null)
    }
  }

  const handleFavorite = async (tab: SavedTab) => {
    await toggleFavorite(tab.id, !tab.is_favorite)
    setTabs((prev) =>
      prev.map((t) => (t.id === tab.id ? { ...t, is_favorite: !t.is_favorite } : t)),
    )
  }

  const openTab = (saved: SavedTab) => {
    const tab = saved.tab_data
    const asciiLines = TranscriptionService.renderAsciiTab(tab)
    setSelectedTab({ ...tab, asciiLines, lyrics: saved.lyrics ?? undefined })
  }

  if (selectedTab) {
    return (
      <div className="flex flex-col h-full">
        <div className="px-4 pt-4 pb-1 flex-shrink-0">
          <button
            onClick={() => setSelectedTab(null)}
            aria-label="Back to library"
            className="text-text-secondary text-sm flex items-center gap-1
              hover:text-text-primary transition-colors focus:outline-none"
          >
            ← Library
          </button>
        </div>
        <div className="flex-1 overflow-hidden">
          <TabDisplay tab={selectedTab} initialLyrics={selectedTab.lyrics} />
        </div>
      </div>
    )
  }

  return (
    <div className="page-scroll">
      <div className="px-4 pt-5 pb-3">
        <h1 className="font-display text-text-primary text-xl font-bold">My Library</h1>
        <p className="text-text-secondary text-sm">{tabs.length} tabs saved</p>
      </div>

      {/* Filters */}
      <div className="px-4 mb-4">
        <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
          {(['all', 'favorites', 'beginner', 'intermediate', 'advanced'] as Filter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`flex-shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all capitalize ${
                filter === f
                  ? 'bg-brand border-brand text-white'
                  : 'border-surface-border text-text-secondary bg-surface-raised hover:border-brand/30'
              }`}
            >
              {f === 'favorites' ? '★ Favorites' : f}
            </button>
          ))}
        </div>
      </div>

      {/* Tab list */}
      <div className="px-4 pb-6 space-y-3">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 rounded-2xl bg-surface-raised animate-pulse" />
          ))
        ) : filtered.length === 0 ? (
          <div className="glass-card rounded-2xl p-10 flex flex-col items-center gap-2 text-center">
            <div className="text-3xl">📂</div>
            <p className="text-text-secondary text-sm">
              {filter === 'favorites'
                ? 'No favorites yet. Star a tab to save it here.'
                : 'No tabs match this filter.'}
            </p>
          </div>
        ) : (
          filtered.map((tab) => (
            <div key={tab.id} className="glass-card rounded-2xl p-4">
              <div className="flex items-start gap-3">
                <button
                  className="flex-1 text-left hover:text-brand transition-colors focus:outline-none min-w-0"
                  onClick={() => openTab(tab)}
                >
                  <div className="font-display text-text-primary font-semibold text-sm">{tab.title}</div>
                  <div className="text-text-secondary text-xs mt-0.5">
                    {tab.artist ?? 'Unknown'} ·{' '}
                    <span className="capitalize">{tab.skill_level}</span> ·{' '}
                    {tab.tuning.replace('_', ' ')}
                    {tab.capo > 0 ? ` · Capo ${tab.capo}` : ''}
                  </div>
                  <div className="mt-2 font-tab text-[10px] text-text-secondary opacity-40 truncate">
                    {tab.tab_data.asciiLines?.[0] ?? 'e|----------|'}
                  </div>
                </button>

                <div className="flex flex-col gap-2 flex-shrink-0">
                  <button
                    onClick={() => handleFavorite(tab)}
                    aria-label={tab.is_favorite ? 'Remove from favorites' : 'Add to favorites'}
                    className={`text-lg leading-none transition-colors ${
                      tab.is_favorite ? 'text-amber-400' : 'text-text-secondary opacity-40 hover:opacity-70'
                    }`}
                  >
                    ★
                  </button>
                  <button
                    onClick={() => handleDelete(tab.id)}
                    disabled={deletingId === tab.id}
                    aria-label="Delete tab"
                    className="text-text-secondary/40 hover:text-red-400 text-sm leading-none
                      disabled:opacity-30 transition-colors focus:outline-none"
                  >
                    {deletingId === tab.id ? '…' : '✕'}
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
