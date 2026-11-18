export type TrackCandidate = {
  name: string;
  instrument: string;
  program: number;
  notes: number;
};

export type PianoScoreNote = {id: string; beat: number; pitch: number; staff: number; duration?: number; partId?: string};
export type PianoMidiNote = {
  id: string;
  beat: number;
  time: number;
  duration: number;
  pitch: number;
  velocity: number;
  staff: number;
  partId?: string;
};

/** Collapse same-pitch MIDI events at effectively the same onset when the score has fewer matching noteheads. */
export function collapseDuplicatePianoOnsets(scoreNotes: PianoScoreNote[], midiNotes: PianoMidiNote[], beatTolerance = 0.005) {
  const sorted = [...midiNotes].sort((a, b) => (a.partId || '').localeCompare(b.partId || '') || a.pitch - b.pitch || a.beat - b.beat || a.time - b.time);
  const groups: PianoMidiNote[][] = [];
  for (const note of sorted) {
    const group = groups.at(-1);
    const first = group?.[0];
    if (first && first.partId === note.partId && first.pitch === note.pitch && Math.abs(first.beat - note.beat) <= beatTolerance) group!.push(note);
    else groups.push([note]);
  }

  const normalized: PianoMidiNote[] = [];
  let duplicates = 0;
  for (const group of groups) {
    if (group.length < 2) { normalized.push(...group); continue; }
    const beat = group.reduce((sum, note) => sum + note.beat, 0) / group.length;
    const targets = scoreNotes.filter(note => (!group[0].partId || note.partId === group[0].partId) && note.pitch === group[0].pitch && Math.abs(note.beat - beat) <= beatTolerance);
    if (!targets.length || targets.length >= group.length) { normalized.push(...group); continue; }

    const available = [...group];
    for (const target of targets) {
      let bestIndex = 0;
      let bestCost = Number.POSITIVE_INFINITY;
      available.forEach((note, index) => {
        const timingCost = Math.abs(note.beat - target.beat);
        const durationCost = target.duration === undefined ? 0 : Math.abs(note.duration - target.duration) * 0.01;
        const cost = timingCost + durationCost;
        if (cost < bestCost) { bestCost = cost; bestIndex = index; }
      });
      normalized.push(available.splice(bestIndex, 1)[0]);
    }
    duplicates += available.length;
  }
  return {notes: normalized.sort((a, b) => a.time - b.time || a.pitch - b.pitch), duplicates};
}

export function selectPianoTracks<T extends TrackCandidate>(tracks: T[]): T[] {
  const sounding = tracks.filter(track => track.notes > 0);
  const namedPiano = sounding.filter(track => /piano|keyboard/i.test(`${track.name} ${track.instrument}`));
  if (namedPiano.length) return namedPiano;
  return sounding.filter(track => track.program >= 0 && track.program <= 7);
}

export function matchPianoNotes(
  scoreNotes: PianoScoreNote[],
  midiNotes: PianoMidiNote[],
  maxBeatDelta = 0.8,
) {
  const scoreByPitch = new Map<number, PianoScoreNote[]>();
  for (const note of [...scoreNotes].sort((a, b) => a.beat - b.beat || a.staff - b.staff)) {
    const samePitch = scoreByPitch.get(note.pitch) || [];
    samePitch.push(note);
    scoreByPitch.set(note.pitch, samePitch);
  }
  const used = new Set<string>();
  const matches: Array<{score: PianoScoreNote; midi: PianoMidiNote}> = [];
  let unmatched = 0;
  for (const midi of [...midiNotes].sort((a, b) => a.time - b.time || a.pitch - b.pitch)) {
    const candidates = scoreByPitch.get(midi.pitch) || [];
    let best: PianoScoreNote | undefined;
    let bestDelta = Number.POSITIVE_INFINITY;
    for (const candidate of candidates) {
      if (midi.partId && candidate.partId && midi.partId !== candidate.partId) continue;
      if (used.has(candidate.id)) continue;
      const delta = Math.abs(candidate.beat - midi.beat);
      if (delta < bestDelta) { best = candidate; bestDelta = delta; }
      if (candidate.beat > midi.beat && delta > bestDelta) break;
    }
    if (!best || bestDelta > maxBeatDelta) { unmatched++; continue; }
    used.add(best.id);
    matches.push({score: best, midi});
  }
  return {matches, unmatched};
}
