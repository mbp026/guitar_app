import { useState, useCallback } from 'react'
import type { GuitarTab } from '../../types'
import { fetchLyrics } from '../../services/lrclibService'

interface Props {
  tab: GuitarTab
  onSave?: () => void
  isSaving?: boolean
  initialLyrics?: string | null
}

const STRING_COLORS: Record<string, string> = {
  e: 'text-amber-400',
  B: 'text-emerald-400',
  G: 'text-blue-400',
  D: 'text-violet-400',
  A: 'text-rose-400',
  E: 'text-zinc-400',
}

export default function TabDisplay({ tab, onSave, isSaving, initialLyrics }: Props) {
  const lines = tab.asciiLines ?? []

  const [showLyrics, setShowLyrics] = useState(false)
  const [lyrics, setLyrics] = useState<string>(initialLyrics ?? tab.lyrics ?? '')
  const [lyricsLoading, setLyricsLoading] = useState(false)
  const [lyricsError, setLyricsError] = useState<string | null>(null)
  const [manualMode, setManualMode] = useState(false)

  const handleFetchLyrics = useCallback(async () => {
    if (!tab.artist || !tab.title) {
      setManualMode(true)
      return
    }
    setLyricsLoading(true)
    setLyricsError(null)
    const result = await fetchLyrics(tab.title, tab.artist)
    if (result?.plainLyrics) {
      setLyrics(result.plainLyrics)
      setManualMode(false)
    } else {
      setLyricsError('Lyrics not found. You can paste them manually.')
      setManualMode(true)
    }
    setLyricsLoading(false)
  }, [tab.title, tab.artist])

  const handleToggleLyrics = () => {
    if (!showLyrics && !lyrics) handleFetchLyrics()
    setShowLyrics((v) => !v)
  }

  const rows: string[][] = []
  let current: string[] = []
  for (const line of lines) {
    if (line === '') {
      if (current.length) { rows.push(current); current = [] }
    } else {
      current.push(line)
    }
  }
  if (current.length) rows.push(current)

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-start justify-between px-4 pt-4 pb-2">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-text-primary font-bold text-lg leading-tight truncate">{tab.title}</h2>
          {tab.artist && (
            <p className="text-text-secondary text-sm truncate">{tab.artist}</p>
          )}
          <div className="flex flex-wrap gap-2 mt-1.5">
            <Badge>{tab.skillLevel}</Badge>
            <Badge>{tab.setup.tuning.replace('_', ' ')}</Badge>
            {tab.setup.capo > 0 && <Badge>Capo {tab.setup.capo}</Badge>}
          </div>

          {/* Lyrics toggle */}
          <div className="flex items-center gap-2 mt-2">
            <button
              onClick={handleToggleLyrics}
              aria-label={showLyrics ? 'Hide lyrics' : 'Show lyrics'}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold
                border transition-all focus:outline-none ${
                showLyrics
                  ? 'bg-tan/20 border-tan/50 text-tan'
                  : 'border-surface-border text-text-secondary hover:border-tan/30'
              }`}
            >
              <svg className="w-3 h-3" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path d="M9 3v7.5a2.5 2.5 0 1 1-1-2V5.5L5 6.5V13a2.5 2.5 0 1 1-1-2V6l5-1.5V3h1z"/>
              </svg>
              Lyrics
            </button>
            {showLyrics && lyrics && !lyricsLoading && (
              <button
                onClick={() => setManualMode((v) => !v)}
                className="text-text-secondary text-xs hover:text-text-primary transition-colors"
              >
                {manualMode ? 'Cancel edit' : 'Edit'}
              </button>
            )}
          </div>
        </div>

        {onSave && (
          <button
            onClick={onSave}
            disabled={isSaving}
            aria-label="Save tab"
            className="flex items-center gap-1.5 bg-brand hover:bg-brand-dark text-white text-sm
              font-semibold px-3.5 py-2 rounded-lg disabled:opacity-50 transition-colors
              focus:outline-none focus:ring-2 focus:ring-brand/40 flex-shrink-0 ml-3"
          >
            {isSaving ? (
              <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity="0.2"/>
                <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 3H7a2 2 0 00-2 2v16l7-3 7 3V5a2 2 0 00-2-2z" />
              </svg>
            )}
            Save
          </button>
        )}
      </div>

      {/* Lyrics panel */}
      {showLyrics && (
        <div className="px-4 pb-3 border-b border-surface-border">
          {lyricsLoading ? (
            <div className="flex items-center gap-2 text-text-secondary text-xs py-2">
              <svg className="w-3 h-3 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity="0.2"/>
                <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
              </svg>
              Fetching lyrics…
            </div>
          ) : manualMode ? (
            <textarea
              value={lyrics}
              onChange={(e) => setLyrics(e.target.value)}
              placeholder="Paste lyrics here…"
              aria-label="Lyrics text"
              className="w-full bg-surface-card border border-surface-border rounded-xl
                p-3 text-text-secondary text-xs leading-relaxed resize-none
                focus:outline-none focus:border-brand/40 min-h-[120px]"
            />
          ) : lyrics ? (
            <div className="text-text-secondary text-xs leading-relaxed whitespace-pre-wrap max-h-40 overflow-y-auto">
              {lyrics}
            </div>
          ) : lyricsError ? (
            <div className="space-y-2">
              <p className="text-text-secondary text-xs">{lyricsError}</p>
              <button
                onClick={() => setManualMode(true)}
                className="text-brand text-xs hover:underline focus:outline-none"
              >
                Paste lyrics manually
              </button>
            </div>
          ) : null}
        </div>
      )}

      {/* Legend */}
      <div className="flex items-center gap-3 px-4 py-2 border-b border-surface-border">
        <span className="section-label mr-1">Strings</span>
        {Object.entries(STRING_COLORS).map(([str, color]) => (
          <div key={str} className="flex items-center gap-1" aria-hidden="true">
            <div className={`w-1.5 h-1.5 rounded-full ${color.replace('text-', 'bg-')}`} />
            <span className={`text-[10px] font-mono font-medium ${color}`}>{str}</span>
          </div>
        ))}
      </div>

      {/* Tab canvas */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 pb-4">
        {rows.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-text-secondary text-sm">
            No tab data available
          </div>
        ) : (
          <div
            className="rounded-xl bg-[#0A0A0A] border border-surface-border overflow-x-auto p-4"
            style={{ scrollbarWidth: 'thin', scrollbarColor: '#2C2C2C transparent' }}
          >
            {rows.map((row, rowIdx) => (
              <div key={rowIdx} className={rowIdx < rows.length - 1 ? 'mb-6' : ''}>
                {row.map((line, lineIdx) => {
                  const stringLabel = line[0] as string
                  const colorClass = STRING_COLORS[stringLabel] ?? 'text-text-primary'
                  return (
                    <div key={lineIdx} className={`tab-display ${colorClass}`}>
                      {line}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium
      bg-surface-card border border-surface-border text-text-secondary uppercase tracking-wide">
      {children}
    </span>
  )
}
