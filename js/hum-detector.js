// Real-time microphone Hum-to-Melody pitch detector using normalized autocorrelation.
// Converts hummed audio into musical notes ready to drive chords, bass, and synth melody.

import { midiToNote } from './theory.js';

function freqToMidi(freq) {
  return Math.round(69 + 12 * Math.log2(freq / 440));
}

function autoCorrelate(buffer, sampleRate) {
  let rms = 0;
  for (let i = 0; i < buffer.length; i++) {
    rms += buffer[i] * buffer[i];
  }
  rms = Math.sqrt(rms / buffer.length);
  if (rms < 0.018) return -1;

  // Trim quiet edges
  let r1 = 0;
  let r2 = buffer.length - 1;
  const threshold = 0.2;
  for (let i = 0; i < buffer.length / 2; i++) {
    if (Math.abs(buffer[i]) < threshold) {
      r1 = i;
      break;
    }
  }
  for (let i = 1; i < buffer.length / 2; i++) {
    if (Math.abs(buffer[buffer.length - i]) < threshold) {
      r2 = buffer.length - i;
      break;
    }
  }

  const slice = buffer.slice(r1, r2);
  const size = slice.length;
  if (size < 64) return -1;

  const c = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    let sum = 0;
    for (let j = 0; j < size - i; j++) {
      sum += slice[j] * slice[j + i];
    }
    c[i] = sum;
  }

  let d = 0;
  while (d + 1 < size && c[d] > c[d + 1]) d++;

  let maxVal = -1;
  let maxPos = -1;
  for (let i = d; i < size; i++) {
    if (c[i] > maxVal) {
      maxVal = c[i];
      maxPos = i;
    }
  }

  if (maxPos <= 0) return -1;
  let T0 = maxPos;

  // Parabolic interpolation for sub-sample accuracy
  if (T0 > 0 && T0 + 1 < size) {
    const x1 = c[T0 - 1];
    const x2 = c[T0];
    const x3 = c[T0 + 1];
    const a = (x1 + x3 - 2 * x2) / 2;
    const b = (x3 - x1) / 2;
    if (a) T0 = T0 - b / (2 * a);
  }

  const freq = sampleRate / T0;
  if (freq < 75 || freq > 1100) return -1;
  return freq;
}

export class HumDetector {
  constructor(onNoteDetected) {
    this.onNoteDetected = onNoteDetected;
    this.active = false;
    this.stream = null;
    this.ctx = null;
    this.analyser = null;
    this.buffer = null;
    this.rafId = null;
    this.lastNote = null;
    this.lastStableTime = 0;
    this.capturedNotes = [];
  }

  async start() {
    if (this.active) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('المتصفح لا يدعم التقاط الميكروفون.');
    }
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();
    const source = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    source.connect(this.analyser);
    this.buffer = new Float32Array(this.analyser.fftSize);
    this.active = true;
    this.capturedNotes = [];
    this.lastNote = null;
    this.lastStableTime = performance.now();
    this.loop();
    return true;
  }

  stop() {
    this.active = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this.stream) {
      this.stream.getTracks().forEach((tr) => tr.stop());
      this.stream = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    return this.capturedNotes.slice(0, 16);
  }

  loop() {
    if (!this.active || !this.analyser) return;
    this.analyser.getFloatTimeDomainData(this.buffer);
    const freq = autoCorrelate(this.buffer, this.ctx.sampleRate);
    const now = performance.now();

    if (freq > 0) {
      const midi = freqToMidi(freq);
      const note = midiToNote(midi);
      if (note !== this.lastNote && now - this.lastStableTime > 155) {
        this.lastNote = note;
        this.lastStableTime = now;
        this.capturedNotes.push(note);
        if (this.capturedNotes.length > 16) this.capturedNotes.shift();
        if (this.onNoteDetected) {
          this.onNoteDetected(note, freq, this.capturedNotes.slice());
        }
      }
    }

    this.rafId = requestAnimationFrame(() => this.loop());
  }
}
