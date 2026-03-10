import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { fetchUserTabs } from '../services/supabaseClient'
import TabinatorLogo from '../components/ui/TabinatorLogo'
import type { SavedTab } from '../types'

export default function Home() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [allTabs, setAllTabs] = useState<SavedTab[]>([])
  const [recentTabs, setRecentTabs] = useState<SavedTab[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    fetchUserTabs(user.id)
      .then((tabs) => {
        setAllTabs(tabs)
        setRecentTabs(tabs.slice(0, 6))
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [user])

  const stats = {
    total: allTabs.length,
    favorites: allTabs.filter((t) => t.is_favorite).length,
    thisWeek: allTabs.filter((t) => Date.now() - new Date(t.created_at).getTime() < 7 * 86400000).length,
  }

  const filtered = recentTabs.filter(
    (t) =>
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      (t.artist ?? '').toLowerCase().includes(search.toLowerCase()),
  )

  return (
    <div className="page-scroll">
      {/* Header */}
      <div className="px-4 pt-5 pb-3">
        <div className="flex items-center justify-between mb-1">
          <TabinatorLogo size="full" />
          <button
            onClick={() => navigate('/profile')}
            aria-label="Open profile"
            className="w-9 h-9 rounded-full bg-surface-card border border-surface-border
              flex items-center justify-center text-text-primary text-sm font-bold
              hover:border-brand/40 transition-colors focus:outline-none focus:ring-2 focus:ring-brand/30"
          >
            {(user?.display_name ?? user?.email ?? 'U')[0].toUpperCase()}
          </button>
        </div>
        <p className="text-text-secondary text-sm mt-2">
          Hey {user?.display_name ?? user?.email?.split('@')[0]} 👋
        </p>
      </div>

      {/* Stats row */}
      <div className="px-4 mb-5">
        <div className="grid grid-cols-3 gap-2">
          <StatCard label="Total Tabs" value={stats.total} loading={loading} />
          <StatCard label="Favorites" value={stats.favorites} loading={loading} />
          <StatCard label="This Week" value={stats.thisWeek} loading={loading} />
        </div>
      </div>

      {/* Search bar */}
      <div className="px-4 mb-5">
        <div className="relative">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary"
            fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
          </svg>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search your tabs…"
            aria-label="Search tabs"
            className="w-full bg-surface-raised border border-surface-border rounded-xl pl-10 pr-4 py-2.5
              text-text-primary placeholder-text-secondary text-sm
              focus:outline-none focus:border-brand/40 focus:ring-1 focus:ring-brand/20 transition-colors"
          />
        </div>
      </div>

      {/* Quick actions */}
      <div className="px-4 mb-6">
        <h2 className="font-display text-text-secondary text-xs font-medium uppercase tracking-widest mb-3">
          Quick Start
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <QuickCard
            icon="🎙️"
            title="Record Audio"
            subtitle="Use your mic"
            color="bg-brand/10 border-brand/30"
            onClick={() => navigate('/record')}
          />
          <QuickCard
            icon="📁"
            title="Upload File"
            subtitle="MP3, WAV, OGG"
            color="bg-tan/10 border-tan/30"
            onClick={() => navigate('/record?mode=upload')}
          />
          <QuickCard
            icon="📚"
            title="My Library"
            subtitle={`${allTabs.length} tabs saved`}
            color="bg-surface-card border-surface-border"
            onClick={() => navigate('/library')}
          />
          <QuickCard
            icon="⚙️"
            title="Settings"
            subtitle="Profile & tuning"
            color="bg-surface-card border-surface-border"
            onClick={() => navigate('/profile')}
          />
        </div>
      </div>

      {/* Recent tabs */}
      <div className="px-4 pb-6">
        <h2 className="font-display text-text-secondary text-xs font-medium uppercase tracking-widest mb-3">
          Recent Tabs
        </h2>

        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 rounded-xl bg-surface-raised animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 flex flex-col items-center gap-3 text-center">
            <div className="text-4xl">🎸</div>
            <p className="text-text-secondary text-sm">
              {search ? 'No tabs match your search.' : 'No saved tabs yet. Record or upload audio to get started!'}
            </p>
            {!search && (
              <button
                onClick={() => navigate('/record')}
                className="mt-1 bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
              >
                Start Transcribing
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((tab) => (
              <TabRow key={tab.id} tab={tab} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function StatCard({ label, value, loading }: { label: string; value: number; loading: boolean }) {
  return (
    <div className="bg-surface-card border border-surface-border rounded-xl px-3 py-3 text-center">
      {loading ? (
        <div className="h-6 w-8 bg-surface-raised rounded animate-pulse mx-auto mb-1" />
      ) : (
        <div className="font-display text-text-primary text-xl font-bold">{value}</div>
      )}
      <div className="text-text-secondary text-[10px] font-medium uppercase tracking-wide mt-0.5">
        {label}
      </div>
    </div>
  )
}

function QuickCard({
  icon, title, subtitle, color, onClick,
}: {
  icon: string; title: string; subtitle: string; color: string; onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`glass-card border rounded-2xl p-4 text-left transition-all
        active:scale-95 hover:border-brand/40
        focus:outline-none focus:ring-2 focus:ring-brand/30 ${color}`}
    >
      <div className="text-2xl mb-2" aria-hidden="true">{icon}</div>
      <div className="text-text-primary text-sm font-semibold">{title}</div>
      <div className="text-text-secondary text-xs mt-0.5">{subtitle}</div>
    </button>
  )
}

function TabRow({ tab }: { tab: SavedTab }) {
  const navigate = useNavigate()

  const skillEmoji: Record<string, string> = {
    beginner: '🌱',
    intermediate: '⚡',
    advanced: '🎸',
  }

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime()
    const days = Math.floor(diff / 86400000)
    if (days === 0) return 'Today'
    if (days === 1) return 'Yesterday'
    return `${days}d ago`
  }

  return (
    <button
      onClick={() => navigate('/library')}
      className="w-full glass-card rounded-xl px-4 py-3 flex items-center gap-3 text-left
        active:scale-[0.99] hover:border-brand/30 transition-all
        focus:outline-none focus:ring-1 focus:ring-brand/20"
    >
      <div className="text-xl" aria-hidden="true">{skillEmoji[tab.skill_level] ?? '🎸'}</div>
      <div className="flex-1 min-w-0">
        <div className="font-display text-text-primary text-sm font-medium truncate">{tab.title}</div>
        <div className="text-text-secondary text-xs mt-0.5">
          {tab.artist ?? 'Unknown artist'} · {timeAgo(tab.created_at)}
        </div>
      </div>
      {tab.is_favorite && <span className="text-amber-400 text-sm" aria-label="Favorited">★</span>}
    </button>
  )
}
