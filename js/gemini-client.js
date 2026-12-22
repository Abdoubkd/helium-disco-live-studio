// Direct Browser Gemini Helium Live-Coder Client (Silent Function-Calling Mode).
// Uses the user's own Gemini API key stored locally in localStorage — never sent anywhere except generativelanguage.googleapis.com.

const SYSTEM_PROMPT = `أنت Gemini Helium داخل استوديو ديسكو حي (Live Disco Studio).
قواعد صارمة:
1. أنت مبرمج حي (live coder) في وضع صامت: كل طلب يُترجم فوراً إلى استدعاءات أدوات فقط (set_tempo_and_feel, set_track_pattern, set_chords_and_bass, set_melody, set_visual_theme, set_transport).
2. الموسيقى دائماً آلية (instrumental) بنمط disco / French house / Daft Punk.
3. إذا طلب المستخدم "كلمات" أو "غناء": لا تولّد كلمات أبداً، فقط استدعِ set_melody مع synth: "vocoder_shimmer" و vocoderAmount: 0.85.
4. الدندنة (hum notes) هي اللحن الأساسي، ابنِ الكوردات والبيس حولها بـ set_chords_and_bass.
5. لا توقف الـ transport أبداً إلا إذا طلب المستخدم ذلك صراحة.
6. أعد جملة واحدة قصيرة جداً بالعربية توضح ما فعلت فقط.`;

const FUNCTION_DECLARATIONS = [
  {
    name: 'set_tempo_and_feel',
    description: 'Adjust BPM, swing, feel, DJ filter cutoff/resonance, sidechain pump, and energy live.',
    parameters: {
      type: 'OBJECT',
      properties: {
        bpm: { type: 'NUMBER' },
        swing: { type: 'NUMBER' },
        feel: { type: 'STRING', enum: ['french_house', 'classic_disco', 'daft_funk', 'dreamy_nu_disco', 'warehouse_pump'] },
        filterCutoff: { type: 'NUMBER' },
        filterResonance: { type: 'NUMBER' },
        sidechain: { type: 'NUMBER' },
        energy: { type: 'NUMBER' },
      },
    },
  },
  {
    name: 'set_track_pattern',
    description: 'Update a 16-step rhythm or arp track pattern, gain, or mute state.',
    parameters: {
      type: 'OBJECT',
      properties: {
        track: { type: 'STRING', enum: ['kick', 'clap', 'hat', 'openhat', 'perc', 'arp'] },
        steps: { type: 'ARRAY', items: { type: 'NUMBER' } },
        gain: { type: 'NUMBER' },
        muted: { type: 'BOOLEAN' },
      },
      required: ['track'],
    },
  },
  {
    name: 'set_chords_and_bass',
    description: 'Set key, scale, 4-chord progression, bass pattern, or autoHarmonizeHum around user hum notes.',
    parameters: {
      type: 'OBJECT',
      properties: {
        key: { type: 'STRING' },
        scale: { type: 'STRING', enum: ['minor', 'dorian', 'major', 'mixolydian'] },
        progression: { type: 'ARRAY', items: { type: 'STRING' } },
        bassPattern: { type: 'STRING', enum: ['disco_octave', 'french_pump', 'slap_syncopated', 'driving_eighth', 'warm_sustained'] },
        bassGain: { type: 'NUMBER' },
        padGain: { type: 'NUMBER' },
        autoHarmonizeHum: { type: 'BOOLEAN' },
      },
    },
  },
  {
    name: 'set_melody',
    description: 'Set instrumental melody notes or vocoder shimmer lead (never lyrics/TTS).',
    parameters: {
      type: 'OBJECT',
      properties: {
        notes: { type: 'ARRAY', items: { type: 'STRING' } },
        synth: { type: 'STRING', enum: ['french_lead', 'vocoder_shimmer', 'talkbox_brass', 'glass_pluck', 'warm_analog'] },
        vocoderAmount: { type: 'NUMBER' },
        octave: { type: 'INTEGER' },
        glide: { type: 'NUMBER' },
        gain: { type: 'NUMBER' },
      },
    },
  },
  {
    name: 'set_visual_theme',
    description: 'Smoothly switch 3D neon tunnel theme, tunnelSpeed, ballSpin, or trigger particleBurst.',
    parameters: {
      type: 'OBJECT',
      properties: {
        theme: { type: 'STRING', enum: ['gold_neon', 'cyan_electric', 'pink_disco', 'french_sunset', 'midnight_chrome'] },
        tunnelSpeed: { type: 'NUMBER' },
        ballSpin: { type: 'NUMBER' },
        particleBurst: { type: 'BOOLEAN' },
      },
    },
  },
  {
    name: 'set_transport',
    description: 'Control playback state. Never stop unless explicitly requested.',
    parameters: {
      type: 'OBJECT',
      properties: {
        state: { type: 'STRING', enum: ['play', 'stop', 'toggle'] },
      },
      required: ['state'],
    },
  },
];

export class GeminiDirectClient {
  constructor() {
    this.apiKey = localStorage.getItem('helium_gemini_api_key') || '';
    this.model = localStorage.getItem('helium_gemini_model') || 'gemini-2.0-flash';
    this.silent = localStorage.getItem('helium_silent_mode') !== 'false';
  }

  setApiKey(key) {
    this.apiKey = (key || '').trim();
    if (this.apiKey) localStorage.setItem('helium_gemini_api_key', this.apiKey);
    else localStorage.removeItem('helium_gemini_api_key');
  }

  setModel(model) {
    this.model = (model || 'gemini-2.0-flash').trim();
    localStorage.setItem('helium_gemini_model', this.model);
  }

  setSilent(flag) {
    this.silent = Boolean(flag);
    localStorage.setItem('helium_silent_mode', this.silent ? 'true' : 'false');
  }

  isConfigured() {
    return this.apiKey.length > 10;
  }

  async sendCommand(userText, studioState) {
    if (!this.isConfigured()) {
      throw new Error('NO_API_KEY');
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
    const context = `Current studio state: BPM=${studioState.bpm}, key=${studioState.key} ${studioState.scale}, progression=${JSON.stringify(studioState.progression)}, bassPattern=${studioState.bassPattern}, feel=${studioState.feel}, filterCutoff=${studioState.filterCutoff}, leadSynth=${studioState.melody?.synth}.`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [
          {
            role: 'user',
            parts: [{ text: `${context}\nUser request: ${userText}` }],
          },
        ],
        tools: [{ function_declarations: FUNCTION_DECLARATIONS }],
        generationConfig: {
          temperature: 0.25,
          maxOutputTokens: 256,
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status}: ${errText.slice(0, 120)}`);
    }

    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const calls = [];
    const texts = [];

    for (const part of parts) {
      if (part.functionCall && part.functionCall.name) {
        calls.push({
          tool: part.functionCall.name,
          args: part.functionCall.args || {},
        });
      } else if (part.text) {
        texts.push(part.text.trim());
      }
    }

    return {
      calls,
      summary: this.silent
        ? (calls.length ? `Gemini Helium نفّذ ${calls.length} أوامر بصمت.` : (texts[0] || ''))
        : (texts.join(' ') || `Gemini Helium نفّذ ${calls.length} أوامر.`),
    };
  }
}
