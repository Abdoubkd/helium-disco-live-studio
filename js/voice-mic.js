// Live Microphone Controller for Gemini Helium Studio.
// 1. Explicitly requests real microphone permission via getUserMedia({ audio: true }) on user click.
// 2. Streams real-time RMS voice level (0..1) so the UI meter & 3D disco stage react as you speak.
// 3. Supports silent Web Speech API recognition (Arabic/English) to trigger tool calls live with NO TTS.

export class VoiceMicController {
  constructor({ onLevel, onTranscript, onCommand, onStatus, onStateChange } = {}) {
    this.onLevel = onLevel;
    this.onTranscript = onTranscript;
    this.onCommand = onCommand;
    this.onStatus = onStatus;
    this.onStateChange = onStateChange;

    this.active = false;
    this.lang = 'ar-SA';
    this.stream = null;
    this.ctx = null;
    this.analyser = null;
    this.dataArray = null;
    this.rafId = null;
    this.recognition = null;
    this.speechSupported = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
    this.lastCommandText = '';
    this.lastCommandTime = 0;
  }

  async start() {
    if (this.active) return true;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.onStatus?.('المتصفح لا يدعم الميكروفون (تأكد من فتح الصفحة عبر HTTPS).');
      return false;
    }

    try {
      this.onStatus?.('جاري طلب إذن الميكروفون…');
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err) {
      const denied = err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
      this.onStatus?.(
        denied
          ? 'تم رفض إذن الميكروفون — اسمح بالوصول من أيقونة القفل في المتصفح ثم أعد المحاولة.'
          : `تعذر تشغيل الميكروفون: ${err?.message || 'خطأ غير معروف'}`
      );
      return false;
    }

    // Real-time audio level analyser so the 3D stage & meter react to your voice immediately
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();
    const src = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 512;
    this.analyser.smoothingTimeConstant = 0.72;
    src.connect(this.analyser);
    this.dataArray = new Uint8Array(this.analyser.fftSize);

    this.active = true;
    this.onStateChange?.(true);
    this.measureLoop();

    // Start silent Web Speech API recognition if available
    if (this.speechSupported) {
      this.startSpeechRecognition();
      this.onStatus?.(`المايك شغّال (${this.lang === 'ar-SA' ? 'عربي' : 'English'}) — تكلّم وسينفّذ Helium بصمت.`);
    } else {
      this.onStatus?.('المايك شغّال ويتفاعل بصرياً (تعرّف الكلام غير مدعوم في هذا المتصفح — جرّب Chrome أو وضع الدندنة).');
    }

    return true;
  }

  startSpeechRecognition() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    if (this.recognition) {
      try { this.recognition.stop(); } catch {}
    }

    const rec = new SR();
    rec.lang = this.lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = (res[0]?.transcript || '').trim();
        if (!transcript) continue;
        if (res.isFinal) {
          const now = Date.now();
          if (transcript !== this.lastCommandText || now - this.lastCommandTime > 1200) {
            this.lastCommandText = transcript;
            this.lastCommandTime = now;
            this.onTranscript?.(transcript, true);
            this.onCommand?.(transcript);
          }
        } else {
          interim = transcript;
        }
      }
      if (interim) {
        this.onTranscript?.(interim, false);
      }
    };

    rec.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        this.onStatus?.('تعرّف الكلام مرفوض — المايك ما زال يتفاعل بصرياً مع صوتك.');
      }
    };

    rec.onend = () => {
      // Auto-restart recognition while mic remains active
      if (this.active && this.recognition === rec) {
        try {
          rec.start();
        } catch {
          // Ignore rapid restart error
        }
      }
    };

    this.recognition = rec;
    try {
      rec.start();
    } catch {
      // Ignore if already started
    }
  }

  setLang(lang) {
    this.lang = lang === 'en-US' ? 'en-US' : 'ar-SA';
    if (this.active && this.speechSupported) {
      this.startSpeechRecognition();
      this.onStatus?.(`لغة المايك: ${this.lang === 'ar-SA' ? 'العربية' : 'English'}`);
    }
  }

  measureLoop() {
    if (!this.active || !this.analyser) return;
    this.analyser.getByteTimeDomainData(this.dataArray);
    let sumSq = 0;
    for (let i = 0; i < this.dataArray.length; i++) {
      const v = (this.dataArray[i] - 128) / 128;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / this.dataArray.length);
    const boosted = Math.min(1, rms * 3.8);
    this.onLevel?.(boosted);
    this.rafId = requestAnimationFrame(() => this.measureLoop());
  }

  stop() {
    this.active = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.recognition) {
      const rec = this.recognition;
      this.recognition = null;
      try { rec.stop(); } catch {}
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.onLevel?.(0);
    this.onStateChange?.(false);
    this.onStatus?.('تم إيقاف الميكروفون.');
  }

  async toggle() {
    if (this.active) {
      this.stop();
      return false;
    }
    return this.start();
  }
}
