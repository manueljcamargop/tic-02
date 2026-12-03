// Musical theory constants tailored for children 8-11 years old (Spanish solfège + Boomwhacker colors)

export const NOTES = [
  { id: 'C4',  solfege: 'Do',  short: 'Do',  midi: 60, freq: 261.63, color: '#ef4444', staffPos: 0,  isSharp: false, keyHint: 'A' },
  { id: 'C#4', solfege: 'Do#', short: 'Do#', midi: 61, freq: 277.18, color: '#dc2626', staffPos: 0,  isSharp: true,  keyHint: 'W' },
  { id: 'D4',  solfege: 'Re',  short: 'Re',  midi: 62, freq: 293.66, color: '#f97316', staffPos: 1,  isSharp: false, keyHint: 'S' },
  { id: 'D#4', solfege: 'Re#', short: 'Re#', midi: 63, freq: 311.13, color: '#ea580c', staffPos: 1,  isSharp: true,  keyHint: 'E' },
  { id: 'E4',  solfege: 'Mi',  short: 'Mi',  midi: 64, freq: 329.63, color: '#eab308', staffPos: 2,  isSharp: false, keyHint: 'D' },
  { id: 'F4',  solfege: 'Fa',  short: 'Fa',  midi: 65, freq: 349.23, color: '#22c55e', staffPos: 3,  isSharp: false, keyHint: 'F' },
  { id: 'F#4', solfege: 'Fa#', short: 'Fa#', midi: 66, freq: 369.99, color: '#16a34a', staffPos: 3,  isSharp: true,  keyHint: 'T' },
  { id: 'G4',  solfege: 'Sol', short: 'Sol', midi: 67, freq: 392.00, color: '#06b6d4', staffPos: 4,  isSharp: false, keyHint: 'G' },
  { id: 'G#4', solfege: 'Sol#',short: 'Sol#',midi: 68, freq: 415.30, color: '#0891b2', staffPos: 4,  isSharp: true,  keyHint: 'Y' },
  { id: 'A4',  solfege: 'La',  short: 'La',  midi: 69, freq: 440.00, color: '#6366f1', staffPos: 5,  isSharp: false, keyHint: 'H' },
  { id: 'A#4', solfege: 'La#', short: 'La#', midi: 70, freq: 466.16, color: '#4f46e5', staffPos: 5,  isSharp: true,  keyHint: 'U' },
  { id: 'B4',  solfege: 'Si',  short: 'Si',  midi: 71, freq: 493.88, color: '#d946ef', staffPos: 6,  isSharp: false, keyHint: 'J' },
  { id: 'C5',  solfege: "Do'", short: "Do'", midi: 72, freq: 523.25, color: '#ef4444', staffPos: 7,  isSharp: false, keyHint: 'K' },
];

export const WHITE_NOTES = NOTES.filter(n => !n.isSharp);
export const NOTE_MAP = Object.fromEntries(NOTES.map(n => [n.id, n]));

export const RHYTHM_FIGURES = {
  quarter: {
    id: 'quarter',
    name: 'Negra',
    syllable: 'TA',
    beats: 1,
    description: '1 pulso',
    hits: [1], // within a 2-subdivision beat
  },
  eighth_pair: {
    id: 'eighth_pair',
    name: 'Corcheas',
    syllable: 'TI-TI',
    beats: 1,
    description: '2 sonidos rápidos en 1 pulso',
    hits: [1, 1],
  },
  rest: {
    id: 'rest',
    name: 'Silencio',
    syllable: 'SHH',
    beats: 1,
    description: '1 pulso en silencio',
    hits: [0],
  },
  half: {
    id: 'half',
    name: 'Blanca',
    syllable: 'TAAA',
    beats: 2,
    description: '1 sonido largo (2 pulsos)',
    hits: [1, 0],
  },
};

export const CHORD_QUALITIES = {
  major: {
    id: 'major',
    name: 'Mayor',
    mood: 'Alegre y brillante ☀️',
    intervals: [0, 4, 7],
    color: '#f59e0b',
  },
  minor: {
    id: 'minor',
    name: 'Menor',
    mood: 'Misterioso o nostálgico 🌙',
    intervals: [0, 3, 7],
    color: '#635bff',
  },
  diminished: {
    id: 'diminished',
    name: 'Disminuido',
    mood: 'Suspenso o tensión ⚡',
    intervals: [0, 3, 6],
    color: '#ef4444',
  },
};

export const DIATONIC_CHORDS_C = [
  { id: 'C_major', label: 'Do Mayor (I)', root: 'C4', quality: 'major', notes: ['C4', 'E4', 'G4'] },
  { id: 'D_minor', label: 'Re Menor (ii)', root: 'D4', quality: 'minor', notes: ['D4', 'F4', 'A4'] },
  { id: 'E_minor', label: 'Mi Menor (iii)', root: 'E4', quality: 'minor', notes: ['E4', 'G4', 'B4'] },
  { id: 'F_major', label: 'Fa Mayor (IV)', root: 'F4', quality: 'major', notes: ['F4', 'A4', 'C5'] },
  { id: 'G_major', label: 'Sol Mayor (V)', root: 'G4', quality: 'major', notes: ['G4', 'B4', 'D4'] },
  { id: 'A_minor', label: 'La Menor (vi)', root: 'A4', quality: 'minor', notes: ['A4', 'C5', 'E4'] },
];

export function buildTriadNotes(rootId, qualityId) {
  const root = NOTE_MAP[rootId];
  const quality = CHORD_QUALITIES[qualityId] || CHORD_QUALITIES.major;
  if (!root) return ['C4', 'E4', 'G4'];

  return quality.intervals.map((semitones) => {
    const targetMidi = root.midi + semitones;
    // Wrap inside C4..C5 if above 72 so it fits cleanly on the 1-octave kid piano
    const normalizedMidi = targetMidi > 72 ? targetMidi - 12 : targetMidi;
    const found = NOTES.find(n => n.midi === normalizedMidi);
    return found ? found.id : rootId;
  });
}

export function getChordFrequencies(noteIds, rootId = null) {
  // Ensure ascending pitch order when playing a chord so voicings sound musical
  const freqs = [];
  let lastFreq = 0;
  const ordered = rootId
    ? [rootId, ...noteIds.filter(n => n !== rootId)]
    : [...noteIds];

  for (const id of ordered) {
    const note = NOTE_MAP[id];
    if (!note) continue;
    let f = note.freq;
    while (f <= lastFreq) {
      f *= 2;
    }
    freqs.push(f);
    lastFreq = f;
  }
  return freqs;
}

export function describeContour(noteIds) {
  if (!noteIds || noteIds.length < 2) return 'equal';
  const first = NOTE_MAP[noteIds[0]]?.midi ?? 60;
  const last = NOTE_MAP[noteIds[noteIds.length - 1]]?.midi ?? 60;
  let ups = 0;
  let downs = 0;
  for (let i = 1; i < noteIds.length; i++) {
    const prev = NOTE_MAP[noteIds[i - 1]]?.midi ?? 60;
    const curr = NOTE_MAP[noteIds[i]]?.midi ?? 60;
    if (curr > prev) ups++;
    else if (curr < prev) downs++;
  }
  if (ups > 0 && downs === 0) return 'up';
  if (downs > 0 && ups === 0) return 'down';
  if (ups > 0 && downs > 0) return 'wave';
  if (last > first) return 'up';
  if (last < first) return 'down';
  return 'equal';
}

export function formatNotesList(noteIds) {
  return (noteIds || []).map(id => NOTE_MAP[id]?.solfege || id).join(' - ');
}
