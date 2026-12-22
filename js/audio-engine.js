// Authentic Web Audio API French House / Disco / Daft Punk Synthesizer Engine.
// Zero external dependencies. Lock-tight lookahead scheduler supporting live edits without stopping transport.

import { noteToMidi, midiToFreq, parseChord, midiToNote } from './theory.js';

function createSoftClipCurve(amount = 2.2, samples = 1024) {
  const curve = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
  }
  return curve;
}

function createNoiseBuffer(ctx, duration = 1.5) {
  const len = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function createSpaceImpulse(ctx, seconds = 1.8, decay = 2.8) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, decay);
      data[i] = (Math.random() * 2 - 1) * env * 0.45;
    }
  }
  return impulse;
}

export class DiscoAudioEngine {
  constructor(onStepCallback) {
    this.ctx = null;
    this.onStepCallback = onStepCallback;
    this.isPlaying = false;
    this.currentStep = 0;
    this.currentBar = 0;
    this.nextNoteTime = 0;
    this.timerId = null;
    this.lookaheadMs = 25;
    this.scheduleAheadTime = 0.14;

    this.kickPulse = 0;
    this.clapPulse = 0;
    this.hatPulse = 0;
    this.melodyPulse = 0;
    this.lastChordName = 'Am7';
    this.lastMelodyNote = null;

    this.state = {
      bpm: 122,
      swing: 0.14,
      feel: 'french_house',
      filterCutoff: 9500,
      filterResonance: 2.2,
      sidechain: 0.72,
      energy: 0.85,
      masterGain: 0.85,
      key: 'A',
      scale: 'dorian',
      progression: ['Am7', 'Dm7', 'G7', 'Cmaj7'],
      bassPattern: 'french_pump',
      bassGain: 0.88,
      padGain: 0.56,
      tracks: {
        kick: { steps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], gain: 1.0, muted: false },
        clap: { steps: [0, 0, 0, 0, 0.9, 0, 0, 0, 0, 0, 0, 0, 0.95, 0, 0, 0.25], gain: 0.78, muted: false },
        hat: { steps: [0, 0, 0.65, 0, 0, 0, 0.65, 0, 0, 0, 0.7, 0, 0, 0, 0.68, 0.3], gain: 0.56, muted: false },
        openhat: { steps: [0, 0, 0.82, 0, 0, 0, 0.78, 0, 0, 0, 0.86, 0, 0, 0, 0.82, 0], gain: 0.44, muted: false },
        perc: { steps: [0, 0.32, 0, 0.45, 0, 0.28, 0, 0.5, 0, 0.3, 0, 0.52, 0, 0.34, 0, 0.42], gain: 0.42, muted: false },
        arp: { steps: [0.8, 0, 0.6, 0.7, 0, 0.72, 0.5, 0.68, 0.85, 0, 0.65, 0.74, 0, 0.6, 0.78, 0.55], gain: 0.54, muted: false },
      },
      melody: {
        synth: 'french_lead',
        vocoderAmount: 0.35,
        octave: 0,
        glide: 0.045,
        gain: 0.72,
        steps: [
          { note: 'A4', length: 2, velocity: 0.9 },
          null,
          { note: 'C5', length: 1, velocity: 0.78 },
          null,
          { note: 'D5', length: 2, velocity: 0.86 },
          null,
          { note: 'E5', length: 2, velocity: 0.92 },
          null,
          { note: 'G5', length: 1, velocity: 0.82 },
          null,
          { note: 'E5', length: 2, velocity: 0.8 },
          null,
          { note: 'D5', length: 1, velocity: 0.76 },
          null,
          { note: 'C5', length: 2, velocity: 0.85 },
          null,
        ],
      },
    };
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.noiseBuffer = createNoiseBuffer(this.ctx, 1.5);
    this.saturatorCurve = createSoftClipCurve(2.0);

    // Buses
    this.kickBus = this.ctx.createGain();
    this.kickBus.gain.value = 1.0;

    this.drumsBus = this.ctx.createGain();
    this.drumsBus.gain.value = 0.9;

    this.sidechainBus = this.ctx.createGain();
    this.sidechainBus.gain.value = 1.0;

    this.synthBus = this.ctx.createGain();
    this.synthBus.gain.value = 0.88;
    this.synthBus.connect(this.sidechainBus);

    // Delay send (sparkling French house eighth-dotted style)
    this.delaySend = this.ctx.createGain();
    this.delaySend.gain.value = 0.32;
    this.delayNode = this.ctx.createDelay(1.0);
    this.delayNode.delayTime.value = (60 / this.state.bpm) * 0.75;
    this.delayFeedback = this.ctx.createGain();
    this.delayFeedback.gain.value = 0.38;
    this.delayFilter = this.ctx.createBiquadFilter();
    this.delayFilter.type = 'lowpass';
    this.delayFilter.frequency.value = 3400;
    this.delaySend.connect(this.delayNode);
    this.delayNode.connect(this.delayFilter);
    this.delayFilter.connect(this.delayFeedback);
    this.delayFeedback.connect(this.delayNode);
    this.delayFilter.connect(this.sidechainBus);

    // Subtle lush disco space reverb
    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.value = 0.24;
    this.convolver = this.ctx.createConvolver();
    this.convolver.buffer = createSpaceImpulse(this.ctx, 1.7, 3.0);
    this.reverbHP = this.ctx.createBiquadFilter();
    this.reverbHP.type = 'highpass';
    this.reverbHP.frequency.value = 280;
    this.reverbSend.connect(this.convolver);
    this.convolver.connect(this.reverbHP);
    this.reverbHP.connect(this.sidechainBus);

    // Master DJ Filter
    this.masterFilter = this.ctx.createBiquadFilter();
    this.masterFilter.type = 'lowpass';
    this.masterFilter.frequency.value = this.state.filterCutoff;
    this.masterFilter.Q.value = this.state.filterResonance;

    // Gentle warm bus saturation + glue compressor
    this.masterDrive = this.ctx.createWaveShaper();
    this.masterDrive.curve = this.saturatorCurve;
    this.masterDrive.oversample = '2x';

    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 4.5;
    this.compressor.attack.value = 0.008;
    this.compressor.release.value = 0.14;

    this.masterGainNode = this.ctx.createGain();
    this.masterGainNode.gain.value = this.state.masterGain;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.78;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    this.timeData = new Uint8Array(this.analyser.fftSize);

    // Wiring
    this.drumsBus.connect(this.masterFilter);
    this.sidechainBus.connect(this.masterFilter);
    this.kickBus.connect(this.compressor); // Kick stays rock-solid & punchy even during filter sweeps
    this.masterFilter.connect(this.compressor);
    this.compressor.connect(this.masterGainNode);
    this.masterGainNode.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    // Keep track of last lead frequency for smooth portamento
    this.lastLeadFreq = 440;
  }

  async ensureRunning() {
    this.init();
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  async start() {
    await this.ensureRunning();
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.nextNoteTime = this.ctx.currentTime + 0.05;
    this.timerId = setInterval(() => this.scheduler(), this.lookaheadMs);
  }

  stop() {
    this.isPlaying = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  toggle() {
    if (this.isPlaying) {
      this.stop();
      return false;
    }
    this.start();
    return true;
  }

  setMasterGain(val) {
    this.state.masterGain = Math.max(0, Math.min(1.2, val));
    if (this.masterGainNode && this.ctx) {
      this.masterGainNode.gain.setTargetAtTime(this.state.masterGain, this.ctx.currentTime, 0.02);
    }
  }

  updateLiveFilter() {
    if (!this.masterFilter || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterFilter.frequency.setTargetAtTime(
      Math.max(180, Math.min(18000, this.state.filterCutoff)),
      now,
      0.04
    );
    this.masterFilter.Q.setTargetAtTime(
      Math.max(0.5, Math.min(14, this.state.filterResonance)),
      now,
      0.04
    );
    if (this.delayNode) {
      const dotted = (60 / this.state.bpm) * 0.75;
      this.delayNode.delayTime.setTargetAtTime(Math.min(0.95, dotted), now, 0.05);
    }
  }

  scheduler() {
    if (!this.isPlaying || !this.ctx) return;
    while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadTime) {
      const step = this.currentStep;
      const bar = this.currentBar;
      const secondsPerBeat = 60.0 / this.state.bpm;
      const baseStepDur = secondsPerBeat * 0.25;
      const swingOffset = step % 2 === 1 ? baseStepDur * this.state.swing * 0.5 : 0;
      const scheduledTime = this.nextNoteTime + swingOffset;

      this.scheduleStep(step, bar, scheduledTime, baseStepDur);

      this.nextNoteTime += baseStepDur;
      this.currentStep = (this.currentStep + 1) % 16;
      if (this.currentStep === 0) {
        this.currentBar = (this.currentBar + 1) % Math.max(1, this.state.progression.length);
      }
    }
  }

  scheduleStep(step, bar, time, stepDur) {
    const t = this.state.tracks;
    const chordSymbol = this.state.progression[bar % this.state.progression.length] || 'Am7';
    const chord = parseChord(chordSymbol, 3);
    this.lastChordName = chordSymbol;

    // 1. Kick (4-on-the-floor power + sidechain trigger)
    const kickVel = t.kick.muted ? 0 : t.kick.steps[step] || 0;
    if (kickVel > 0) {
      this.triggerKick(time, kickVel * t.kick.gain);
      this.triggerSidechain(time, kickVel * this.state.sidechain);
      this.kickPulse = Math.max(this.kickPulse, kickVel);
    }

    // 2. Clap
    const clapVel = t.clap.muted ? 0 : t.clap.steps[step] || 0;
    if (clapVel > 0) {
      this.triggerClap(time, clapVel * t.clap.gain);
      this.clapPulse = Math.max(this.clapPulse, clapVel);
    }

    // 3. Closed Hi-Hat
    const hatVel = t.hat.muted ? 0 : t.hat.steps[step] || 0;
    if (hatVel > 0) {
      this.triggerHat(time, hatVel * t.hat.gain, false);
      this.hatPulse = Math.max(this.hatPulse, hatVel * 0.65);
    }

    // 4. Open Hi-Hat
    const openVel = t.openhat.muted ? 0 : t.openhat.steps[step] || 0;
    if (openVel > 0) {
      this.triggerHat(time, openVel * t.openhat.gain, true);
      this.hatPulse = Math.max(this.hatPulse, openVel);
    }

    // 5. Disco Shaker / Perc
    const percVel = t.perc.muted ? 0 : t.perc.steps[step] || 0;
    if (percVel > 0) {
      this.triggerPerc(time, percVel * t.perc.gain, step);
    }

    // 6. Warm Polyphonic Pads / Disco Strings (on downbeat and smooth sustain)
    if (step === 0) {
      this.triggerPad(time, chord.midis, stepDur * 15.6, this.state.padGain);
    } else if (this.state.feel === 'classic_disco' && step === 8) {
      this.triggerPad(time, chord.midis.map((m) => m + 12), stepDur * 3.5, this.state.padGain * 0.42);
    }

    // 7. Deep Funky French House Bassline
    this.scheduleBass(step, chord, time, stepDur);

    // 8. Shiny Sparkling Arpeggiator
    const arpVel = t.arp.muted ? 0 : t.arp.steps[step] || 0;
    if (arpVel > 0) {
      const notes = [...chord.midis, chord.midis[0] + 12, chord.midis[1] + 12];
      const idx = (step + bar) % notes.length;
      const octaveBump = step % 4 === 2 ? 12 : 0;
      const arpMidi = notes[idx] + 12 + octaveBump;
      this.triggerArp(time, midiToFreq(arpMidi), stepDur * 0.9, arpVel * t.arp.gain);
    }

    // 9. Melody / Hum Lead / Vocoder Shimmer
    const mStep = this.state.melody.steps[step];
    if (mStep && mStep.note) {
      const baseMidi = noteToMidi(mStep.note);
      if (baseMidi !== null) {
        const midi = baseMidi + (this.state.melody.octave || 0) * 12;
        const lenSteps = mStep.length || 1;
        const vel = (mStep.velocity || 0.8) * this.state.melody.gain;
        this.triggerLead(time, midiToFreq(midi), stepDur * lenSteps * 0.96, vel);
        this.melodyPulse = Math.max(this.melodyPulse, 0.9);
        this.lastMelodyNote = midiToNote(midi);
      }
    }

    if (this.onStepCallback) {
      const delayMs = Math.max(0, (time - this.ctx.currentTime) * 1000);
      setTimeout(() => {
        if (this.isPlaying) {
          this.onStepCallback(step, bar, chordSymbol);
        }
      }, delayMs);
    }
  }

  scheduleBass(step, chord, time, stepDur) {
    const rootMidi = chord.rootMidi - 12; // deep bass octave (E1-Eb2 / A1)
    const octMidi = rootMidi + 12;
    const fifthMidi = rootMidi + 7;
    const thirdMidi = chord.midis[1] - 12;
    const pat = this.state.bassPattern;
    const gain = this.state.bassGain;

    let hit = null;
    if (pat === 'disco_octave') {
      const map = {
        0: [rootMidi, 0.95, 0.85],
        2: [octMidi, 0.9, 0.72],
        4: [rootMidi, 0.85, 0.8],
        6: [octMidi, 0.92, 0.72],
        8: [rootMidi, 0.95, 0.82],
        10: [octMidi, 0.88, 0.75],
        12: [fifthMidi, 0.82, 0.72],
        14: [octMidi, 0.92, 0.78],
      };
      hit = map[step];
    } else if (pat === 'slap_syncopated') {
      const map = {
        0: [rootMidi, 1.0, 0.9],
        3: [octMidi, 0.82, 0.65],
        6: [thirdMidi, 0.78, 0.68],
        7: [fifthMidi, 0.74, 0.6],
        10: [octMidi, 0.92, 0.7],
        13: [rootMidi, 0.78, 0.62],
        15: [fifthMidi, 0.76, 0.55],
      };
      hit = map[step];
    } else if (pat === 'driving_eighth') {
      if (step % 2 === 0) {
        const midi = step === 6 || step === 14 ? octMidi : step === 12 ? fifthMidi : rootMidi;
        hit = [midi, 0.88, 0.85];
      }
    } else if (pat === 'warm_sustained') {
      if (step === 0) hit = [rootMidi, 0.9, 3.6];
      if (step === 8) hit = [fifthMidi, 0.75, 2.8];
      if (step === 12) hit = [octMidi, 0.72, 1.6];
    } else {
      // french_pump default
      const map = {
        0: [rootMidi, 0.95, 1.4],
        2: [octMidi, 0.86, 0.8],
        4: [rootMidi, 0.82, 1.2],
        6: [octMidi, 0.9, 0.75],
        8: [rootMidi, 0.95, 1.3],
        10: [fifthMidi, 0.82, 0.75],
        11: [octMidi, 0.65, 0.6],
        14: [octMidi, 0.92, 0.85],
      };
      hit = map[step];
    }

    if (hit) {
      this.triggerBass(time, midiToFreq(hit[0]), stepDur * hit[2], hit[1] * gain);
    }
  }

  triggerSidechain(time, amount) {
    if (!this.sidechainBus) return;
    const depth = Math.max(0.08, 1 - amount * 0.78);
    const beatDur = 60 / this.state.bpm;
    const g = this.sidechainBus.gain;
    g.cancelScheduledValues(time);
    g.setValueAtTime(depth, time);
    g.exponentialRampToValueAtTime(1.0, time + beatDur * 0.72);
  }

  triggerKick(time, vel) {
    const osc = this.ctx.createOscillator();
    const clickOsc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const clickEnv = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(155, time);
    osc.frequency.exponentialRampToValueAtTime(48, time + 0.085);
    osc.frequency.exponentialRampToValueAtTime(34, time + 0.34);

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(vel * 0.95, time + 0.004);
    env.gain.exponentialRampToValueAtTime(0.001, time + 0.36);

    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(980, time);
    clickOsc.frequency.exponentialRampToValueAtTime(120, time + 0.025);
    clickEnv.gain.setValueAtTime(vel * 0.25, time);
    clickEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.028);

    osc.connect(env);
    clickOsc.connect(clickEnv);
    env.connect(this.kickBus);
    clickEnv.connect(this.kickBus);

    osc.start(time);
    osc.stop(time + 0.38);
    clickOsc.start(time);
    clickOsc.stop(time + 0.035);
  }

  triggerClap(time, vel) {
    // Classic multi-burst disco clap
    const bursts = [0, 0.011, 0.022];
    bursts.forEach((offset, idx) => {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1450 + idx * 180;
      filter.Q.value = 1.4;

      const env = this.ctx.createGain();
      const tail = idx === bursts.length - 1 ? 0.16 : 0.04;
      env.gain.setValueAtTime(vel * 0.48, time + offset);
      env.gain.exponentialRampToValueAtTime(0.001, time + offset + tail);

      src.connect(filter);
      filter.connect(env);
      env.connect(this.drumsBus);
      env.connect(this.reverbSend);

      src.start(time + offset);
      src.stop(time + offset + tail + 0.02);
    });
  }

  triggerHat(time, vel, open = false) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = open ? 6200 : 7800;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = open ? 9400 : 10800;
    bp.Q.value = 0.8;

    const dur = open ? 0.24 : 0.055;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(vel * (open ? 0.26 : 0.22), time);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    src.connect(hp);
    hp.connect(bp);
    bp.connect(env);
    env.connect(this.drumsBus);

    src.start(time);
    src.stop(time + dur + 0.01);
  }

  triggerPerc(time, vel, step) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = step % 4 === 3 ? 4200 : 3200;
    bp.Q.value = 2.6;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(vel * 0.16, time);
    env.gain.exponentialRampToValueAtTime(0.001, time + 0.045);

    src.connect(bp);
    bp.connect(env);
    env.connect(this.drumsBus);
    src.start(time);
    src.stop(time + 0.055);
  }

  triggerBass(time, freq, dur, vel) {
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'square';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 0.5, time); // rich sub weight
    osc1.detune.value = -5;
    osc2.detune.value = 5;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const peak = 520 + this.state.energy * 1450;
    filter.frequency.setValueAtTime(peak, time);
    filter.frequency.exponentialRampToValueAtTime(160, time + Math.min(dur, 0.24));
    filter.Q.value = 4.2;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(vel * 0.32, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur + 0.05);

    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.55;

    osc1.connect(filter);
    osc2.connect(subGain);
    subGain.connect(filter);
    filter.connect(env);
    env.connect(this.synthBus);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.08);
    osc2.stop(time + dur + 0.08);
  }

  triggerPad(time, midis, dur, gainLevel) {
    if (gainLevel <= 0.01) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(780 + this.state.energy * 1900, time);
    filter.frequency.linearRampToValueAtTime(1200 + this.state.energy * 2100, time + dur * 0.45);
    filter.frequency.linearRampToValueAtTime(680 + this.state.energy * 1100, time + dur);
    filter.Q.value = 1.6;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(gainLevel * 0.075, time + 0.14);
    env.gain.setValueAtTime(gainLevel * 0.068, time + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur + 0.15);

    filter.connect(env);
    env.connect(this.synthBus);
    env.connect(this.reverbSend);

    midis.forEach((m, idx) => {
      const freq = midiToFreq(m);
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.value = (idx - 1.5) * 9;
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.2);
    });
  }

  triggerArp(time, freq, dur, vel) {
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 2, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200 + this.state.energy * 4200, time);
    filter.frequency.exponentialRampToValueAtTime(600, time + dur);
    filter.Q.value = 2.8;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(vel * 0.12, time + 0.005);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur + 0.06);

    const osc2Gain = this.ctx.createGain();
    osc2Gain.gain.value = 0.3;

    osc.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(env);
    env.connect(this.synthBus);
    env.connect(this.delaySend);

    osc.start(time);
    osc2.start(time);
    osc.stop(time + dur + 0.08);
    osc2.stop(time + dur + 0.08);
  }

  triggerLead(time, freq, dur, vel) {
    const voice = this.state.melody.synth || 'french_lead';
    const vocoder = this.state.melody.vocoderAmount || 0;
    const glide = this.state.melody.glide || 0;

    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();

    if (voice === 'glass_pluck') {
      oscA.type = 'triangle';
      oscB.type = 'sine';
      oscB.frequency.setValueAtTime(freq * 2, time);
    } else if (voice === 'talkbox_brass') {
      oscA.type = 'sawtooth';
      oscB.type = 'sawtooth';
      oscB.detune.value = 14;
    } else if (voice === 'warm_analog') {
      oscA.type = 'triangle';
      oscB.type = 'sawtooth';
      oscB.detune.value = 7;
    } else {
      // french_lead & vocoder_shimmer
      oscA.type = 'sawtooth';
      oscB.type = 'square';
      oscB.detune.value = 9;
    }

    if (glide > 0 && this.lastLeadFreq) {
      oscA.frequency.setValueAtTime(this.lastLeadFreq, time);
      oscA.frequency.exponentialRampToValueAtTime(freq, time + glide);
      if (voice !== 'glass_pluck') {
        oscB.frequency.setValueAtTime(this.lastLeadFreq, time);
        oscB.frequency.exponentialRampToValueAtTime(freq, time + glide);
      }
    } else {
      oscA.frequency.setValueAtTime(freq, time);
      if (voice !== 'glass_pluck') oscB.frequency.setValueAtTime(freq, time);
    }
    this.lastLeadFreq = freq;

    const dryGain = this.ctx.createGain();
    dryGain.gain.value = voice === 'vocoder_shimmer' ? 0.35 : 1 - vocoder * 0.55;

    const mainFilter = this.ctx.createBiquadFilter();
    mainFilter.type = 'lowpass';
    mainFilter.frequency.setValueAtTime(voice === 'glass_pluck' ? 5200 : 3400, time);
    mainFilter.frequency.exponentialRampToValueAtTime(1100, time + dur);
    mainFilter.Q.value = voice === 'talkbox_brass' ? 5.2 : 2.2;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(vel * 0.16, time + 0.012);
    env.gain.setValueAtTime(vel * 0.125, time + dur * 0.65);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur + 0.09);

    oscA.connect(mainFilter);
    oscB.connect(mainFilter);
    mainFilter.connect(dryGain);
    dryGain.connect(env);

    // Formant Vocoder Shimmer (instrumental Daft Punk talkbox glow, zero speech/TTS)
    if (vocoder > 0.05 || voice === 'vocoder_shimmer' || voice === 'talkbox_brass') {
      const formants = [
        [520, 740],
        [1180, 1850],
        [2400, 2900],
      ];
      const wetMix = voice === 'vocoder_shimmer' ? Math.max(0.7, vocoder) : vocoder;
      formants.forEach(([fStart, fEnd]) => {
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(fStart, time);
        bp.frequency.linearRampToValueAtTime(fEnd, time + dur * 0.7);
        bp.Q.value = 6.5;
        const fg = this.ctx.createGain();
        fg.gain.value = wetMix * 0.75;
        oscA.connect(bp);
        oscB.connect(bp);
        bp.connect(fg);
        fg.connect(env);
      });
    }

    env.connect(this.synthBus);
    env.connect(this.delaySend);
    env.connect(this.reverbSend);

    oscA.start(time);
    oscB.start(time);
    oscA.stop(time + dur + 0.12);
    oscB.stop(time + dur + 0.12);
  }

  previewNote(noteStr) {
    this.ensureRunning().then(() => {
      const midi = noteToMidi(noteStr);
      if (midi === null) return;
      this.triggerLead(this.ctx.currentTime, midiToFreq(midi), 0.28, 0.75);
      this.melodyPulse = 0.85;
      this.lastMelodyNote = noteStr;
    });
  }

  getEnergyData() {
    this.kickPulse *= 0.88;
    this.clapPulse *= 0.86;
    this.hatPulse *= 0.84;
    this.melodyPulse *= 0.9;

    if (!this.analyser || !this.isPlaying) {
      return {
        bass: this.kickPulse * 0.4,
        mid: this.melodyPulse * 0.35,
        high: this.hatPulse * 0.3,
        rms: 0.08 + this.kickPulse * 0.2,
        kickPulse: this.kickPulse,
        clapPulse: this.clapPulse,
        hatPulse: this.hatPulse,
        melodyPulse: this.melodyPulse,
        spectrum: null,
      };
    }

    this.analyser.getByteFrequencyData(this.freqData);
    let bass = 0;
    let mid = 0;
    let high = 0;
    for (let i = 0; i < 8; i++) bass += this.freqData[i];
    for (let i = 8; i < 36; i++) mid += this.freqData[i];
    for (let i = 36; i < 96; i++) high += this.freqData[i];

    bass = bass / (8 * 255);
    mid = mid / (28 * 255);
    high = high / (60 * 255);
    const rms = bass * 0.5 + mid * 0.35 + high * 0.15;

    return {
      bass,
      mid,
      high,
      rms,
      kickPulse: this.kickPulse,
      clapPulse: this.clapPulse,
      hatPulse: this.hatPulse,
      melodyPulse: this.melodyPulse,
      spectrum: this.freqData,
    };
  }
}
