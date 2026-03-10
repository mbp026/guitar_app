const LRCLIB_BASE = 'https://lrclib.net/api'

export interface LrcLibResult {
  plainLyrics: string | null
  syncedLyrics: string | null
}

export async function fetchLyrics(
  title: string,
  artist: string,
): Promise<LrcLibResult | null> {
  try {
    const params = new URLSearchParams({ track_name: title, artist_name: artist })
    const res = await fetch(`${LRCLIB_BASE}/get?${params}`, {
      headers: { 'Lrclib-Client': 'Tabinator/1.0' },
    })
    if (res.status === 404) return null
    if (!res.ok) return null
    const data = await res.json()
    return {
      plainLyrics: data.plainLyrics ?? null,
      syncedLyrics: data.syncedLyrics ?? null,
    }
  } catch {
    return null
  }
}
