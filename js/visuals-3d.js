// Interactive 60fps 3D Disco Stage: infinite neon tunnel, faceted mirror disco ball,
// volumetric sweeping lasers, beat-reactive particles, shockwaves, and smooth theme crossfading.
// Pure Canvas 3D projection — zero CDN dependencies, ultra-sharp on HiDPI displays.

export const VISUAL_THEMES = {
  gold_neon: {
    label: 'نيون ذهبي',
    primary: [248, 193, 70],   // warm brushed gold
    secondary: [255, 118, 48], // amber flare
    accent: [44, 226, 236],    // electric cyan highlight
    bgTop: [12, 9, 14],
    bgBottom: [24, 15, 10],
  },
  cyan_electric: {
    label: 'سماوي كهربائي',
    primary: [40, 224, 238],   // electric cyan
    secondary: [86, 152, 255], // azure laser
    accent: [255, 198, 86],    // gold glint
    bgTop: [6, 12, 20],
    bgBottom: [10, 20, 32],
  },
  pink_disco: {
    label: 'وردي ديسكو',
    primary: [255, 79, 145],   // hot rose pink
    secondary: [255, 160, 74], // coral gold
    accent: [56, 232, 240],    // cyan sparkle
    bgTop: [18, 7, 16],
    bgBottom: [28, 10, 22],
  },
  french_sunset: {
    label: 'غروب فرنسي',
    primary: [255, 124, 62],   // sunset orange
    secondary: [244, 72, 130], // rose magenta
    accent: [255, 214, 96],    // champagne gold
    bgTop: [20, 9, 14],
    bgBottom: [34, 14, 14],
  },
  midnight_chrome: {
    label: 'كروم ليلي',
    primary: [216, 230, 248],  // polished chrome
    secondary: [74, 208, 224], // ice teal
    accent: [248, 193, 70],    // gold edge
    bgTop: [7, 9, 14],
    bgBottom: [14, 18, 26],
  },
};

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpRGB(c1, c2, t) {
  return [
    lerp(c1[0], c2[0], t),
    lerp(c1[1], c2[1], t),
    lerp(c1[2], c2[2], t),
  ];
}

function rgba(c, a = 1) {
  return `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

export class DiscoVisuals3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.dpr = 1;

    this.currentThemeName = 'gold_neon';
    this.targetTheme = VISUAL_THEMES.gold_neon;
    this.colors = {
      primary: [...VISUAL_THEMES.gold_neon.primary],
      secondary: [...VISUAL_THEMES.gold_neon.secondary],
      accent: [...VISUAL_THEMES.gold_neon.accent],
      bgTop: [...VISUAL_THEMES.gold_neon.bgTop],
      bgBottom: [...VISUAL_THEMES.gold_neon.bgBottom],
    };

    this.tunnelSpeed = 1.0;
    this.ballSpin = 1.0;
    this.tunnelOffset = 0;
    this.ballAngleY = 0;
    this.ballAngleX = 0.22;
    this.time = 0;

    this.pointerX = 0;
    this.pointerY = 0;
    this.smoothPtrX = 0;
    this.smoothPtrY = 0;

    this.shockwaves = [];
    this.particles = [];
    this.discoFacets = [];
    this.lastFrameTime = performance.now();
    this.cssSyncTimer = 0;

    this.initParticles(320);
    this.initDiscoBallFacets(15, 28);
    this.resize();
    this.bindPointer();
    this.applyCssThemeVars();
  }

  initParticles(count) {
    this.particles = [];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.25 + Math.pow(Math.random(), 0.7) * 2.4;
      this.particles.push({
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        z: Math.random() * 14 + 0.5,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 1.0 + Math.random() * 2.4,
        channel: i % 3,
        twinkle: Math.random() * Math.PI * 2,
      });
    }
  }

  initDiscoBallFacets(latCount, lonCount) {
    this.discoFacets = [];
    for (let i = 0; i < latCount; i++) {
      const lat0 = Math.PI * (-0.5 + i / latCount);
      const lat1 = Math.PI * (-0.5 + (i + 1) / latCount);
      const latMid = (lat0 + lat1) * 0.5;
      const rowLons = Math.max(8, Math.round(lonCount * Math.cos(latMid)));
      for (let j = 0; j < rowLons; j++) {
        const lon0 = (j / rowLons) * Math.PI * 2;
        const lon1 = ((j + 1) / rowLons) * Math.PI * 2;
        this.discoFacets.push({
          lat0,
          lat1,
          lon0,
          lon1,
          latMid,
          lonMid: (lon0 + lon1) * 0.5,
          seed: Math.random() * Math.PI * 2,
          tint: (i + j) % 4,
        });
      }
    }
  }

  bindPointer() {
    window.addEventListener('pointermove', (e) => {
      this.pointerX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      this.pointerY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    }, { passive: true });
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  setTheme(themeName, options = {}) {
    const preset = VISUAL_THEMES[themeName] || VISUAL_THEMES.gold_neon;
    this.currentThemeName = VISUAL_THEMES[themeName] ? themeName : 'gold_neon';
    this.targetTheme = preset;
    if (typeof options.tunnelSpeed === 'number') {
      this.tunnelSpeed = Math.max(0.2, Math.min(3.0, options.tunnelSpeed));
    }
    if (typeof options.ballSpin === 'number') {
      this.ballSpin = Math.max(0.1, Math.min(3.0, options.ballSpin));
    }
    if (options.particleBurst) {
      this.triggerBurst(1.0);
    }
    this.applyCssThemeVars();
  }

  applyCssThemeVars() {
    const t = this.targetTheme;
    const root = document.documentElement;
    root.style.setProperty('--accent', `rgb(${t.primary.join(',')})`);
    root.style.setProperty('--accent-rgb', t.primary.join(','));
    root.style.setProperty('--accent-2', `rgb(${t.secondary.join(',')})`);
    root.style.setProperty('--accent-3', `rgb(${t.accent.join(',')})`);
  }

  triggerBurst(intensity = 0.85) {
    this.shockwaves.push({
      radius: 0.08,
      alpha: Math.min(0.95, 0.45 + intensity * 0.5),
      lineWidth: 2 + intensity * 4,
      channel: Math.random() > 0.4 ? 0 : 2,
    });
    for (let i = 0; i < 42; i++) {
      const idx = Math.floor(Math.random() * this.particles.length);
      const p = this.particles[idx];
      const angle = Math.random() * Math.PI * 2;
      p.vx += Math.cos(angle) * 0.9 * intensity;
      p.vy += Math.sin(angle) * 0.9 * intensity;
      p.vz += (Math.random() * 1.4 + 0.5) * intensity;
    }
  }

  render(energyData, bpm = 122, isPlaying = false) {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    this.time += dt;

    // Smooth theme color crossfade
    const fade = 1 - Math.exp(-dt * 2.8);
    this.colors.primary = lerpRGB(this.colors.primary, this.targetTheme.primary, fade);
    this.colors.secondary = lerpRGB(this.colors.secondary, this.targetTheme.secondary, fade);
    this.colors.accent = lerpRGB(this.colors.accent, this.targetTheme.accent, fade);
    this.colors.bgTop = lerpRGB(this.colors.bgTop, this.targetTheme.bgTop, fade);
    this.colors.bgBottom = lerpRGB(this.colors.bgBottom, this.targetTheme.bgBottom, fade);

    this.smoothPtrX = lerp(this.smoothPtrX, this.pointerX, 1 - Math.exp(-dt * 4));
    this.smoothPtrY = lerp(this.smoothPtrY, this.pointerY, 1 - Math.exp(-dt * 4));

    const beatRate = bpm / 120;
    const energy = energyData?.rms ?? 0.1;
    const kick = energyData?.kickPulse ?? 0;
    const high = energyData?.high ?? 0;
    const melody = energyData?.melodyPulse ?? 0;

    const activeSpeed = isPlaying ? (1.6 + energy * 2.6 + kick * 1.5) : 0.48;
    this.tunnelOffset = (this.tunnelOffset + dt * activeSpeed * beatRate * this.tunnelSpeed) % 1;
    this.ballAngleY += dt * (0.48 + (isPlaying ? 0.55 + energy * 0.7 : 0)) * this.ballSpin;
    this.ballAngleX = 0.18 + Math.sin(this.time * 0.45) * 0.08 + this.smoothPtrY * 0.12;

    if (kick > 0.78 && this.shockwaves.length < 4) {
      this.shockwaves.push({
        radius: 0.14,
        alpha: 0.58,
        lineWidth: 2.5 + kick * 3,
        channel: Math.random() > 0.5 ? 0 : 1,
      });
    }

    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const cx = w * 0.5 + this.smoothPtrX * 26;
    const cy = h * 0.47 + this.smoothPtrY * 18;
    const minDim = Math.min(w, h);

    // 1. Deep Atmospheric Gradient Backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, rgba(this.colors.bgTop, 1));
    bgGrad.addColorStop(0.55, rgba(lerpRGB(this.colors.bgTop, this.colors.bgBottom, 0.65), 1));
    bgGrad.addColorStop(1, rgba(this.colors.bgBottom, 1));
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Central warm aura bloom
    const auraR = minDim * (0.52 + kick * 0.12 + energy * 0.1);
    const aura = ctx.createRadialGradient(cx, cy, minDim * 0.04, cx, cy, auraR);
    aura.addColorStop(0, rgba(this.colors.primary, 0.22 + kick * 0.18));
    aura.addColorStop(0.45, rgba(this.colors.secondary, 0.12 + melody * 0.1));
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    // 2. Infinite 3D Neon Perspective Tunnel
    this.drawTunnel(ctx, cx, cy, w, h, kick, energy);

    // 3. Perspective Disco Floor Horizon Lines
    this.drawFloorGrid(ctx, cx, cy, w, h, kick, energy);

    // 4. Sweeping Volumetric Spotlights / Lasers
    this.drawLightBeams(ctx, cx, cy, w, h, kick, melody, high);

    // 5. Energy Shockwaves radiating from the ball
    this.drawShockwaves(ctx, cx, cy, minDim, dt);

    // 6. 3D Beat-reactive Star & Glitter Particles
    this.drawParticles(ctx, cx, cy, minDim, dt, activeSpeed * beatRate * this.tunnelSpeed, kick, high);

    // 7. Radial Spectrum Halo behind the Disco Ball
    this.drawSpectrumHalo(ctx, cx, cy, minDim, energyData?.spectrum, kick);

    // 8. Hanging 3D Faceted Mirror Disco Ball
    this.drawDiscoBall(ctx, cx, cy - minDim * 0.015, minDim * (0.145 + kick * 0.018), kick, melody, high);

    // Soft vignette for studio focus
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, minDim * 0.28, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,4,8,0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  drawTunnel(ctx, cx, cy, w, h, kick, energy) {
    const ringCount = 16;
    const sides = 8;
    const maxScale = Math.hypot(w, h) * 0.62;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Tunnel corner guide rails
    for (let s = 0; s < sides; s++) {
      const a0 = (s / sides) * Math.PI * 2 + this.time * 0.09;
      const xFar = cx + Math.cos(a0) * (maxScale * 0.05);
      const yFar = cy + Math.sin(a0) * (maxScale * 0.042);
      const xNear = cx + Math.cos(a0 + 0.24) * maxScale;
      const yNear = cy + Math.sin(a0 + 0.24) * maxScale * 0.82;
      const g = ctx.createLinearGradient(xFar, yFar, xNear, yNear);
      g.addColorStop(0, rgba(this.colors.accent, 0.02));
      g.addColorStop(1, rgba(this.colors.secondary, 0.16 + energy * 0.14));
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(xFar, yFar);
      ctx.lineTo(xNear, yNear);
      ctx.stroke();
    }

    for (let i = 0; i < ringCount; i++) {
      const norm = (i + this.tunnelOffset) / ringCount;
      const depth = Math.pow(norm, 2.35);
      const radius = maxScale * (0.045 + depth * 0.98);
      const twist = this.time * 0.09 + (1 - norm) * 0.35 + Math.sin(this.time * 0.55 + i * 0.4) * 0.06;
      const col = i % 3 === 0 ? this.colors.primary : i % 3 === 1 ? this.colors.secondary : this.colors.accent;
      const alpha = Math.min(0.82, depth * (0.34 + kick * 0.35 + energy * 0.25));

      ctx.strokeStyle = rgba(col, alpha);
      ctx.lineWidth = 0.8 + depth * (2.6 + kick * 2.2);
      ctx.beginPath();
      for (let s = 0; s <= sides; s++) {
        const angle = (s / sides) * Math.PI * 2 + twist;
        const px = cx + Math.cos(angle) * radius;
        const py = cy + Math.sin(angle) * radius * 0.82;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  drawFloorGrid(ctx, cx, cy, w, h, kick, energy) {
    const horizonY = cy + Math.min(w, h) * 0.2;
    if (horizonY >= h) return;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizonY, w, h - horizonY);
    ctx.clip();

    const floorGrad = ctx.createLinearGradient(0, horizonY, 0, h);
    floorGrad.addColorStop(0, rgba(this.colors.secondary, 0.08 + kick * 0.08));
    floorGrad.addColorStop(1, rgba(this.colors.bgBottom, 0.55));
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    const floorLines = 12;
    for (let i = 0; i < floorLines; i++) {
      const z = ((i + this.tunnelOffset) / floorLines);
      const y = horizonY + Math.pow(z, 2.2) * (h - horizonY);
      ctx.strokeStyle = rgba(this.colors.primary, z * (0.18 + energy * 0.16));
      ctx.lineWidth = 0.7 + z * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const fanCount = 12;
    for (let j = -fanCount; j <= fanCount; j++) {
      const xTop = cx + j * 14;
      const xBot = cx + j * (w * 0.11);
      ctx.strokeStyle = rgba(this.colors.accent, 0.09 + kick * 0.06);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(xTop, horizonY);
      ctx.lineTo(xBot, h);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawLightBeams(ctx, cx, cy, w, h, kick, melody, high) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const beamCount = 6;
    const len = Math.max(w, h) * 0.95;

    for (let i = 0; i < beamCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const originX = w * 0.5 + side * w * (0.28 + (i % 3) * 0.12);
      const originY = -20;
      const targetAngle = Math.PI * 0.5 - side * (0.28 + Math.sin(this.time * (0.65 + i * 0.12) + i * 1.2) * 0.34);
      const spread = 0.032 + kick * 0.025 + melody * 0.018;
      const col = i % 3 === 0 ? this.colors.primary : i % 3 === 1 ? this.colors.accent : this.colors.secondary;
      const alpha = 0.045 + kick * 0.075 + high * 0.05;

      const grad = ctx.createLinearGradient(originX, originY, originX + Math.cos(targetAngle) * len, originY + Math.sin(targetAngle) * len);
      grad.addColorStop(0, rgba(col, alpha * 2.2));
      grad.addColorStop(0.65, rgba(col, alpha * 0.5));
      grad.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(originX + Math.cos(targetAngle - spread) * len, originY + Math.sin(targetAngle - spread) * len);
      ctx.lineTo(originX + Math.cos(targetAngle + spread) * len, originY + Math.sin(targetAngle + spread) * len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawShockwaves(ctx, cx, cy, minDim, dt) {
    ctx.save();
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += dt * 0.92;
      sw.alpha *= Math.exp(-dt * 2.6);
      if (sw.alpha < 0.02 || sw.radius > 1.3) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const col = sw.channel === 0 ? this.colors.primary : sw.channel === 1 ? this.colors.secondary : this.colors.accent;
      ctx.strokeStyle = rgba(col, sw.alpha);
      ctx.lineWidth = sw.lineWidth * sw.alpha;
      ctx.beginPath();
      ctx.arc(cx, cy, sw.radius * minDim, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawParticles(ctx, cx, cy, minDim, dt, speed, kick, high) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fov = minDim * 0.95;

    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z -= dt * (speed * 1.15 + p.vz);
      p.vx *= Math.exp(-dt * 2.4);
      p.vy *= Math.exp(-dt * 2.4);
      p.vz *= Math.exp(-dt * 2.4);

      if (p.z < 0.35 || Math.abs(p.x) > 4.2 || Math.abs(p.y) > 4.2) {
        const angle = Math.random() * Math.PI * 2;
        const rad = 0.25 + Math.pow(Math.random(), 0.7) * 2.3;
        p.x = Math.cos(angle) * rad;
        p.y = Math.sin(angle) * rad;
        p.z = 11 + Math.random() * 4;
        p.vx = 0;
        p.vy = 0;
        p.vz = 0;
      }

      const scale = fov / (p.z + 0.6);
      const sx = cx + p.x * scale * 0.72;
      const sy = cy + p.y * scale * 0.56;
      if (sx < -20 || sx > this.width + 20 || sy < -20 || sy > this.height + 20) continue;

      const twinkle = 0.65 + 0.35 * Math.sin(this.time * 4.5 + p.twinkle);
      const depthAlpha = Math.min(1, (14 - p.z) / 10);
      const col = p.channel === 0 ? this.colors.primary : p.channel === 1 ? this.colors.secondary : this.colors.accent;
      const rad = Math.max(0.8, (p.size * (1.2 + kick * 0.5 + high * 0.45)) * (3.2 / (p.z + 1.2)));

      ctx.fillStyle = rgba(col, depthAlpha * twinkle * 0.78);
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawSpectrumHalo(ctx, cx, cy, minDim, spectrum, kick) {
    const baseR = minDim * (0.205 + kick * 0.02);
    const barCount = 56;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < barCount; i++) {
      const angle = (i / barCount) * Math.PI * 2 - Math.PI / 2 + this.time * 0.18;
      const binVal = spectrum ? spectrum[(i * 2) % 88] / 255 : 0.08 + 0.05 * Math.sin(this.time * 3 + i * 0.5);
      const len = 4 + binVal * (minDim * 0.085);
      const x1 = cx + Math.cos(angle) * baseR;
      const y1 = cy + Math.sin(angle) * baseR;
      const x2 = cx + Math.cos(angle) * (baseR + len);
      const y2 = cy + Math.sin(angle) * (baseR + len);
      const col = lerpRGB(this.colors.primary, this.colors.accent, i / barCount);
      ctx.strokeStyle = rgba(col, 0.25 + binVal * 0.65);
      ctx.lineWidth = Math.max(1.5, minDim * 0.004);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawDiscoBall(ctx, cx, cy, radius, kick, melody, high) {
    ctx.save();

    // Hanging chrome mount rod
    const rodGrad = ctx.createLinearGradient(cx - 2, 0, cx + 2, 0);
    rodGrad.addColorStop(0, 'rgba(90,95,110,0.4)');
    rodGrad.addColorStop(0.5, rgba(this.colors.primary, 0.72));
    rodGrad.addColorStop(1, 'rgba(60,65,80,0.3)');
    ctx.fillStyle = rodGrad;
    ctx.fillRect(cx - 1.5, 0, 3, Math.max(0, cy - radius + 4));

    // Soft ambient glow halo behind sphere
    const backGlow = ctx.createRadialGradient(cx, cy, radius * 0.6, cx, cy, radius * 1.9);
    backGlow.addColorStop(0, rgba(this.colors.primary, 0.26 + kick * 0.16));
    backGlow.addColorStop(0.5, rgba(this.colors.accent, 0.1 + melody * 0.12));
    backGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = backGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Dark metallic sphere base
    const baseGrad = ctx.createRadialGradient(cx - radius * 0.35, cy - radius * 0.38, radius * 0.08, cx, cy, radius);
    baseGrad.addColorStop(0, 'rgba(55,58,68,1)');
    baseGrad.addColorStop(0.75, 'rgba(18,20,26,1)');
    baseGrad.addColorStop(1, 'rgba(8,8,12,1)');
    ctx.fillStyle = baseGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    const sinY = Math.sin(this.ballAngleY);
    const cosY = Math.cos(this.ballAngleY);
    const sinX = Math.sin(this.ballAngleX);
    const cosX = Math.cos(this.ballAngleX);

    const light1 = [-0.55, -0.58, 0.6];
    const light2 = [0.65, -0.25, 0.72];

    const project = (lat, lon) => {
      const cl = Math.cos(lat);
      const x = cl * Math.sin(lon);
      const y = Math.sin(lat);
      const z = cl * Math.cos(lon);

      const x1 = x * cosY + z * sinY;
      const z1 = -x * sinY + z * cosY;
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;

      return { x: cx + x1 * radius, y: cy + y2 * radius, nx: x1, ny: y2, nz: z2 };
    };

    const glints = [];

    for (const f of this.discoFacets) {
      const center = project(f.latMid, f.lonMid);
      if (center.nz <= 0.02) continue;

      const p0 = project(f.lat0, f.lon0);
      const p1 = project(f.lat0, f.lon1);
      const p2 = project(f.lat1, f.lon1);
      const p3 = project(f.lat1, f.lon0);

      // Compute dual-light specular reflection for disco shimmer
      const dot1 = Math.max(0, center.nx * light1[0] + center.ny * light1[1] + center.nz * light1[2]);
      const dot2 = Math.max(0, center.nx * light2[0] + center.ny * light2[1] + center.nz * light2[2]);
      const shimmer = 0.5 + 0.5 * Math.sin(this.time * 5.2 + f.seed + this.ballAngleY * 3.0);
      const spec = Math.pow(dot1, 5) * 1.15 + Math.pow(dot2, 4) * (0.85 + high * 0.6) + shimmer * 0.14 * center.nz;

      let tileCol;
      if (f.tint === 0) tileCol = lerpRGB([70, 74, 88], this.colors.primary, 0.45 + spec * 0.55);
      else if (f.tint === 1) tileCol = lerpRGB([64, 70, 86], this.colors.accent, 0.35 + spec * 0.65);
      else if (f.tint === 2) tileCol = lerpRGB([58, 62, 74], this.colors.secondary, 0.35 + spec * 0.65);
      else tileCol = lerpRGB([110, 114, 128], [255, 250, 240], 0.3 + spec * 0.7);

      const brightness = 0.3 + center.nz * 0.42 + spec * 0.85 + kick * 0.16;
      const finalCol = [
        Math.min(255, tileCol[0] * brightness + spec * 120),
        Math.min(255, tileCol[1] * brightness + spec * 116),
        Math.min(255, tileCol[2] * brightness + spec * 110),
      ];

      ctx.fillStyle = rgba(finalCol, 0.96);
      ctx.strokeStyle = 'rgba(10, 10, 16, 0.55)';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (spec > 0.78 && glints.length < 10) {
        glints.push({ x: center.x, y: center.y, strength: Math.min(1, spec) });
      }
    }

    // Crisp rim highlight
    ctx.strokeStyle = rgba(this.colors.primary, 0.28 + kick * 0.22);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Starburst mirror sparkles
    ctx.globalCompositeOperation = 'lighter';
    for (const g of glints) {
      const s = 10 + g.strength * (18 + kick * 10 + high * 10);
      ctx.strokeStyle = `rgba(255, 252, 242, ${(g.strength * 0.72).toFixed(2)})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(g.x - s, g.y);
      ctx.lineTo(g.x + s, g.y);
      ctx.moveTo(g.x, g.y - s);
      ctx.lineTo(g.x, g.y + s);
      ctx.stroke();

      const flare = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, s * 0.55);
      flare.addColorStop(0, `rgba(255,255,255,${(g.strength * 0.75).toFixed(2)})`);
      flare.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = flare;
      ctx.beginPath();
      ctx.arc(g.x, g.y, s * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
