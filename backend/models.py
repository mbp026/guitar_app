"""
Pydantic models shared between main.py and fingering_logic.py.
Mirrors the TypeScript types in src/types/index.ts.
"""

from __future__ import annotations

from enum import Enum
from typing import List, Literal, Optional, Union
from pydantic import BaseModel, Field


# ─── Enums ────────────────────────────────────────────────────────────────────

class SkillLevel(str, Enum):
    beginner     = "beginner"
    intermediate = "intermediate"
    advanced     = "advanced"


class TuningPreset(str, Enum):
    standard       = "standard"
    drop_d         = "drop_d"
    open_g         = "open_g"
    open_e         = "open_e"
    half_step_down = "half_step_down"
    dadgad         = "dadgad"


# Open-string MIDI pitches for each tuning.
# Index 0 = string 6 (low E), index 5 = string 1 (high e).
TUNING_MIDI: dict[TuningPreset, list[int]] = {
    TuningPreset.standard:       [40, 45, 50, 55, 59, 64],  # E A D G B e
    TuningPreset.drop_d:         [38, 45, 50, 55, 59, 64],  # D A D G B e
    TuningPreset.open_g:         [38, 43, 50, 55, 59, 62],  # D G D G B D
    TuningPreset.open_e:         [40, 47, 52, 56, 59, 64],  # E B E G# B E
    TuningPreset.half_step_down: [39, 44, 49, 54, 58, 63],  # Eb Ab Db Gb Bb eb
    TuningPreset.dadgad:         [38, 45, 50, 55, 57, 62],  # D A D G A D
}

# Maximum playable fret (above nut limit is less useful for tab)
MAX_FRET = 24


# ─── Guitar Setup ─────────────────────────────────────────────────────────────

class GuitarSetup(BaseModel):
    capo: int = Field(default=0, ge=0, le=12)
    tuning: TuningPreset = TuningPreset.standard


# ─── MIDI Note ────────────────────────────────────────────────────────────────

class MidiNote(BaseModel):
    pitch_midi: int = Field(..., ge=0, le=127)
    pitch_hz: float
    start_time_sec: float
    end_time_sec: float
    amplitude: float = Field(..., ge=0.0, le=1.0)


# ─── Tab Slice ────────────────────────────────────────────────────────────────

# Each string value: fret number (int), 'x' (muted), or '-' (not played)
StringValue = Union[int, Literal["x"], Literal["-"]]


class TabSlice(BaseModel):
    time_sec: float
    # Index 0 = low E (string 6), index 5 = high e (string 1)
    strings: List[StringValue] = Field(default_factory=lambda: ["-"] * 6)


# ─── Guitar Tab ───────────────────────────────────────────────────────────────

class GuitarTab(BaseModel):
    id: str
    title: str
    artist: Optional[str] = None
    skill_level: SkillLevel
    setup: GuitarSetup
    slices: List[TabSlice]
    bpm: Optional[float] = None
    created_at: str
    ascii_lines: Optional[List[str]] = None


# ─── API Request / Response ───────────────────────────────────────────────────

class TranscriptionResponse(BaseModel):
    tab_id: str
    tab: GuitarTab
    midi_notes: List[MidiNote]
    processing_ms: float
