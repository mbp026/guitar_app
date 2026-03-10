"""
fingering_logic.py
==================

The Fingering Logic Engine.

Given a list of MidiNote objects (from Basic Pitch) and a TranscriptionConfig,
this module produces a list of TabSlice objects — one per temporal onset.

Algorithm Overview
------------------
1.  **Quantize** continuous note events into discrete time buckets (onsets).
2.  **For each onset**, find candidate fret positions for every note.
3.  **Score** candidate voicings by:
    a. Fret-span (prefer notes within a 4-fret window)
    b. String reuse penalty (same string can't play two notes simultaneously)
    c. Skill-level constraints (Beginner → triads only, etc.)
4.  **Select** the best-scoring voicing.
5.  Return the list of TabSlice objects.

Skill Level Behaviour
---------------------
- Beginner:     Max 3 simultaneous notes. Map to root-position voicings (lowest frets).
                Prefer open strings. Ignore extensions (9ths, 11ths, 13ths).
- Intermediate: Up to 5 notes. Barre chord shapes included. Extensions ignored.
- Advanced:     Full polyphonic — up to 6 notes, any fret position, extensions kept.
"""

from __future__ import annotations

import itertools
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import List, Optional, Tuple

from models import (
    GuitarSetup,
    GuitarTab,
    MidiNote,
    MAX_FRET,
    SkillLevel,
    StringValue,
    TabSlice,
    TUNING_MIDI,
)


# ─── Constants ────────────────────────────────────────────────────────────────

ONSET_RESOLUTION_SEC = 0.05   # notes within 50 ms → same onset
PREFERRED_SPAN = 4             # try to keep notes within this many frets
SPAN_PENALTY_WEIGHT = 2.0      # cost per extra fret beyond PREFERRED_SPAN
OPEN_STRING_BONUS = 0.5        # slight bonus for open strings (ergonomic)
HIGH_FRET_PENALTY = 0.1        # small cost per fret (prefer lower positions)
MAX_NOTES_BY_SKILL = {
    SkillLevel.beginner:     3,
    SkillLevel.intermediate: 5,
    SkillLevel.advanced:     6,
}


# ─── Data Structures ──────────────────────────────────────────────────────────

@dataclass
class FretPosition:
    """A single note placed on a specific string/fret."""
    string_idx: int    # 0 = low E (string 6), 5 = high e (string 1)
    fret: int
    midi_pitch: int

    @property
    def score(self) -> float:
        """Lower is better (cost-based scoring)."""
        cost = self.fret * HIGH_FRET_PENALTY
        if self.fret == 0:
            cost -= OPEN_STRING_BONUS
        return cost


@dataclass
class Voicing:
    """A set of FretPositions — one per note in the onset."""
    positions: List[FretPosition] = field(default_factory=list)

    @property
    def fret_span(self) -> int:
        non_open = [p.fret for p in self.positions if p.fret > 0]
        if len(non_open) < 2:
            return 0
        return max(non_open) - min(non_open)

    @property
    def cost(self) -> float:
        base = sum(p.score for p in self.positions)
        span = self.fret_span
        if span > PREFERRED_SPAN:
            base += (span - PREFERRED_SPAN) * SPAN_PENALTY_WEIGHT
        return base

    @property
    def strings_used(self) -> set[int]:
        return {p.string_idx for p in self.positions}


# ─── Core Engine ──────────────────────────────────────────────────────────────

class FingeringLogic:
    """
    Converts a list of MidiNote events into guitar tab slices.

    Parameters
    ----------
    skill_level : SkillLevel
    setup       : GuitarSetup  (capo + tuning)
    """

    def __init__(self, skill_level: SkillLevel, setup: GuitarSetup) -> None:
        self.skill_level = skill_level
        self.setup = setup
        self.max_notes = MAX_NOTES_BY_SKILL[skill_level]

        # Effective open-string MIDI pitches after capo
        base_tuning = TUNING_MIDI[setup.tuning]
        self.open_pitches: List[int] = [p + setup.capo for p in base_tuning]

    # ── Public API ────────────────────────────────────────────────────────────

    def process(self, notes: List[MidiNote], title: str = "Untitled") -> GuitarTab:
        """
        Main entry point.

        Parameters
        ----------
        notes : list of MidiNote
        title : str

        Returns
        -------
        GuitarTab
        """
        onsets = self._quantize(notes)
        slices: List[TabSlice] = []

        for time_sec, onset_notes in onsets:
            filtered = self._apply_skill_filter(onset_notes)
            voicing = self._best_voicing(filtered)
            slices.append(self._voicing_to_slice(time_sec, voicing))

        return GuitarTab(
            id=str(uuid.uuid4()),
            title=title,
            skill_level=self.skill_level,
            setup=self.setup,
            slices=slices,
            created_at=datetime.now(timezone.utc).isoformat(),
        )

    # ── Step 1: Quantize ──────────────────────────────────────────────────────

    def _quantize(
        self, notes: List[MidiNote]
    ) -> List[Tuple[float, List[MidiNote]]]:
        """
        Group notes into temporal onsets within ONSET_RESOLUTION_SEC windows.
        Returns list of (onset_time_sec, [notes]) sorted by time.
        """
        if not notes:
            return []

        sorted_notes = sorted(notes, key=lambda n: n.start_time_sec)
        onsets: List[Tuple[float, List[MidiNote]]] = []
        current_group: List[MidiNote] = []
        bucket_start = sorted_notes[0].start_time_sec

        for note in sorted_notes:
            if note.start_time_sec - bucket_start <= ONSET_RESOLUTION_SEC:
                current_group.append(note)
            else:
                onsets.append((bucket_start, current_group))
                current_group = [note]
                bucket_start = note.start_time_sec

        if current_group:
            onsets.append((bucket_start, current_group))

        return onsets

    # ── Step 2: Skill Filtering ───────────────────────────────────────────────

    def _apply_skill_filter(self, notes: List[MidiNote]) -> List[MidiNote]:
        """
        Reduce the note set per skill level constraints.

        - Beginner: keep the 3 most prominent notes (by amplitude).
          Also prefer root + fifth + octave if clearly a chord.
        - Intermediate: keep up to 5 notes, sort by amplitude.
        - Advanced: keep all (up to 6).
        """
        # Sort by amplitude (confidence) descending
        sorted_notes = sorted(notes, key=lambda n: n.amplitude, reverse=True)

        if self.skill_level == SkillLevel.beginner:
            return self._triad_reduction(sorted_notes[:self.max_notes])

        return sorted_notes[:self.max_notes]

    def _triad_reduction(self, notes: List[MidiNote]) -> List[MidiNote]:
        """
        For Beginner mode: given up to 3 notes, try to map them to a
        root-position voicing (root, 3rd/5th in the lowest register).
        If only 1 note, return as-is.
        """
        if len(notes) <= 1:
            return notes

        # Sort by pitch ascending for root-position logic
        by_pitch = sorted(notes, key=lambda n: n.pitch_midi)

        # Keep root (lowest) + top 2 by amplitude (avoid extensions > octave)
        root = by_pitch[0]
        others = sorted(notes[1:], key=lambda n: n.amplitude, reverse=True)

        # Strip notes more than an octave above root (extensions)
        in_range = [n for n in others if n.pitch_midi - root.pitch_midi <= 14]
        return [root] + in_range[: self.max_notes - 1]

    # ── Step 3: Find candidates + score voicings ──────────────────────────────

    def _candidates_for_pitch(self, midi_pitch: int) -> List[FretPosition]:
        """
        Return all valid fret positions that can play `midi_pitch`.
        Filters by MAX_FRET and capo offset.
        """
        candidates: List[FretPosition] = []
        for string_idx, open_pitch in enumerate(self.open_pitches):
            fret = midi_pitch - open_pitch
            if 0 <= fret <= MAX_FRET:
                candidates.append(FretPosition(string_idx, fret, midi_pitch))
        return candidates

    def _best_voicing(self, notes: List[MidiNote]) -> Optional[Voicing]:
        """
        Enumerate candidate voicings for the given notes and return
        the lowest-cost valid voicing.

        A voicing is invalid if two notes share the same string.
        We prune the search space by limiting to the 4 lowest-fret
        candidates per note.
        """
        if not notes:
            return None

        # Build candidate lists per note (limit to 4 lowest-fret options)
        per_note_candidates: List[List[FretPosition]] = []
        for note in notes:
            cands = sorted(
                self._candidates_for_pitch(note.pitch_midi),
                key=lambda p: p.fret,
            )[:4]
            if not cands:
                # Note is out of range — skip
                continue
            per_note_candidates.append(cands)

        if not per_note_candidates:
            return None

        best: Optional[Voicing] = None
        best_cost = float("inf")

        # Cartesian product of candidate positions
        for combo in itertools.product(*per_note_candidates):
            voicing = Voicing(list(combo))
            # Constraint: no two positions on the same string
            if len(voicing.strings_used) < len(combo):
                continue
            cost = voicing.cost
            if cost < best_cost:
                best_cost = cost
                best = voicing

        return best

    # ── Step 4: Voicing → TabSlice ────────────────────────────────────────────

    def _voicing_to_slice(
        self, time_sec: float, voicing: Optional[Voicing]
    ) -> TabSlice:
        """
        Convert a Voicing to a TabSlice.
        Strings not in the voicing are marked '-' (not played).
        """
        strings: List[StringValue] = ["-"] * 6
        if voicing:
            for pos in voicing.positions:
                strings[pos.string_idx] = pos.fret
        return TabSlice(time_sec=time_sec, strings=strings)


# ─── ASCII Renderer ───────────────────────────────────────────────────────────

class AsciiTabRenderer:
    """
    Renders a list of TabSlice objects to ASCII tab format.

    Example output (16 slices per row):
        e|--0--3--5--3--0--|
        B|--1--3--5--3--1--|
        G|--0--2--5--2--0--|
        D|--2--0--5--0--2--|
        A|--3-----3-----3--|
        E|-----------------|
    """

    STRING_LABELS = ["E", "A", "D", "G", "B", "e"]  # index 0=low E, 5=high e
    SLICES_PER_ROW = 16

    @classmethod
    def render(cls, slices: List[TabSlice]) -> List[str]:
        if not slices:
            return []

        lines: List[str] = []
        rows = [
            slices[i : i + cls.SLICES_PER_ROW]
            for i in range(0, len(slices), cls.SLICES_PER_ROW)
        ]

        for row in rows:
            # Build one line per string (0=low E shown as last, 5=high e shown first)
            row_lines: List[str] = []
            for str_idx_display in reversed(range(6)):
                label = cls.STRING_LABELS[str_idx_display]
                line = f"{label}|"
                for sl in row:
                    val = sl.strings[str_idx_display]
                    if val == "-":
                        line += "---"
                    elif val == "x":
                        line += "-x-"
                    else:
                        fret_str = str(val)
                        line += f"-{fret_str}-" if len(fret_str) == 1 else f"-{fret_str}"
                line += "|"
                row_lines.append(line)

            lines.extend(row_lines)
            lines.append("")  # blank separator

        return lines


# ─── Quick self-test ──────────────────────────────────────────────────────────

if __name__ == "__main__":
    from models import GuitarSetup, SkillLevel, TuningPreset

    # Simulate G major chord: G B D (MIDI 55, 59, 62)
    test_notes = [
        MidiNote(
            pitch_midi=55, pitch_hz=196.0,
            start_time_sec=0.0, end_time_sec=0.5, amplitude=0.9,
        ),
        MidiNote(
            pitch_midi=59, pitch_hz=246.9,
            start_time_sec=0.05, end_time_sec=0.5, amplitude=0.85,
        ),
        MidiNote(
            pitch_midi=62, pitch_hz=293.7,
            start_time_sec=0.02, end_time_sec=0.5, amplitude=0.8,
        ),
        # Walking bass line: E → F# → G → A
        MidiNote(
            pitch_midi=40, pitch_hz=82.4,
            start_time_sec=0.6, end_time_sec=1.0, amplitude=0.9,
        ),
        MidiNote(
            pitch_midi=42, pitch_hz=92.5,
            start_time_sec=1.0, end_time_sec=1.4, amplitude=0.9,
        ),
        MidiNote(
            pitch_midi=43, pitch_hz=98.0,
            start_time_sec=1.4, end_time_sec=1.8, amplitude=0.9,
        ),
        MidiNote(
            pitch_midi=45, pitch_hz=110.0,
            start_time_sec=1.8, end_time_sec=2.2, amplitude=0.9,
        ),
    ]

    for skill in SkillLevel:
        setup = GuitarSetup(capo=0, tuning=TuningPreset.standard)
        engine = FingeringLogic(skill_level=skill, setup=setup)
        tab = engine.process(test_notes, title=f"Test — {skill.value}")
        ascii_lines = AsciiTabRenderer.render(tab.slices)
        print(f"\n{'='*50}")
        print(f"Skill: {skill.value.upper()}")
        print(f"{'='*50}")
        for line in ascii_lines:
            print(line)
