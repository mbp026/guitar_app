"""
main.py — Tabinator FastAPI Backend
====================================

Endpoints
---------
POST /transcribe
    Accepts a multipart form with:
      - audio:       audio file (mp3, wav, ogg, webm, flac)
      - skill_level: "beginner" | "intermediate" | "advanced"
      - capo:        int 0-12
      - tuning:      TuningPreset string

    Returns: TranscriptionResponse (JSON)

GET /health
    Liveness probe.

Architecture
------------
Audio file → Basic Pitch (polyphonic MIDI) → FingeringLogic → GuitarTab JSON

Run with:
    uvicorn main:app --reload --host 0.0.0.0 --port 8000
"""

from __future__ import annotations

import io
import time
import tempfile
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Annotated

import numpy as np
import soundfile as sf
from fastapi import FastAPI, File, Form, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

# Basic Pitch imports
from basic_pitch.inference import predict as basic_pitch_predict
from basic_pitch import ICASSP_2022_MODEL_PATH

from models import (
    GuitarSetup,
    GuitarTab,
    MidiNote,
    SkillLevel,
    TranscriptionResponse,
    TuningPreset,
)
from fingering_logic import AsciiTabRenderer, FingeringLogic


# ─── App Setup ────────────────────────────────────────────────────────────────

app = FastAPI(
    title="Tabinator API",
    version="0.1.0",
    description="Guitar audio transcription → tab generation powered by Basic Pitch + custom fingering logic.",
)

# Allow all origins during development (tighten for production)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Supported audio MIME types → temp file extension
MIME_TO_EXT: dict[str, str] = {
    "audio/mpeg": ".mp3",
    "audio/mp3": ".mp3",
    "audio/wav": ".wav",
    "audio/wave": ".wav",
    "audio/x-wav": ".wav",
    "audio/ogg": ".ogg",
    "audio/flac": ".flac",
    "audio/mp4": ".m4a",
    "audio/webm": ".webm",
    "audio/aac": ".aac",
}

# Basic Pitch confidence thresholds
NOTE_ONSET_THRESHOLD = 0.5
NOTE_FRAME_THRESHOLD = 0.3
MIN_NOTE_DURATION_SEC = 0.058   # ~1 frame at 43.07 fps


# ─── Health ───────────────────────────────────────────────────────────────────

@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "tabinator-api"}


# ─── /transcribe ──────────────────────────────────────────────────────────────

@app.post("/transcribe", response_model=TranscriptionResponse)
async def transcribe(
    audio: Annotated[UploadFile, File(description="Guitar audio file (MP3, WAV, OGG, FLAC)")],
    skill_level: Annotated[str, Form()] = "intermediate",
    capo: Annotated[int, Form(ge=0, le=12)] = 0,
    tuning: Annotated[str, Form()] = "standard",
) -> TranscriptionResponse:
    """
    Main transcription endpoint.

    1. Validate + save audio to a temp file.
    2. Run Basic Pitch polyphonic pitch detection.
    3. Convert MIDI events → MidiNote objects.
    4. Run FingeringLogic to produce TabSlice list.
    5. Render ASCII tab.
    6. Return TranscriptionResponse.
    """
    start_ms = time.monotonic() * 1000

    # ── Validate inputs ──
    try:
        skill = SkillLevel(skill_level)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid skill_level: '{skill_level}'. Must be beginner|intermediate|advanced.",
        )

    try:
        tuning_preset = TuningPreset(tuning)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid tuning: '{tuning}'.",
        )

    content_type = audio.content_type or ""
    ext = MIME_TO_EXT.get(content_type)
    if ext is None:
        # Fall back to filename extension
        filename = audio.filename or ""
        ext = Path(filename).suffix.lower() or ".wav"

    # ── Read audio into temp file ──
    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded audio file is empty.",
        )

    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp.write(audio_bytes)
        tmp_path = tmp.name

    try:
        # ── Basic Pitch inference ──
        midi_notes = _run_basic_pitch(tmp_path)
    except Exception as exc:
        os.unlink(tmp_path)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Pitch detection failed: {exc}",
        )
    finally:
        # Ensure cleanup even if exception was re-raised above
        if os.path.exists(tmp_path):
            os.unlink(tmp_path)

    if not midi_notes:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="No pitched notes detected. Make sure the audio contains guitar notes.",
        )

    # ── Fingering Logic ──
    setup = GuitarSetup(capo=capo, tuning=tuning_preset)
    engine = FingeringLogic(skill_level=skill, setup=setup)

    # Infer title from filename
    title = Path(audio.filename or "Recording").stem.replace("_", " ").title()

    tab: GuitarTab = engine.process(midi_notes, title=title)

    # ── ASCII rendering ──
    tab.ascii_lines = AsciiTabRenderer.render(tab.slices)

    elapsed_ms = time.monotonic() * 1000 - start_ms

    return TranscriptionResponse(
        tab_id=tab.id,
        tab=tab,
        midi_notes=midi_notes,
        processing_ms=round(elapsed_ms, 2),
    )


# ─── Basic Pitch Runner ───────────────────────────────────────────────────────

def _run_basic_pitch(audio_path: str) -> list[MidiNote]:
    """
    Run Spotify's Basic Pitch model and convert output to MidiNote objects.

    Basic Pitch returns a pretty_midi.PrettyMIDI object plus supplementary data.
    We iterate over the first (and usually only) instrument's notes.
    """
    # basic_pitch.inference.predict returns (model_output, midi_data, note_events)
    _model_output, midi_data, _note_events = basic_pitch_predict(
        audio_path=audio_path,
        model_or_model_path=ICASSP_2022_MODEL_PATH,
        onset_threshold=NOTE_ONSET_THRESHOLD,
        frame_threshold=NOTE_FRAME_THRESHOLD,
        minimum_note_length=int(MIN_NOTE_DURATION_SEC * 1000),  # milliseconds
        multiple_pitch_bends=False,  # single instrument
        melodia_trick=True,          # improves melody tracking
    )

    notes: list[MidiNote] = []

    for instrument in midi_data.instruments:
        for note in instrument.notes:
            # pretty_midi pitch = MIDI note number
            pitch_hz = _midi_to_hz(note.pitch)
            notes.append(
                MidiNote(
                    pitch_midi=note.pitch,
                    pitch_hz=pitch_hz,
                    start_time_sec=note.start,
                    end_time_sec=note.end,
                    amplitude=note.velocity / 127.0,
                )
            )

    # Sort by onset time
    notes.sort(key=lambda n: n.start_time_sec)
    return notes


def _midi_to_hz(midi_note: int) -> float:
    """Convert MIDI note number to frequency in Hz (A4 = 440 Hz)."""
    return 440.0 * (2.0 ** ((midi_note - 69) / 12.0))


# ─── Entry Point ──────────────────────────────────────────────────────────────

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info",
    )
