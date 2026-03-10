// ─── Skill / Difficulty ───────────────────────────────────────────────────────

export type SkillLevel = 'beginner' | 'intermediate' | 'advanced'

// ─── Tuning ───────────────────────────────────────────────────────────────────

export type TuningPreset =
  | 'standard'      // E A D G B e
  | 'drop_d'        // D A D G B e
  | 'open_g'        // D G D G B D
  | 'open_e'        // E B E G# B E
  | 'half_step_down' // Eb Ab Db Gb Bb eb
  | 'dadgad'        // D A D G A D

export interface GuitarSetup {
  capo: number          // 0-12
  tuning: TuningPreset
}

// ─── Transcription Wizard State ───────────────────────────────────────────────

export interface TranscriptionConfig {
  skillLevel: SkillLevel
  setup: GuitarSetup
}

// ─── Audio / Recording ────────────────────────────────────────────────────────

export type RecordingState = 'idle' | 'recording' | 'paused' | 'processing' | 'done' | 'error'

export interface AudioBlob {
  blob: Blob
  mimeType: string
  durationMs: number
  sampleRate: number
}

// ─── MIDI / MIR ───────────────────────────────────────────────────────────────

/** A single note event from Basic Pitch or equivalent */
export interface MidiNote {
  pitchMidi: number       // 0-127
  pitchHz: number
  startTimeSec: number
  endTimeSec: number
  amplitude: number       // 0.0-1.0 confidence
}

/** Onset of simultaneous notes (a "moment" in time) */
export interface NoteOnset {
  timeSec: number
  notes: MidiNote[]
}

// ─── Fingering / Tab ──────────────────────────────────────────────────────────

export type StringNumber = 1 | 2 | 3 | 4 | 5 | 6  // 1=high-e, 6=low-E

export interface FretPosition {
  string: StringNumber
  fret: number            // 0=open, -1=muted (x)
  finger?: 1 | 2 | 3 | 4 // optional fingering hint
}

/** One time-slice of a 6-string tab (one beat/chord) */
export interface TabSlice {
  timeSec: number
  /** Indexed 0-5, index 0 = low E (string 6), index 5 = high e (string 1) */
  strings: (number | 'x' | '-')[]
}

/** A complete rendered tab */
export interface GuitarTab {
  id: string
  title: string
  artist?: string
  skillLevel: SkillLevel
  setup: GuitarSetup
  slices: TabSlice[]
  bpm?: number
  createdAt: string       // ISO date
  asciiLines?: string[]   // Pre-rendered ASCII for display
  lyrics?: string         // Plain text lyrics, newline-separated
}

// ─── Transcription API ────────────────────────────────────────────────────────

export interface TranscriptionRequest {
  config: TranscriptionConfig
  // Multipart: audio file sent as form-data
}

export interface TranscriptionResponse {
  tabId: string
  tab: GuitarTab
  midiNotes: MidiNote[]
  processingMs: number
}

export interface TranscriptionError {
  code: 'NO_AUDIO' | 'PROCESSING_FAILED' | 'UNSUPPORTED_FORMAT' | 'PITCH_DETECTION_FAILED'
  message: string
}

// ─── Supabase DB Types ────────────────────────────────────────────────────────

export interface SavedTab {
  id: string
  user_id: string
  title: string
  artist: string | null
  skill_level: SkillLevel
  tuning: TuningPreset
  capo: number
  tab_data: GuitarTab
  created_at: string
  updated_at: string
  is_favorite: boolean
  lyrics: string | null
}

export interface UserProfile {
  id: string
  email: string
  display_name: string | null
  avatar_url: string | null
  default_skill_level: SkillLevel
  default_tuning: TuningPreset
  tab_count: number
  created_at: string
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export interface AuthState {
  user: UserProfile | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, displayName: string) => Promise<void>
  signOut: () => Promise<void>
}
