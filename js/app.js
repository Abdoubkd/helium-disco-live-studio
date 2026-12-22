// Gemini Helium — Live Disco Studio main orchestrator.
// Connects Web Audio engine, 3D visuals, 6-tool API, hum detector, UI, and WebSocket bridge.

import { DiscoAudioEngine } from './audio-engine.js';
import { DiscoVisuals3D, VISUAL_THEMES } from './visuals-3d.js';
import { HeliumToolExecutor, STUDIO_PRESETS, parseNotesText } from './tools-api.js';
import { HumDetector } from './hum-detector.js';
import { VoiceMicController } from './voice-mic.js';
import { GeminiDirectClient } from './gemini-client.js';

const TRACK_ORDER = ['kick', 'clap', 'hat', 'openhat', 'perc', 'arp'];
const KEYBOARD_NOTES = ['A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'C4', 'D4', 'E4', 'G4'];

const els = {
  canvas: document.getElementById('disco-canvas'),
  btnTransport: document.getElementById('btn-transport'),
  transportIcon: document.getElementById('transport-icon'),
  transportLabel: document.getElementById('transport-label'),
  btnVoiceMic: document.getElementById('btn-voice-mic'),
  voiceMicLabel: document.getElementById('voice-mic-label'),
  micMeterFill: document.getElementById('mic-meter-fill'),
  btnVoiceLang: document.getElementById('btn-voice-lang'),
  btnDockMic: document.getElementById('btn-dock-mic'),
  geminiApiKey: document.getElementById('gemini-api-key'),
  btnSaveKey: document.getElementById('btn-save-key'),
  geminiStatus: document.getElementById('gemini-status'),
  geminiSilentToggle: document.getElementById('gemini-silent-toggle'),
  readoutBpm: document.getElementById('readout-bpm'),
  readoutKey: document.getElementById('readout-key'),
  readoutChord: document.getElementById('readout-chord'),
  themeDots: Array.from(document.querySelectorAll('.theme-dot')),
  btnToggleDrawer: document.getElementById('btn-toggle-drawer'),
  drawer: document.getElementById('studio-drawer'),
  feedback: document.getElementById('helium-feedback'),
  feedbackText: document.getElementById('feedback-text'),
  tabBtns: Array.from(document.querySelectorAll('.tab-btn')),
  tabPanels: Array.from(document.querySelectorAll('.tab-panel')),
  presetGrid: document.getElementById('preset-grid'),
  toolLog: document.getElementById('tool-log'),
  btnCopyLog: document.getElementById('btn-copy-log'),
  wsUrl: document.getElementById('ws-url'),
  btnWsConnect: document.getElementById('btn-ws-connect'),
  bridgeStatus: document.getElementById('bridge-status'),
  sequencerGrid: document.getElementById('sequencer-grid'),
  ctrlBpm: document.getElementById('ctrl-bpm'),
  outBpm: document.getElementById('out-bpm'),
  ctrlFilter: document.getElementById('ctrl-filter'),
  outFilter: document.getElementById('out-filter'),
  ctrlRes: document.getElementById('ctrl-res'),
  outRes: document.getElementById('out-res'),
  ctrlSidechain: document.getElementById('ctrl-sidechain'),
  outSidechain: document.getElementById('out-sidechain'),
  ctrlEnergy: document.getElementById('ctrl-energy'),
  outEnergy: document.getElementById('out-energy'),
  ctrlMaster: document.getElementById('ctrl-master'),
  outMaster: document.getElementById('out-master'),
  ctrlBassPattern: document.getElementById('ctrl-bass-pattern'),
  btnMicHum: document.getElementById('btn-mic-hum'),
  humNotesInput: document.getElementById('hum-notes-input'),
  btnHarmonize: document.getElementById('btn-harmonize'),
  btnClearHum: document.getElementById('btn-clear-hum'),
  chordsStrip: document.getElementById('chords-strip'),
  miniKeys: document.getElementById('mini-keys'),
  ctrlLeadSynth: document.getElementById('ctrl-lead-synth'),
  ctrlVocoder: document.getElementById('ctrl-vocoder'),
  outVocoder: document.getElementById('out-vocoder'),
  ctrlGlide: document.getElementById('ctrl-glide'),
  outGlide: document.getElementById('out-glide'),
  commandForm: document.getElementById('command-form'),
  commandInput: document.getElementById('command-input'),
};

let activeStep = -1;
let activeBar = 0;
let ws = null;
let feedbackTimer = null;

// Core engines
const visuals = new DiscoVisuals3D(els.canvas);

const audio = new DiscoAudioEngine((step, bar, chordSymbol) => {
  activeStep = step;
  activeBar = bar;
  els.readoutChord.textContent = chordSymbol;
  highlightPlayhead(step, bar);
});

const tools = new HeliumToolExecutor(audio, visuals, {
  onStateChange: () => {
    syncUI();
    renderToolLog();
  },
});

const humDetector = new HumDetector((note, _freq, allNotes) => {
  els.humNotesInput.value = allNotes.join(' ');
  showFeedback(`تم التقاط النغمة: ${note} (${allNotes.length} نغمات)`);
});

let liveVoiceLevel = 0;

const geminiClient = new GeminiDirectClient();

function syncGeminiStatus() {
  if (!els.geminiStatus) return;
  if (geminiClient.isConfigured()) {
    els.geminiStatus.textContent = geminiClient.silent ? 'GEMINI · SILENT' : 'GEMINI · LIVE';
    els.geminiStatus.classList.add('connected');
  } else {
    els.geminiStatus.textContent = 'LOCAL';
    els.geminiStatus.classList.remove('connected');
  }
}

async function dispatchLiveCommand(raw, source = 'command') {
  const text = (raw || '').trim();
  if (!text) return;
  if (geminiClient.isConfigured() && !text.startsWith('{') && !text.startsWith('[')) {
    try {
      showFeedback('⏳ Gemini Helium يعالج الأمر بصمت…');
      const res = await geminiClient.sendCommand(text, audio.state);
      if (res.calls.length > 0) {
        const wantsStop = res.calls.some((c) => c.tool === 'set_transport' && c.args.state === 'stop');
        if (!wantsStop) await audio.ensureRunning();
        tools.executeBatch(res.calls, `gemini_${source}`);
        if (!wantsStop && !audio.isPlaying) {
          tools.execute('set_transport', { state: 'play' }, 'gemini_auto');
        }
      }
      if (res.summary) showFeedback(res.summary);
      return;
    } catch {
      // Fall back seamlessly to local live-coder parser without interrupting playback
    }
  }
  const { calls, summary } = tools.parseAndBuildCalls(text);
  if (calls.length > 0) {
    const wantsStop = calls.some((c) => c.tool === 'set_transport' && c.args.state === 'stop');
    if (!wantsStop) await audio.ensureRunning();
    tools.executeBatch(calls, source);
    if (!wantsStop && !audio.isPlaying) {
      tools.execute('set_transport', { state: 'play' }, 'auto');
    }
  }
  if (summary) showFeedback(source === 'voice_mic' ? `🎙 ${summary}` : summary);
}

if (els.geminiApiKey) els.geminiApiKey.value = geminiClient.apiKey;
if (els.geminiSilentToggle) els.geminiSilentToggle.checked = geminiClient.silent;
syncGeminiStatus();

els.btnSaveKey?.addEventListener('click', () => {
  geminiClient.setApiKey(els.geminiApiKey?.value || '');
  syncGeminiStatus();
  showFeedback(
    geminiClient.isConfigured()
      ? 'تم حفظ مفتاح Gemini — الوضع الصامت مفعّل الآن.'
      : 'تم مسح المفتاح — يعمل الاستوديو بالوضع المحلي.'
  );
});

els.geminiSilentToggle?.addEventListener('change', (e) => {
  geminiClient.setSilent(e.target.checked);
  syncGeminiStatus();
  showFeedback(e.target.checked ? 'تم تفعيل الوضع الصامت.' : 'تم إلغاء الوضع الصامت.');
});

const voiceMic = new VoiceMicController({
  onLevel: (level) => {
    liveVoiceLevel = level;
    if (els.micMeterFill) {
      els.micMeterFill.style.width = `${Math.round(level * 100)}%`;
    }
  },
  onTranscript: (text, isFinal) => {
    showFeedback(isFinal ? `🎙 «${text}»` : `🎙 ${text}…`);
  },
  onCommand: (text) => dispatchLiveCommand(text, 'voice_mic'),
  onStatus: (msg) => showFeedback(msg),
  onStateChange: (active) => {
    els.btnVoiceMic?.classList.toggle('active', active);
    els.btnDockMic?.classList.toggle('active', active);
    if (els.voiceMicLabel) {
      els.voiceMicLabel.textContent = active ? 'يستمع…' : 'المايك';
    }
  },
});

function showFeedback(text) {
  els.feedbackText.textContent = text;
  els.feedback.classList.add('pulse');
  if (feedbackTimer) clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => els.feedback.classList.remove('pulse'), 1400);
}

function fmtHz(hz) {
  return hz >= 1000 ? `${(hz / 1000).toFixed(1)}k` : `${Math.round(hz)}`;
}

// Build Presets
Object.entries(STUDIO_PRESETS).forEach(([id, preset]) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'preset-btn';
  btn.textContent = preset.label;
  btn.addEventListener('click', () => {
    audio.ensureRunning();
    tools.executeBatch(preset.calls, 'preset');
    if (!audio.isPlaying) {
      tools.execute('set_transport', { state: 'play' }, 'preset');
    }
    showFeedback(preset.note);
  });
  els.presetGrid.appendChild(btn);
});

// Build Sequencer Grid
const seqCellMap = new Map();
function buildSequencerGrid() {
  els.sequencerGrid.innerHTML = '';
  seqCellMap.clear();
  for (const trackName of TRACK_ORDER) {
    const row = document.createElement('div');
    row.className = 'seq-row';

    const labelBtn = document.createElement('button');
    labelBtn.type = 'button';
    labelBtn.className = 'seq-track-btn';
    labelBtn.textContent = trackName === 'openhat' ? 'ohat' : trackName;
    labelBtn.dataset.track = trackName;
    labelBtn.addEventListener('click', () => {
      const tr = audio.state.tracks[trackName];
      tools.execute('set_track_pattern', { track: trackName, muted: !tr.muted }, 'ui');
      showFeedback(tr.muted ? `تم كتم ${trackName}` : `تم تفعيل ${trackName}`);
    });
    row.appendChild(labelBtn);

    const cells = [];
    for (let i = 0; i < 16; i++) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = i % 4 === 0 ? 'seq-step beat-mark' : 'seq-step';
      cell.setAttribute('aria-label', `${trackName} step ${i + 1}`);
      cell.addEventListener('click', () => {
        const steps = [...audio.state.tracks[trackName].steps];
        steps[i] = steps[i] > 0 ? 0 : (trackName === 'kick' ? 1.0 : 0.85);
        tools.execute('set_track_pattern', { track: trackName, steps }, 'ui');
      });
      cells.push(cell);
      row.appendChild(cell);
    }
    seqCellMap.set(trackName, { labelBtn, cells });
    els.sequencerGrid.appendChild(row);
  }
}

// Build Mini Keyboard
KEYBOARD_NOTES.forEach((note) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'key-btn';
  btn.textContent = note;
  btn.addEventListener('click', () => {
    audio.previewNote(note);
    const cur = parseNotesText(els.humNotesInput.value);
    cur.push(note);
    if (cur.length > 16) cur.shift();
    els.humNotesInput.value = cur.join(' ');
    tools.execute('set_melody', { notes: cur }, 'hum');
  });
  els.miniKeys.appendChild(btn);
});

function highlightPlayhead(step, bar) {
  for (const { cells } of seqCellMap.values()) {
    cells.forEach((c, idx) => c.classList.toggle('playhead', idx === step));
  }
  const chips = els.chordsStrip.querySelectorAll('.chord-chip');
  chips.forEach((ch, idx) => ch.classList.toggle('active', idx === bar % chips.length));
}

function renderChordsStrip() {
  els.chordsStrip.innerHTML = '';
  audio.state.progression.forEach((sym, idx) => {
    const chip = document.createElement('div');
    chip.className = idx === activeBar % audio.state.progression.length ? 'chord-chip active' : 'chord-chip';
    chip.textContent = sym;
    els.chordsStrip.appendChild(chip);
  });
}

function renderToolLog() {
  if (tools.history.length === 0) return;
  els.toolLog.innerHTML = tools.history
    .slice(0, 18)
    .map((entry) => {
      const argsJson = JSON.stringify(entry.args);
      return `<div class="log-entry">
        <div class="log-head"><span>${entry.tool}</span><span class="log-time">${entry.ts}</span></div>
        <div class="log-args">${argsJson.replace(/</g, '&lt;')}</div>
      </div>`;
    })
    .join('');
}

function syncUI() {
  const s = audio.state;
  const playing = audio.isPlaying;

  els.btnTransport.classList.toggle('playing', playing);
  els.transportIcon.textContent = playing ? '■' : '▶';
  els.transportLabel.textContent = playing ? 'إيقاف' : 'تشغيل';

  els.readoutBpm.textContent = s.bpm;
  els.readoutKey.textContent = `${s.key} ${s.scale}`;
  els.readoutChord.textContent = s.progression[activeBar % s.progression.length] || audio.lastChordName;

  els.ctrlBpm.value = s.bpm;
  els.outBpm.textContent = s.bpm;
  els.ctrlFilter.value = s.filterCutoff;
  els.outFilter.textContent = fmtHz(s.filterCutoff);
  els.ctrlRes.value = s.filterResonance;
  els.outRes.textContent = s.filterResonance.toFixed(1);
  els.ctrlSidechain.value = s.sidechain;
  els.outSidechain.textContent = `${Math.round(s.sidechain * 100)}%`;
  els.ctrlEnergy.value = s.energy;
  els.outEnergy.textContent = `${Math.round(s.energy * 100)}%`;
  els.ctrlMaster.value = s.masterGain;
  els.outMaster.textContent = `${Math.round(s.masterGain * 100)}%`;
  els.ctrlBassPattern.value = s.bassPattern;
  els.ctrlLeadSynth.value = s.melody.synth;
  els.ctrlVocoder.value = s.melody.vocoderAmount;
  els.outVocoder.textContent = `${Math.round(s.melody.vocoderAmount * 100)}%`;
  els.ctrlGlide.value = s.melody.glide;
  els.outGlide.textContent = `${Math.round(s.melody.glide * 1000)}ms`;

  if (document.activeElement !== els.humNotesInput && tools.currentHumNotes.length > 0) {
    els.humNotesInput.value = tools.currentHumNotes.join(' ');
  }

  els.themeDots.forEach((d) => {
    d.classList.toggle('active', d.dataset.theme === visuals.currentThemeName);
  });

  for (const trackName of TRACK_ORDER) {
    const tr = s.tracks[trackName];
    const rowRef = seqCellMap.get(trackName);
    if (!rowRef) continue;
    rowRef.labelBtn.classList.toggle('muted', Boolean(tr.muted));
    rowRef.cells.forEach((cell, i) => cell.classList.toggle('on', tr.steps[i] > 0));
  }

  renderChordsStrip();
}

// Event Listeners
els.btnTransport.addEventListener('click', async () => {
  const next = audio.isPlaying ? 'stop' : 'play';
  if (next === 'play') await audio.ensureRunning();
  tools.execute('set_transport', { state: next }, 'ui');
  showFeedback(next === 'play' ? 'بدأ التشغيل — كل التعديلات حيّة بدون قطع.' : 'تم إيقاف الـ transport.');
  syncUI();
});

els.themeDots.forEach((dot) => {
  dot.addEventListener('click', () => {
    const theme = dot.dataset.theme;
    tools.execute('set_visual_theme', { theme, particleBurst: true }, 'ui');
    const label = VISUAL_THEMES[theme]?.label || theme;
    showFeedback(`انتقال سلس لثيم: ${label}`);
  });
});

els.btnToggleDrawer.addEventListener('click', () => {
  const collapsed = els.drawer.classList.toggle('collapsed');
  document.body.classList.toggle('drawer-closed', collapsed);
});

els.tabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    els.tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
    els.tabPanels.forEach((p) => p.classList.toggle('active', p.id === `panel-${target}`));
  });
});

// Live Sliders
els.ctrlBpm.addEventListener('input', (e) => {
  tools.execute('set_tempo_and_feel', { bpm: Number(e.target.value) }, 'slider');
});
els.ctrlFilter.addEventListener('input', (e) => {
  tools.execute('set_tempo_and_feel', { filterCutoff: Number(e.target.value) }, 'slider');
});
els.ctrlRes.addEventListener('input', (e) => {
  tools.execute('set_tempo_and_feel', { filterResonance: Number(e.target.value) }, 'slider');
});
els.ctrlSidechain.addEventListener('input', (e) => {
  tools.execute('set_tempo_and_feel', { sidechain: Number(e.target.value) }, 'slider');
});
els.ctrlEnergy.addEventListener('input', (e) => {
  tools.execute('set_tempo_and_feel', { energy: Number(e.target.value) }, 'slider');
});
els.ctrlMaster.addEventListener('input', (e) => {
  audio.setMasterGain(Number(e.target.value));
  els.outMaster.textContent = `${Math.round(Number(e.target.value) * 100)}%`;
});
els.ctrlBassPattern.addEventListener('change', (e) => {
  tools.execute('set_chords_and_bass', { bassPattern: e.target.value }, 'ui');
  showFeedback(`نمط البيس: ${e.target.value}`);
});
els.ctrlLeadSynth.addEventListener('change', (e) => {
  tools.execute('set_melody', { synth: e.target.value }, 'ui');
  showFeedback(`صوت السينث: ${e.target.value}`);
});
els.ctrlVocoder.addEventListener('input', (e) => {
  tools.execute('set_melody', { vocoderAmount: Number(e.target.value) }, 'slider');
});
els.ctrlGlide.addEventListener('input', (e) => {
  tools.execute('set_melody', { glide: Number(e.target.value) }, 'slider');
});

// Hum controls
els.btnHarmonize.addEventListener('click', () => {
  const notes = parseNotesText(els.humNotesInput.value);
  if (notes.length === 0) return;
  audio.ensureRunning();
  tools.execute('set_melody', { notes }, 'hum');
  tools.execute('set_chords_and_bass', { autoHarmonizeHum: true, bassPattern: 'french_pump' }, 'hum');
  tools.execute('set_visual_theme', { particleBurst: true }, 'hum');
  showFeedback(`بنيت الكوردات والبيس حول دندنتك (${audio.state.key} ${audio.state.scale}).`);
});

els.btnClearHum.addEventListener('click', () => {
  els.humNotesInput.value = '';
});

const handleVoiceMicToggle = async () => {
  if (humDetector.active) {
    humDetector.stop();
    els.btnMicHum.classList.remove('active');
    els.btnMicHum.textContent = '● التقاط بالميكروفون';
  }
  await voiceMic.toggle();
};

els.btnVoiceMic?.addEventListener('click', handleVoiceMicToggle);
els.btnDockMic?.addEventListener('click', handleVoiceMicToggle);

els.btnVoiceLang?.addEventListener('click', () => {
  const next = voiceMic.lang === 'ar-SA' ? 'en-US' : 'ar-SA';
  els.btnVoiceLang.textContent = next === 'ar-SA' ? 'AR' : 'EN';
  voiceMic.setLang(next);
});

els.btnMicHum.addEventListener('click', async () => {
  if (voiceMic.active) {
    voiceMic.stop();
  }
  if (humDetector.active) {
    const notes = humDetector.stop();
    els.btnMicHum.classList.remove('active');
    els.btnMicHum.textContent = '● التقاط بالميكروفون';
    if (notes.length > 0) {
      els.humNotesInput.value = notes.join(' ');
      tools.execute('set_melody', { notes }, 'mic_hum');
      tools.execute('set_chords_and_bass', { autoHarmonizeHum: true }, 'mic_hum');
      showFeedback(`تم تحويل الدندنة وبناء الهارموني (${audio.state.key} ${audio.state.scale}).`);
    }
    return;
  }
  try {
    await humDetector.start();
    els.btnMicHum.classList.add('active');
    els.btnMicHum.textContent = '■ إيقاف وحفظ الدندنة';
    showFeedback('دندن الآن في الميكروفون… اضغط إيقاف عند الانتهاء.');
  } catch (err) {
    showFeedback(err.message || 'تعذر الوصول للميكروفون.');
  }
});

// Copy Tool Log JSON
els.btnCopyLog.addEventListener('click', async () => {
  const payload = JSON.stringify(tools.history.slice(0, 12).reverse().map(({ tool, args }) => ({ tool, args })), null, 2);
  try {
    await navigator.clipboard.writeText(payload);
    showFeedback('تم نسخ استدعاءات JSON للحافظة.');
  } catch {
    showFeedback('افتح وحدة التحكم لقراءة سجل JSON.');
  }
});

// Bottom Silent Command Input (NL or direct JSON)
els.commandForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const raw = els.commandInput.value.trim();
  if (!raw) return;
  els.commandInput.value = '';
  await dispatchLiveCommand(raw, 'command');
});

// Space bar toggles transport when not typing
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
    e.preventDefault();
    els.btnTransport.click();
  }
});

// WebSocket Bridge (connects to node bridge/server.js or Gemini Live backend)
function connectWebSocket(url) {
  if (ws) {
    ws.close();
    ws = null;
  }
  try {
    ws = new WebSocket(url);
    els.bridgeStatus.textContent = 'CONNECTING…';
    ws.addEventListener('open', () => {
      els.bridgeStatus.textContent = 'CONNECTED';
      els.bridgeStatus.classList.add('connected');
      els.btnWsConnect.textContent = 'Disconnect';
      showFeedback('تم ربط Studio مع Gemini Helium WebSocket Bridge.');
    });
    ws.addEventListener('message', (evt) => {
      try {
        const payload = JSON.parse(evt.data);
        const list = Array.isArray(payload)
          ? payload
          : Array.isArray(payload.calls)
            ? payload.calls
            : [payload];
        tools.executeBatch(list, 'ws_bridge');
        if (payload.message) showFeedback(payload.message);
      } catch {
        // Ignore malformed messages silently
      }
    });
    ws.addEventListener('close', () => {
      els.bridgeStatus.textContent = 'OFFLINE';
      els.bridgeStatus.classList.remove('connected');
      els.btnWsConnect.textContent = 'Connect';
      ws = null;
    });
    ws.addEventListener('error', () => {
      els.bridgeStatus.textContent = 'ERROR';
      els.bridgeStatus.classList.remove('connected');
    });
  } catch {
    els.bridgeStatus.textContent = 'ERROR';
  }
}

els.btnWsConnect.addEventListener('click', () => {
  if (ws) {
    ws.close();
    return;
  }
  connectWebSocket(els.wsUrl.value.trim());
});

// Expose global API so external agents / Gemini Live / console can call the 6 tools directly!
window.GeminiHeliumStudio = {
  set_tempo_and_feel: (args) => tools.execute('set_tempo_and_feel', args, 'api'),
  set_track_pattern: (args) => tools.execute('set_track_pattern', args, 'api'),
  set_chords_and_bass: (args) => tools.execute('set_chords_and_bass', args, 'api'),
  set_melody: (args) => tools.execute('set_melody', args, 'api'),
  set_visual_theme: (args) => tools.execute('set_visual_theme', args, 'api'),
  set_transport: (args) => tools.execute('set_transport', args, 'api'),
  command: (text) => {
    const res = tools.parseAndBuildCalls(text);
    if (res.calls.length) tools.executeBatch(res.calls, 'api');
    if (res.summary) showFeedback(res.summary);
    return res;
  },
  getState: () => JSON.parse(JSON.stringify(audio.state)),
  connectBridge: connectWebSocket,
};

// Resize & Animation Loop
window.addEventListener('resize', () => visuals.resize());
buildSequencerGrid();
syncUI();

function animate() {
  const energy = audio.getEnergyData();
  if (liveVoiceLevel > 0.04) {
    energy.rms = Math.min(1, energy.rms + liveVoiceLevel * 0.55);
    energy.mid = Math.min(1, energy.mid + liveVoiceLevel * 0.75);
    energy.melodyPulse = Math.max(energy.melodyPulse, liveVoiceLevel * 0.9);
    energy.kickPulse = Math.max(energy.kickPulse, liveVoiceLevel * 0.35);
  }
  visuals.render(energy, audio.state.bpm, audio.isPlaying || liveVoiceLevel > 0.08);
  requestAnimationFrame(animate);
}
animate();
