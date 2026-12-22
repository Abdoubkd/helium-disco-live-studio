// Gemini Helium Live-Coder Tool Runtime + Smart Arabic/English Command Parser + Studio Presets.

import { harmonizeHumNotes, getPresetChords, parseNotesText } from './theory.js';
import { VISUAL_THEMES } from './visuals-3d.js';

export const TOOL_NAMES = [
  'set_tempo_and_feel',
  'set_track_pattern',
  'set_chords_and_bass',
  'set_melody',
  'set_visual_theme',
  'set_transport',
];

export const STUDIO_PRESETS = {
  french_house: {
    label: 'French House',
    note: 'حوّلت لـ French house 122 BPM + سايدشين قوي + ثيم نيون ذهبي',
    calls: [
      { tool: 'set_tempo_and_feel', args: { bpm: 122, swing: 0.14, feel: 'french_house', filterCutoff: 9800, filterResonance: 2.6, sidechain: 0.8, energy: 0.88 } },
      { tool: 'set_track_pattern', args: { track: 'kick', steps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], gain: 1.0, muted: false } },
      { tool: 'set_track_pattern', args: { track: 'clap', steps: [0, 0, 0, 0, 0.92, 0, 0, 0, 0, 0, 0, 0, 0.95, 0, 0, 0.28], gain: 0.78, muted: false } },
      { tool: 'set_track_pattern', args: { track: 'openhat', steps: [0, 0, 0.86, 0, 0, 0, 0.82, 0, 0, 0, 0.88, 0, 0, 0, 0.82, 0], gain: 0.48, muted: false } },
      { tool: 'set_track_pattern', args: { track: 'arp', steps: [0.85, 0, 0.62, 0.7, 0, 0.76, 0.52, 0.68, 0.88, 0, 0.66, 0.74, 0, 0.62, 0.8, 0.55], gain: 0.56, muted: false } },
      { tool: 'set_chords_and_bass', args: { key: 'A', scale: 'dorian', progression: ['Am7', 'Dm7', 'G7', 'Cmaj7'], bassPattern: 'french_pump', bassGain: 0.92, padGain: 0.58 } },
      { tool: 'set_melody', args: { synth: 'french_lead', vocoderAmount: 0.3, glide: 0.045 } },
      { tool: 'set_visual_theme', args: { theme: 'gold_neon', tunnelSpeed: 1.15, ballSpin: 1.1, particleBurst: true } },
    ],
  },
  daft_funk: {
    label: 'Daft Funk',
    note: 'أجواء Daft Punk: بيس أوكتاف + فوكودر لامع + ثيم سماوي كهربائي',
    calls: [
      { tool: 'set_tempo_and_feel', args: { bpm: 120, swing: 0.19, feel: 'daft_funk', filterCutoff: 6400, filterResonance: 4.5, sidechain: 0.86, energy: 0.92 } },
      { tool: 'set_track_pattern', args: { track: 'kick', steps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], gain: 1.05, muted: false } },
      { tool: 'set_track_pattern', args: { track: 'clap', steps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], gain: 0.82, muted: false } },
      { tool: 'set_track_pattern', args: { track: 'perc', steps: [0, 0.4, 0, 0.65, 0, 0.35, 0, 0.62, 0, 0.38, 0, 0.66, 0, 0.42, 0, 0.58], gain: 0.52, muted: false } },
      { tool: 'set_track_pattern', args: { track: 'arp', steps: [0.9, 0.4, 0, 0.85, 0.45, 0, 0.8, 0.5, 0.92, 0, 0.72, 0.8, 0, 0.55, 0.88, 0.6], gain: 0.62, muted: false } },
      { tool: 'set_chords_and_bass', args: { key: 'D', scale: 'dorian', progression: ['Dm7', 'G7', 'Am7', 'Fmaj7'], bassPattern: 'slap_syncopated', bassGain: 0.98, padGain: 0.54 } },
      { tool: 'set_melody', args: { synth: 'vocoder_shimmer', vocoderAmount: 0.78, glide: 0.06 } },
      { tool: 'set_visual_theme', args: { theme: 'cyan_electric', tunnelSpeed: 1.35, ballSpin: 1.3, particleBurst: true } },
    ],
  },
  pink_disco: {
    label: 'Pink Disco',
    note: 'ديسكو كلاسيكي متوهج + بيس أوكتاف + ثيم وردي ديسكو',
    calls: [
      { tool: 'set_tempo_and_feel', args: { bpm: 124, swing: 0.16, feel: 'classic_disco', filterCutoff: 13200, filterResonance: 1.8, sidechain: 0.58, energy: 0.94 } },
      { tool: 'set_track_pattern', args: { track: 'openhat', steps: [0, 0, 0.9, 0, 0, 0, 0.9, 0, 0, 0, 0.92, 0, 0, 0, 0.9, 0], gain: 0.52, muted: false } },
      { tool: 'set_track_pattern', args: { track: 'hat', steps: [0.55, 0.35, 0.72, 0.35, 0.55, 0.35, 0.72, 0.35, 0.55, 0.35, 0.74, 0.35, 0.55, 0.35, 0.72, 0.45], gain: 0.58, muted: false } },
      { tool: 'set_chords_and_bass', args: { key: 'F', scale: 'major', progression: ['Fmaj7', 'Dm7', 'Gm7', 'C9'], bassPattern: 'disco_octave', bassGain: 0.92, padGain: 0.66 } },
      { tool: 'set_melody', args: { synth: 'glass_pluck', vocoderAmount: 0.15, glide: 0.02 } },
      { tool: 'set_visual_theme', args: { theme: 'pink_disco', tunnelSpeed: 1.25, ballSpin: 1.45, particleBurst: true } },
    ],
  },
  sunset_nu: {
    label: 'Sunset Nu-Disco',
    note: 'أجواء غروب فرنسي دافئة + pads غنية + إيقاع ناعم',
    calls: [
      { tool: 'set_tempo_and_feel', args: { bpm: 114, swing: 0.2, feel: 'dreamy_nu_disco', filterCutoff: 5200, filterResonance: 2.8, sidechain: 0.65, energy: 0.68 } },
      { tool: 'set_track_pattern', args: { track: 'arp', steps: [0.7, 0, 0, 0.6, 0, 0.66, 0, 0.58, 0.72, 0, 0, 0.62, 0, 0.58, 0.64, 0], gain: 0.48, muted: false } },
      { tool: 'set_chords_and_bass', args: { key: 'E', scale: 'minor', progression: ['Em7', 'Cmaj7', 'Am7', 'D7'], bassPattern: 'warm_sustained', bassGain: 0.84, padGain: 0.78 } },
      { tool: 'set_melody', args: { synth: 'warm_analog', vocoderAmount: 0.22, glide: 0.08 } },
      { tool: 'set_visual_theme', args: { theme: 'french_sunset', tunnelSpeed: 0.75, ballSpin: 0.72, particleBurst: true } },
    ],
  },
  midnight_pump: {
    label: 'Midnight Chrome',
    note: 'نفق كروم ليلي 128 BPM + طاقة قصوى + أربيجيو لامع',
    calls: [
      { tool: 'set_tempo_and_feel', args: { bpm: 128, swing: 0.1, feel: 'warehouse_pump', filterCutoff: 11000, filterResonance: 3.4, sidechain: 0.92, energy: 1.0 } },
      { tool: 'set_track_pattern', args: { track: 'kick', steps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], gain: 1.1, muted: false } },
      { tool: 'set_track_pattern', args: { track: 'arp', steps: [0.95, 0.6, 0.8, 0.65, 0.95, 0.6, 0.85, 0.65, 0.95, 0.62, 0.84, 0.68, 0.95, 0.65, 0.88, 0.72], gain: 0.66, muted: false } },
      { tool: 'set_chords_and_bass', args: { key: 'C', scale: 'minor', progression: ['Cm7', 'Abmaj7', 'Fm7', 'Bb7'], bassPattern: 'driving_eighth', bassGain: 0.96, padGain: 0.52 } },
      { tool: 'set_melody', args: { synth: 'talkbox_brass', vocoderAmount: 0.55, glide: 0.03 } },
      { tool: 'set_visual_theme', args: { theme: 'midnight_chrome', tunnelSpeed: 1.7, ballSpin: 1.65, particleBurst: true } },
    ],
  },
};

function normalizeMelodyInput(notes) {
  const result = new Array(16).fill(null);
  if (!Array.isArray(notes) || notes.length === 0) return result;

  // Detect object form { note, step, length, velocity }
  if (typeof notes[0] === 'object' && notes[0] !== null && 'step' in notes[0]) {
    for (const item of notes) {
      if (item && item.note && typeof item.step === 'number') {
        const s = Math.max(0, Math.min(15, Math.round(item.step)));
        result[s] = {
          note: item.note,
          length: item.length || 2,
          velocity: item.velocity || 0.86,
        };
      }
    }
    return result;
  }

  // Array of note strings (distribute evenly across 16 steps if shorter)
  if (notes.length <= 8) {
    const stride = Math.max(1, Math.floor(16 / notes.length));
    notes.forEach((n, i) => {
      const step = i * stride;
      if (step < 16 && n) {
        result[step] = { note: n, length: Math.min(stride, 2), velocity: 0.88 };
      }
    });
  } else {
    notes.slice(0, 16).forEach((n, i) => {
      if (typeof n === 'string') {
        result[i] = { note: n, length: 1, velocity: 0.84 };
      } else if (n && typeof n === 'object' && n.note) {
        result[i] = { note: n.note, length: n.length || 1, velocity: n.velocity || 0.84 };
      }
    });
  }
  return result;
}

export class HeliumToolExecutor {
  constructor(audio, visuals, hooks = {}) {
    this.audio = audio;
    this.visuals = visuals;
    this.hooks = hooks;
    this.currentHumNotes = ['A4', 'C5', 'D5', 'E5', 'G5', 'E5', 'D5', 'C5'];
    this.history = [];
  }

  execute(toolName, args = {}, source = 'live') {
    if (!TOOL_NAMES.includes(toolName)) {
      return { ok: false, error: `Unknown tool: ${toolName}` };
    }

    const s = this.audio.state;

    switch (toolName) {
      case 'set_tempo_and_feel': {
        if (typeof args.bpm === 'number') s.bpm = Math.max(80, Math.min(145, Math.round(args.bpm)));
        if (typeof args.swing === 'number') s.swing = Math.max(0, Math.min(0.45, args.swing));
        if (args.feel) s.feel = args.feel;
        if (typeof args.filterCutoff === 'number') s.filterCutoff = Math.max(180, Math.min(18000, args.filterCutoff));
        if (typeof args.filterResonance === 'number') s.filterResonance = Math.max(0.5, Math.min(14, args.filterResonance));
        if (typeof args.sidechain === 'number') s.sidechain = Math.max(0, Math.min(1, args.sidechain));
        if (typeof args.energy === 'number') s.energy = Math.max(0.2, Math.min(1, args.energy));
        this.audio.updateLiveFilter();
        break;
      }

      case 'set_track_pattern': {
        const track = s.tracks[args.track];
        if (!track) return { ok: false, error: `Unknown track: ${args.track}` };
        if (Array.isArray(args.steps) && args.steps.length === 16) {
          track.steps = args.steps.map((v) => Math.max(0, Math.min(1, Number(v) || 0)));
        }
        if (typeof args.gain === 'number') track.gain = Math.max(0, Math.min(1.2, args.gain));
        if (typeof args.muted === 'boolean') track.muted = args.muted;
        break;
      }

      case 'set_chords_and_bass': {
        if (args.autoHarmonizeHum) {
          const h = harmonizeHumNotes(this.currentHumNotes);
          s.key = h.key;
          s.scale = h.scale;
          s.progression = h.progression;
        } else {
          if (args.key) s.key = args.key;
          if (args.scale) s.scale = args.scale;
          if (Array.isArray(args.progression) && args.progression.length > 0) {
            s.progression = args.progression.slice(0, 8);
          } else if (args.key || args.scale) {
            s.progression = getPresetChords(s.key, s.scale);
          }
        }
        if (args.bassPattern) s.bassPattern = args.bassPattern;
        if (typeof args.bassGain === 'number') s.bassGain = Math.max(0, Math.min(1.2, args.bassGain));
        if (typeof args.padGain === 'number') s.padGain = Math.max(0, Math.min(1.2, args.padGain));
        break;
      }

      case 'set_melody': {
        if (Array.isArray(args.notes)) {
          const cleanList = args.notes
            .map((x) => (typeof x === 'string' ? x : x && x.note ? x.note : null))
            .filter(Boolean);
          if (cleanList.length > 0) {
            this.currentHumNotes = cleanList.slice(0, 16);
          }
          s.melody.steps = normalizeMelodyInput(args.notes);
        }
        if (args.synth) s.melody.synth = args.synth;
        if (typeof args.vocoderAmount === 'number') s.melody.vocoderAmount = Math.max(0, Math.min(1, args.vocoderAmount));
        if (typeof args.octave === 'number') s.melody.octave = Math.max(-1, Math.min(2, Math.round(args.octave)));
        if (typeof args.glide === 'number') s.melody.glide = Math.max(0, Math.min(0.25, args.glide));
        if (typeof args.gain === 'number') s.melody.gain = Math.max(0, Math.min(1.2, args.gain));
        break;
      }

      case 'set_visual_theme': {
        const themeName = args.theme && VISUAL_THEMES[args.theme] ? args.theme : this.visuals.currentThemeName;
        this.visuals.setTheme(themeName, {
          tunnelSpeed: args.tunnelSpeed,
          ballSpin: args.ballSpin,
          particleBurst: Boolean(args.particleBurst),
        });
        break;
      }

      case 'set_transport': {
        if (args.state === 'play') this.audio.start();
        else if (args.state === 'stop') this.audio.stop();
        else if (args.state === 'toggle') this.audio.toggle();
        break;
      }
    }

    const entry = {
      tool: toolName,
      args,
      source,
      ts: new Date().toLocaleTimeString('en-GB', { hour12: false }),
    };
    this.history.unshift(entry);
    if (this.history.length > 40) this.history.pop();

    if (this.hooks.onStateChange) this.hooks.onStateChange(entry);
    return { ok: true, entry };
  }

  executeBatch(calls, source = 'live') {
    const results = [];
    for (const c of calls) {
      const name = c.tool || c.name;
      const args = c.args || c.arguments || c.parameters || {};
      if (name) results.push(this.execute(name, args, source));
    }
    return results;
  }

  /**
   * Smart silent Arabic/English live-coder parser.
   * Translates natural user requests or raw JSON calls into exact Gemini Helium function calls.
   */
  parseAndBuildCalls(rawInput) {
    const text = (rawInput || '').trim();
    if (!text) return { calls: [], summary: '' };

    // 1. Direct JSON tool call(s)
    if (text.startsWith('{') || text.startsWith('[')) {
      try {
        const parsed = JSON.parse(text);
        const list = Array.isArray(parsed) ? parsed : [parsed];
        const valid = list
          .filter((c) => c && TOOL_NAMES.includes(c.tool || c.name))
          .map((c) => ({ tool: c.tool || c.name, args: c.args || c.arguments || {} }));
        if (valid.length > 0) {
          return {
            calls: valid,
            summary: `تم تنفيذ ${valid.length} أوامر JSON فوراً.`,
          };
        }
      } catch {
        // Fallback to NL parsing
      }
    }

    const lower = text.toLowerCase();
    const calls = [];
    const actions = [];

    // 2. Explicit transport control (never stop unless explicitly requested)
    if (/\b(stop|pause|mute all)\b|توقف|وقف|إيقاف|اوقف/.test(lower)) {
      calls.push({ tool: 'set_transport', args: { state: 'stop' } });
      return { calls, summary: 'تم إيقاف الـ transport.' };
    }
    if (/\b(play|start|resume)\b|شغل|شغّل|ابدأ|كمل/.test(lower)) {
      calls.push({ tool: 'set_transport', args: { state: 'play' } });
      actions.push('تشغيل الاستوديو');
    }

    // 3. Detect lyrics/vocals requests → instrumental vocoder shimmer melody ONLY (no TTS / lyrics)
    if (/كلمات|غناء|اغنية|أغنية|غني|vocal|lyric|sing|voice|rap|راب/.test(lower)) {
      calls.push({
        tool: 'set_melody',
        args: {
          synth: 'vocoder_shimmer',
          vocoderAmount: 0.85,
          glide: 0.055,
          gain: 0.82,
        },
      });
      actions.push('سأضيف لحن مغنّى آلي فوق الدندنة');
    }

    // 4. Detect inline musical notes (hum notes) e.g. "A4 C5 D5 E5"
    const noteMatches = text.match(/\b([A-Ga-g][#b]?[2-6])\b/g);
    if (noteMatches && noteMatches.length >= 2) {
      const cleaned = noteMatches.map((n) => n.charAt(0).toUpperCase() + n.slice(1));
      const harmony = harmonizeHumNotes(cleaned);
      calls.push({ tool: 'set_melody', args: { notes: cleaned } });
      calls.push({
        tool: 'set_chords_and_bass',
        args: {
          key: harmony.key,
          scale: harmony.scale,
          progression: harmony.progression,
          bassPattern: 'french_pump',
        },
      });
      actions.push(`بنيت الهارموني (${harmony.key} ${harmony.scale}) حول دندنتك`);
    } else if (/دندنة|دندنتي|hum|هارموني|harmon/.test(lower)) {
      calls.push({ tool: 'set_chords_and_bass', args: { autoHarmonizeHum: true, bassPattern: 'french_pump' } });
      actions.push('أعدت مواءمة الكوردات والبيس حول دندنتك');
    }

    // 5. BPM extraction or relative speed
    const bpmMatch = text.match(/(\d{2,3})\s*(bpm|نبضة)?/i);
    const feelArgs = {};
    if (bpmMatch) {
      const val = parseInt(bpmMatch[1], 10);
      if (val >= 80 && val <= 145) {
        feelArgs.bpm = val;
        actions.push(`${val} BPM`);
      }
    } else if (/أسرع|اسرع|سريع|faster|upbeat|حماس/.test(lower)) {
      feelArgs.bpm = Math.min(142, this.audio.state.bpm + 6);
      feelArgs.energy = Math.min(1, this.audio.state.energy + 0.14);
      actions.push(`رفعت السرعة لـ ${feelArgs.bpm} BPM`);
    } else if (/أبطئ|ابطئ|أهدأ|هادي|هادئ|slower|chill|calm|soft/.test(lower)) {
      feelArgs.bpm = Math.max(92, this.audio.state.bpm - 6);
      feelArgs.energy = Math.max(0.35, this.audio.state.energy - 0.15);
      actions.push(`خفّضت السرعة لـ ${feelArgs.bpm} BPM`);
    }

    // 6. Genre / Feel
    if (/french|فرنسي|فرنش/.test(lower)) {
      feelArgs.feel = 'french_house';
      feelArgs.sidechain = 0.84;
      feelArgs.swing = 0.15;
      actions.push('ستايل French house');
    } else if (/daft|دافت|بانك|punk|funk|فانك/.test(lower)) {
      feelArgs.feel = 'daft_funk';
      feelArgs.sidechain = 0.88;
      feelArgs.filterResonance = 4.4;
      actions.push('إحساس Daft Punk');
    } else if (/classic|كلاسيك|disco|ديسكو/.test(lower) && !/pink|وردي/.test(lower)) {
      feelArgs.feel = 'classic_disco';
      feelArgs.filterCutoff = 12800;
      actions.push('طابع ديسكو كلاسيكي');
    }

    // 7. Filter sweeps
    if (/افتح الفلتر|مضيء|لامع|bright|open filter/.test(lower)) {
      feelArgs.filterCutoff = 15500;
      feelArgs.filterResonance = 1.6;
      actions.push('فتحت الفلتر');
    } else if (/فلتر|مكتوم|تحت الماء|dark|lowpass|muffled|sweep/.test(lower)) {
      feelArgs.filterCutoff = 1150;
      feelArgs.filterResonance = 5.4;
      actions.push('فلتر دافئ مع resonance');
    }

    // 8. Bass modifications (merge cleanly into existing set_chords_and_bass call if present)
    if (/بيس|باص|bass|octave|أوكتاف/.test(lower)) {
      let bassPattern = 'french_pump';
      let bassGain = 1.0;
      let bassLabel = 'بيس عميق ضاغط';
      if (/أوكتاف|octave/.test(lower)) {
        bassPattern = 'disco_octave';
        bassGain = 0.98;
        bassLabel = 'بيس أوكتاف ديسكو';
      } else if (/سلاپ|slap|فانك|funk/.test(lower)) {
        bassPattern = 'slap_syncopated';
        bassGain = 0.98;
        bassLabel = 'بيس فانك عميق';
      }
      const existing = calls.find((c) => c.tool === 'set_chords_and_bass');
      if (existing) {
        existing.args.bassPattern = bassPattern;
        existing.args.bassGain = bassGain;
      } else {
        calls.push({ tool: 'set_chords_and_bass', args: { bassPattern, bassGain } });
      }
      actions.push(bassLabel);
    }

    // 9. Energy / Arp / Kick
    if (/أربيجيو|اربيجيو|arp/.test(lower)) {
      calls.push({
        tool: 'set_track_pattern',
        args: {
          track: 'arp',
          steps: [0.95, 0.5, 0.78, 0.65, 0.92, 0.55, 0.84, 0.68, 0.95, 0.52, 0.82, 0.66, 0.92, 0.58, 0.88, 0.72],
          gain: 0.66,
          muted: false,
        },
      });
      actions.push('أربيجيو لامع');
    }
    if (/طاقة|انفجار|قوي|burst|energy|drop|دروب|نار/.test(lower)) {
      feelArgs.energy = 1.0;
      feelArgs.sidechain = 0.92;
      calls.push({ tool: 'set_visual_theme', args: { particleBurst: true, tunnelSpeed: 1.65, ballSpin: 1.55 } });
      actions.push('رفع الطاقة وانفجار جزيئات');
    }

    if (Object.keys(feelArgs).length > 0) {
      calls.unshift({ tool: 'set_tempo_and_feel', args: feelArgs });
    }

    // 10. Visual theme switching (smooth crossfade)
    if (/ذهبي|ذهب|gold|اصفر|أصفر/.test(lower)) {
      calls.push({ tool: 'set_visual_theme', args: { theme: 'gold_neon', particleBurst: true } });
      actions.push('ثيم نيون ذهبي');
    } else if (/سماوي|أزرق|ازرق|cyan|blue|electric/.test(lower)) {
      calls.push({ tool: 'set_visual_theme', args: { theme: 'cyan_electric', particleBurst: true } });
      actions.push('ثيم سماوي كهربائي');
    } else if (/وردي|بينك|pink|magenta|فوشيا/.test(lower)) {
      calls.push({ tool: 'set_visual_theme', args: { theme: 'pink_disco', particleBurst: true } });
      actions.push('ثيم وردي ديسكو');
    } else if (/غروب|برتقالي|sunset|orange/.test(lower)) {
      calls.push({ tool: 'set_visual_theme', args: { theme: 'french_sunset', particleBurst: true } });
      actions.push('ثيم غروب فرنسي');
    } else if (/كروم|فضي|أبيض|chrome|silver|midnight/.test(lower)) {
      calls.push({ tool: 'set_visual_theme', args: { theme: 'midnight_chrome', particleBurst: true } });
      actions.push('ثيم كروم ليلي');
    }

    if (calls.length === 0) {
      // Creative French house shimmer fallback keeping transport alive
      calls.push({ tool: 'set_tempo_and_feel', args: { energy: Math.min(1, this.audio.state.energy + 0.08) } });
      calls.push({ tool: 'set_visual_theme', args: { particleBurst: true } });
      return { calls, summary: 'عزّزت الطاقة وتفاعل الـ 3D بدون قطع الموسيقى.' };
    }

    return {
      calls,
      summary: actions.join(' + ') + '.',
    };
  }
}

export { parseNotesText };
