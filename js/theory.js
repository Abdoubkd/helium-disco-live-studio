// Musical theory engine: note conversions, scales, chord voicing & auto-harmonizer around user hum notes.

export const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

const NOTE_TO_SEMITONE = {
  C: 0, 'B#': 0,
  'C#': 1, Db: 1,
  D: 2,
  'D#': 3, Eb: 3,
  E: 4, Fb: 4,
  F: 5, 'E#': 5,
  'F#': 6, Gb: 6,
  G: 7,
  'G#': 8, Ab: 8,
  A: 9,
  'A#': 10, Bb: 10,
  B: 11, Cb: 11,
};

export const SCALES = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
};

const CHORD_INTERVALS = {
  maj: [0, 4, 7],
  maj7: [0, 4, 7, 11],
  maj9: [0, 4, 7, 11, 14],
  min: [0, 3, 7],
  m: [0, 3, 7],
  m7: [0, 3, 7, 10],
  m9: [0, 3, 7, 10, 14],
  '7': [0, 4, 7, 10],
  '9': [0, 4, 7, 10, 14],
  m7b5: [0, 3, 6, 10],
  sus4: [0, 5, 7, 10],
  add9: [0, 4, 7, 14],
};

export function noteToMidi(noteStr) {
  if (typeof noteStr === 'number') return noteStr;
  if (!noteStr || typeof noteStr !== 'string') return null;
  const match = noteStr.trim().match(/^([A-Ga-g][#b]?)(-?\d)?$/);
  if (!match) return null;
  const pitch = match[1].charAt(0).toUpperCase() + (match[1].slice(1) || '');
  const semi = NOTE_TO_SEMITONE[pitch];
  if (semi === undefined) return null;
  const octave = match[2] !== undefined ? parseInt(match[2], 10) : 4;
  return (octave + 1) * 12 + semi;
}

export function midiToNote(midi) {
  const clamped = Math.max(0, Math.min(127, Math.round(midi)));
  const name = NOTE_NAMES[clamped % 12];
  const octave = Math.floor(clamped / 12) - 1;
  return `${name}${octave}`;
}

export function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function parseChord(symbol, baseOctave = 3) {
  if (!symbol || typeof symbol !== 'string') {
    return { rootMidi: 57, intervals: CHORD_INTERVALS.m7, midis: [57, 60, 64, 67], name: 'Am7' };
  }
  const match = symbol.trim().match(/^([A-G][#b]?)(.*)$/);
  if (!match) {
    return { rootMidi: 57, intervals: CHORD_INTERVALS.m7, midis: [57, 60, 64, 67], name: symbol };
  }
  const rootName = match[1];
  const qualityRaw = match[2].trim();
  const rootSemi = NOTE_TO_SEMITONE[rootName] ?? 9;
  let intervals = CHORD_INTERVALS[qualityRaw];
  if (!intervals) {
    if (qualityRaw.startsWith('maj9')) intervals = CHORD_INTERVALS.maj9;
    else if (qualityRaw.startsWith('maj7')) intervals = CHORD_INTERVALS.maj7;
    else if (qualityRaw.startsWith('m9')) intervals = CHORD_INTERVALS.m9;
    else if (qualityRaw.startsWith('m7b5')) intervals = CHORD_INTERVALS.m7b5;
    else if (qualityRaw.startsWith('m7') || qualityRaw.startsWith('min7')) intervals = CHORD_INTERVALS.m7;
    else if (qualityRaw.startsWith('m') || qualityRaw.startsWith('min')) intervals = CHORD_INTERVALS.m;
    else if (qualityRaw.startsWith('9')) intervals = CHORD_INTERVALS['9'];
    else if (qualityRaw.startsWith('7')) intervals = CHORD_INTERVALS['7'];
    else intervals = CHORD_INTERVALS.maj7;
  }
  const rootMidi = (baseOctave + 1) * 12 + rootSemi;
  const midis = intervals.map((i) => rootMidi + i);
  return { rootMidi, rootName, intervals, midis, name: symbol };
}

export function buildScaleMidis(key = 'A', scale = 'dorian', octave = 4, count = 14) {
  const rootSemi = NOTE_TO_SEMITONE[key] ?? 9;
  const intervals = SCALES[scale] || SCALES.dorian;
  const base = (octave + 1) * 12 + rootSemi;
  const notes = [];
  for (let i = 0; i < count; i++) {
    const oct = Math.floor(i / intervals.length);
    const deg = intervals[i % intervals.length];
    notes.push(base + oct * 12 + deg);
  }
  return notes;
}

export function quantizeMidiToScale(midi, key = 'A', scale = 'dorian') {
  const rootSemi = NOTE_TO_SEMITONE[key] ?? 9;
  const intervals = SCALES[scale] || SCALES.dorian;
  const pc = ((Math.round(midi) - rootSemi) % 12 + 12) % 12;
  let best = intervals[0];
  let bestDist = 99;
  for (const iv of intervals) {
    const d = Math.min(Math.abs(iv - pc), 12 - Math.abs(iv - pc));
    if (d < bestDist) {
      bestDist = d;
      best = iv;
    }
  }
  const oct = Math.floor((Math.round(midi) - rootSemi) / 12);
  let quantized = oct * 12 + rootSemi + best;
  if (Math.abs(quantized - midi) > 6) {
    quantized += quantized > midi ? -12 : 12;
  }
  return quantized;
}

/**
 * Analyze user hum notes and build a lush French House / Disco key, scale, and 4-chord progression around them.
 */
export function harmonizeHumNotes(noteList) {
  const midis = (noteList || [])
    .map((item) => {
      if (!item) return null;
      if (typeof item === 'string') return noteToMidi(item);
      if (typeof item === 'object' && item.note) return noteToMidi(item.note);
      return null;
    })
    .filter((m) => m !== null);

  if (midis.length === 0) {
    return {
      key: 'A',
      scale: 'dorian',
      progression: ['Am7', 'Dm7', 'G7', 'Cmaj7'],
    };
  }

  const pitchClasses = midis.map((m) => ((m % 12) + 12) % 12);
  const firstPc = pitchClasses[0];

  // Score candidate key + scale pairs prioritizing strong disco modes (dorian, minor, major)
  let bestScore = -1;
  let bestKeyIdx = firstPc;
  let bestScale = 'dorian';

  const preferredScales = ['dorian', 'minor', 'major', 'mixolydian'];
  for (let root = 0; root < 12; root++) {
    for (const scaleName of preferredScales) {
      const ivs = SCALES[scaleName];
      let score = 0;
      for (let i = 0; i < pitchClasses.length; i++) {
        const rel = (pitchClasses[i] - root + 12) % 12;
        if (ivs.includes(rel)) score += 3;
        if (rel === 0) score += 1.2;
        if (rel === 7) score += 0.6;
      }
      if (root === firstPc) score += 1.4;
      if (scaleName === 'dorian') score += 0.8;
      if (scaleName === 'minor') score += 0.5;
      if (score > bestScore) {
        bestScore = score;
        bestKeyIdx = root;
        bestScale = scaleName;
      }
    }
  }

  const n = (semiOffset) => NOTE_NAMES[(bestKeyIdx + semiOffset) % 12];
  let progression;
  if (bestScale === 'dorian') {
    // Classic French house Dorian disco groove: i7 - IV7 - v7 - III7/IIImaj7
    progression = [`${n(0)}m7`, `${n(5)}7`, `${n(7)}m7`, `${n(3)}maj7`];
  } else if (bestScale === 'minor') {
    // Daft Punk / Stardust style minor disco loop: i7 - bVIImaj7 - bVImaj7 - V7 (or iv7)
    progression = [`${n(0)}m7`, `${n(8)}maj7`, `${n(5)}m7`, `${n(10)}7`];
  } else if (bestScale === 'mixolydian') {
    progression = [`${n(0)}7`, `${n(10)}maj7`, `${n(5)}7`, `${n(0)}9`];
  } else {
    // Uplifting Nu-Disco major: Imaj7 - vi7 - ii7 - V9
    progression = [`${n(0)}maj7`, `${n(9)}m7`, `${n(2)}m7`, `${n(7)}9`];
  }

  return {
    key: NOTE_NAMES[bestKeyIdx],
    scale: bestScale,
    progression,
  };
}

export function getPresetChords(key, scale) {
  const rootSemi = NOTE_TO_SEMITONE[key] ?? 9;
  const n = (off) => NOTE_NAMES[(rootSemi + off) % 12];
  if (scale === 'minor') return [`${n(0)}m7`, `${n(8)}maj7`, `${n(5)}m7`, `${n(10)}7`];
  if (scale === 'major') return [`${n(0)}maj7`, `${n(9)}m7`, `${n(2)}m7`, `${n(7)}9`];
  if (scale === 'mixolydian') return [`${n(0)}7`, `${n(10)}maj7`, `${n(5)}7`, `${n(0)}9`];
  return [`${n(0)}m7`, `${n(5)}7`, `${n(7)}m7`, `${n(3)}maj7`];
}

export function parseNotesText(raw) {
  if (!raw || typeof raw !== 'string') return [];
  return raw
    .split(/[\s,;]+/)
    .map((tok) => tok.trim())
    .filter(Boolean)
    .map((tok) => {
      if (tok === '-' || tok === '.' || tok.toLowerCase() === 'rest') return null;
      const m = tok.match(/^([A-Ga-g][#b]?)(-?\d)?$/);
      if (!m) return null;
      const noteName = m[1].charAt(0).toUpperCase() + (m[1].slice(1) || '');
      const oct = m[2] !== undefined ? m[2] : '4';
      return `${noteName}${oct}`;
    })
    .filter((v, idx, arr) => v !== null || (idx > 0 && idx < arr.length));
}
