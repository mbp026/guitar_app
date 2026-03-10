/**
 * TranscriptionService.ts
 *
 * Handles all audio I/O and communication with the FastAPI backend.
 *
 * Design Goals:
 *  - Low-latency recording via Web Audio API + MediaRecorder
 *  - Works on both web (browser) and native (Capacitor/Cordova) platforms
 *  - Sends audio blob to /api/transcribe and returns a GuitarTab
 *  - Provides a real-time audio level meter via AnalyserNode
 */

import type {
  AudioBlob,
  GuitarTab,
  MidiNote,
  TranscriptionConfig,
  TranscriptionResponse,
} from '../types'

// ─── Constants ────────────────────────────────────────────────────────────────

const API_BASE = '/api'          // proxied to FastAPI in dev, absolute in prod
const SAMPLE_RATE = 44100        // Hz – standard for guitar audio
const FFT_SIZE = 2048            // AnalyserNode FFT for metering
const MIME_PRIORITIES = [        // Codec preference order
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/mp4',
]

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getSupportedMimeType(): string {
  for (const mime of MIME_PRIORITIES) {
    if (MediaRecorder.isTypeSupported(mime)) return mime
  }
  return '' // browser default
}

// ─── AudioRecorderSession ─────────────────────────────────────────────────────

/**
 * A self-contained audio recording session.
 *
 * Usage:
 *   const session = await AudioRecorderSession.create()
 *   session.start()
 *   // ... time passes, user taps stop ...
 *   const blob = await session.stop()
 *   session.destroy()
 */
export class AudioRecorderSession {
  private audioCtx: AudioContext
  private analyser: AnalyserNode
  private mediaStream: MediaStream
  private sourceNode: MediaStreamAudioSourceNode
  private mediaRecorder: MediaRecorder
  private chunks: Blob[] = []
  private startTime = 0
  private mimeType: string

  // Public level meter data (0.0 – 1.0). Poll this at ~60fps in React.
  public levelData: Float32Array<ArrayBuffer>

  private constructor(
    audioCtx: AudioContext,
    analyser: AnalyserNode,
    mediaStream: MediaStream,
    sourceNode: MediaStreamAudioSourceNode,
    mediaRecorder: MediaRecorder,
    mimeType: string,
  ) {
    this.audioCtx = audioCtx
    this.analyser = analyser
    this.mediaStream = mediaStream
    this.sourceNode = sourceNode
    this.mediaRecorder = mediaRecorder
    this.mimeType = mimeType
    this.levelData = new Float32Array(analyser.frequencyBinCount)
  }

  /** Request microphone access and set up the audio graph */
  static async create(): Promise<AudioRecorderSession> {
    const mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        sampleRate: SAMPLE_RATE,
        channelCount: 1,       // mono – sufficient for guitar
        echoCancellation: false,
        noiseSuppression: false,  // keep raw guitar signal
        autoGainControl: false,
      },
    })

    const audioCtx = new AudioContext({ sampleRate: SAMPLE_RATE })
    const analyser = audioCtx.createAnalyser()
    analyser.fftSize = FFT_SIZE
    analyser.smoothingTimeConstant = 0.6

    const sourceNode = audioCtx.createMediaStreamSource(mediaStream)
    // Graph: mic → analyser (no destination — we don't want mic playback)
    sourceNode.connect(analyser)

    const mimeType = getSupportedMimeType()
    const mediaRecorder = new MediaRecorder(mediaStream, {
      mimeType: mimeType || undefined,
      audioBitsPerSecond: 128_000,
    })

    return new AudioRecorderSession(
      audioCtx,
      analyser,
      mediaStream,
      sourceNode,
      mediaRecorder,
      mimeType,
    )
  }

  /** Start recording. Resolves immediately. */
  start(): void {
    this.chunks = []
    this.startTime = performance.now()
    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data)
    }
    // Collect chunks every 250ms for streaming-friendly blobs
    this.mediaRecorder.start(250)
  }

  /** Pause mid-recording (resumes with resume()). */
  pause(): void {
    if (this.mediaRecorder.state === 'recording') this.mediaRecorder.pause()
  }

  /** Resume a paused recording. */
  resume(): void {
    if (this.mediaRecorder.state === 'paused') this.mediaRecorder.resume()
  }

  /**
   * Stop recording and return the final AudioBlob.
   * Awaits the MediaRecorder `stop` event to flush all chunks.
   */
  stop(): Promise<AudioBlob> {
    return new Promise((resolve, reject) => {
      const durationMs = performance.now() - this.startTime

      this.mediaRecorder.onstop = () => {
        const blob = new Blob(this.chunks, {
          type: this.mimeType || 'audio/webm',
        })
        resolve({
          blob,
          mimeType: this.mimeType || 'audio/webm',
          durationMs,
          sampleRate: SAMPLE_RATE,
        })
      }

      this.mediaRecorder.onerror = (e) => reject(e)
      this.mediaRecorder.stop()
    })
  }

  /**
   * Sample the current audio level.
   * Returns a value between 0.0 (silence) and 1.0 (full scale).
   * Call this in a requestAnimationFrame loop for the meter UI.
   */
  getLevel(): number {
    this.analyser.getFloatTimeDomainData(this.levelData)
    let max = 0
    for (let i = 0; i < this.levelData.length; i++) {
      const abs = Math.abs(this.levelData[i])
      if (abs > max) max = abs
    }
    return Math.min(max, 1.0)
  }

  /**
   * Get frequency data for a visual spectrum display.
   * Returns a Uint8Array of length analyser.frequencyBinCount.
   */
  getFrequencyData(): Uint8Array {
    const data = new Uint8Array(this.analyser.frequencyBinCount)
    this.analyser.getByteFrequencyData(data)
    return data
  }

  /** Release all resources: stream tracks, audio context, nodes. */
  destroy(): void {
    try {
      this.mediaStream.getTracks().forEach((t) => t.stop())
      this.sourceNode.disconnect()
      this.audioCtx.close()
    } catch {
      // Ignore cleanup errors
    }
  }
}

// ─── TranscriptionService ─────────────────────────────────────────────────────

export class TranscriptionService {
  /**
   * Send an audio blob + config to the FastAPI backend.
   * Returns the GuitarTab and raw MIDI notes.
   *
   * @param audioBlob  - The recorded/uploaded audio
   * @param config     - SkillLevel + GuitarSetup (capo, tuning)
   * @param onProgress - Optional callback for upload progress (0-100)
   */
  static async transcribe(
    audioBlob: AudioBlob,
    config: TranscriptionConfig,
    onProgress?: (pct: number) => void,
  ): Promise<TranscriptionResponse> {
    const formData = new FormData()

    // Determine file extension from MIME type
    const ext = audioBlob.mimeType.includes('mp4') ? 'mp4'
              : audioBlob.mimeType.includes('ogg')  ? 'ogg'
              : 'webm'

    formData.append('audio', audioBlob.blob, `recording.${ext}`)
    formData.append('skill_level', config.skillLevel)
    formData.append('capo', String(config.setup.capo))
    formData.append('tuning', config.setup.tuning)

    return new Promise<TranscriptionResponse>((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('POST', `${API_BASE}/transcribe`)
      xhr.responseType = 'json'

      // Upload progress
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) {
          onProgress(Math.round((e.loaded / e.total) * 100))
        }
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(xhr.response as TranscriptionResponse)
        } else {
          const detail = xhr.response?.detail ?? `HTTP ${xhr.status}`
          reject(new Error(detail))
        }
      }

      xhr.onerror = () => reject(new Error('Network error during transcription'))
      xhr.ontimeout = () => reject(new Error('Transcription timed out'))
      xhr.timeout = 120_000  // 2 minute max

      xhr.send(formData)
    })
  }

  /**
   * Transcribe a user-provided File (MP3, WAV, etc.).
   * Wraps the File as an AudioBlob and delegates to transcribe().
   */
  static async transcribeFile(
    file: File,
    config: TranscriptionConfig,
    onProgress?: (pct: number) => void,
  ): Promise<TranscriptionResponse> {
    const audioBlob: AudioBlob = {
      blob: file,
      mimeType: file.type || 'audio/mpeg',
      durationMs: 0, // unknown until decoded
      sampleRate: 0, // backend will detect
    }
    return TranscriptionService.transcribe(audioBlob, config, onProgress)
  }

  /**
   * Fetch a previously-generated tab by ID (from Supabase cache).
   */
  static async getTabById(tabId: string): Promise<GuitarTab> {
    const res = await fetch(`${API_BASE}/tabs/${tabId}`)
    if (!res.ok) throw new Error(`Failed to fetch tab ${tabId}`)
    return res.json() as Promise<GuitarTab>
  }

  /**
   * Render a GuitarTab's slices into ASCII lines.
   * Runs client-side so there is no round-trip for display changes.
   *
   * Output example (6 strings, 16 slices per row):
   *   e|--0--3--5--3--0-----|
   *   B|--1--3--5--3--1-----|
   *   G|--0--2--5--2--0-----|
   *   D|--2--0--5--0--2-----|
   *   A|--3-----3-----3-----|
   *   E|---------------------|
   */
  static renderAsciiTab(tab: Pick<GuitarTab, 'slices'>): string[] {
    const STRING_LABELS = ['e', 'B', 'G', 'D', 'A', 'E'] // high → low
    const SLICES_PER_ROW = 16
    const lines: string[] = []

    const rows = chunk(tab.slices, SLICES_PER_ROW)

    for (const row of rows) {
      // Build 6 string lines for this row
      const stringLines: string[] = STRING_LABELS.map((label, strIdx) => {
        let line = `${label}|`
        for (const slice of row) {
          // slices.strings[0]=low-E(6), [5]=high-e(1)
          // strIdx 0 = 'e' (string 1) → slices index 5
          const sliceIdx = 5 - strIdx
          const val = slice.strings[sliceIdx]

          if (val === 'x') {
            line += '-x-'
          } else if (val === '-') {
            line += '---'
          } else {
            // Fret number, padded to 1 or 2 digits
            const fretStr = String(val)
            line += fretStr.length === 1 ? `-${fretStr}-` : `-${fretStr}`
          }
        }
        line += '|'
        return line
      })

      lines.push(...stringLines)
      lines.push('') // blank separator between rows
    }

    return lines
  }
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function chunk<T>(arr: T[], size: number): T[][] {
  const result: T[][] = []
  for (let i = 0; i < arr.length; i += size) {
    result.push(arr.slice(i, i + size))
  }
  return result
}

// ─── Audio file validation ────────────────────────────────────────────────────

export const ACCEPTED_AUDIO_TYPES = [
  'audio/mpeg',   // mp3
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/ogg',
  'audio/flac',
  'audio/mp4',
  'audio/webm',
  'audio/aac',
]

export const MAX_FILE_SIZE_MB = 50

export interface FileValidationResult {
  valid: boolean
  error?: string
}

export function validateAudioFile(file: File): FileValidationResult {
  if (!ACCEPTED_AUDIO_TYPES.includes(file.type) && !file.name.match(/\.(mp3|wav|ogg|flac|m4a|aac|webm)$/i)) {
    return { valid: false, error: `Unsupported format. Please upload MP3, WAV, OGG, or FLAC.` }
  }
  if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
    return { valid: false, error: `File too large. Max size is ${MAX_FILE_SIZE_MB} MB.` }
  }
  return { valid: true }
}

// Re-export MidiNote for consumers
export type { MidiNote }
