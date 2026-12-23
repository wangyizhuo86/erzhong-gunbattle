export class RangeAudio {
  constructor() {
    this.ac = null;
    this.master = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.noiseBuffer = null;
    this.enabled = true;
    this.musicTimer = null;
    this.step = 0;
    this.lastShot = 0;
  }

  init() {
    if (this.ac) { if (this.ac.state === "suspended") this.ac.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ac = new AC();
      this.master = this.ac.createGain(); this.master.gain.value = this.enabled ? 0.72 : 0; this.master.connect(this.ac.destination);
      this.sfxGain = this.ac.createGain(); this.sfxGain.gain.value = 0.7; this.sfxGain.connect(this.master);
      this.musicGain = this.ac.createGain(); this.musicGain.gain.value = 0.13; this.musicGain.connect(this.master);
      const len = this.ac.sampleRate * 1.2;
      this.noiseBuffer = this.ac.createBuffer(1, len, this.ac.sampleRate);
      const d = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (_) { this.ac = null; }
  }

  setEnabled(on) {
    this.enabled = !!on;
    if (!this.ac) return;
    const t = this.ac.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.linearRampToValueAtTime(on ? 0.72 : 0, t + 0.05);
  }

  tone(freq, dur, type = "sine", gain = 0.1, slide = 0, delay = 0, dest = null) {
    if (!this.ac || !this.enabled) return;
    const t = this.ac.currentTime + delay;
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(Math.max(20, freq), t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(22, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfxGain); o.start(t); o.stop(t + dur + 0.04);
  }

  noise(dur, gain, type = "bandpass", freq = 900, q = 0.8, delay = 0, rate = 1) {
    if (!this.ac || !this.enabled || !this.noiseBuffer) return;
    const t = this.ac.currentTime + delay;
    const src = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
    src.buffer = this.noiseBuffer; src.playbackRate.value = rate;
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    g.gain.setValueAtTime(Math.max(0.0002, gain), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxGain); src.start(t, Math.random() * 0.3); src.stop(t + dur + 0.02);
  }

  sfx(name, opts = {}) {
    if (!this.ac || !this.enabled) return;
    const now = performance.now();
    switch (name) {
      case "carbine":
        if (now - this.lastShot < 42) return;
        this.lastShot = now;
        this.noise(0.115, 0.27, "highpass", 620, 0.6, 0, 1.2);
        this.noise(0.038, 0.23, "bandpass", 1850, 1.1);
        this.tone(165, 0.12, "sawtooth", 0.14, -112);
        this.tone(68, 0.17, "sine", 0.19, -35);
        break;
      case "pistol":
        this.noise(0.14, 0.32, "highpass", 480, 0.7, 0, 1.08);
        this.noise(0.055, 0.27, "bandpass", 1450, 1.2);
        this.tone(205, 0.16, "square", 0.12, -145);
        this.tone(78, 0.2, "sine", 0.22, -45);
        break;
      case "hit":
        this.tone(960, 0.055, "triangle", 0.105);
        this.noise(0.035, 0.09, "highpass", 2200, 1.2);
        break;
      case "weak":
        this.tone(1260, 0.075, "sine", 0.12);
        this.tone(1680, 0.1, "sine", 0.095, 0, 0.035);
        break;
      case "kill":
        this.tone(520, 0.09, "triangle", 0.1); this.tone(780, 0.1, "triangle", 0.095, 0, 0.07); this.tone(1040, 0.18, "sine", 0.09, 0, 0.14);
        break;
      case "enemyFire":
        this.tone(opts.pitch || 280, 0.22, "sawtooth", 0.055, -100);
        this.noise(0.16, 0.045, "bandpass", 860, 2.0);
        break;
      case "enemyImpact":
        this.tone(180, 0.1, "square", 0.07, -80);
        this.noise(0.08, 0.08, "lowpass", 700, 0.7);
        break;
      case "hurt":
        this.tone(112, 0.26, "sawtooth", 0.17, -58);
        this.noise(0.18, 0.14, "lowpass", 480, 0.8);
        break;
      case "reload":
        this.tone(310, 0.065, "square", 0.07, -110, 0.06);
        this.noise(0.05, 0.07, "bandpass", 1400, 2.2, 0.08);
        this.tone(260, 0.08, "square", 0.075, 90, opts.duration ? opts.duration - 0.34 : 1.1);
        this.noise(0.06, 0.09, "bandpass", 1700, 2.0, opts.duration ? opts.duration - 0.31 : 1.13);
        break;
      case "empty":
        this.tone(190, 0.04, "square", 0.065, -40);
        this.noise(0.025, 0.045, "highpass", 1600, 1.0);
        break;
      case "switch":
        this.tone(420, 0.055, "triangle", 0.055, -150); this.noise(0.04, 0.05, "bandpass", 1300, 1.7, 0.06);
        break;
      case "step":
        this.noise(0.07, opts.sprint ? 0.045 : 0.032, "lowpass", opts.sprint ? 310 : 250, 0.7);
        break;
      case "jump":
        this.noise(0.12, 0.04, "lowpass", 420, 0.6);
        break;
      case "wave":
        [196, 294, 392].forEach((f, i) => this.tone(f, 0.36, "triangle", 0.105, 0, i * 0.12));
        this.noise(0.4, 0.035, "highpass", 1600, 0.7);
        break;
      case "victory":
        [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.44, "triangle", 0.12, 0, i * 0.13));
        break;
      case "death":
        this.tone(180, 0.5, "sawtooth", 0.13, -120); this.tone(82, 0.68, "sine", 0.16, -35, 0.12);
        break;
      case "ui":
        this.tone(600, 0.07, "sine", 0.06, 160); break;
    }
  }

  startMusic() {
    if (!this.ac || this.musicTimer) return;
    const bass = [73.42, 73.42, 87.31, 98.0, 73.42, 82.41, 65.41, 73.42];
    const notes = [293.66, 349.23, 440, 392, 293.66, 261.63, 329.63, 392, 440, 392, 349.23, 293.66, 261.63, 293.66, 329.63, 349.23];
    this.musicTimer = setInterval(() => {
      if (!this.enabled || !this.ac) return;
      const s = this.step++;
      this.tone(bass[s % bass.length], 0.36, "triangle", 0.12, 0, 0, this.musicGain);
      if (s % 2 === 0) this.tone(notes[(s / 2) % notes.length], 0.22, "sine", 0.075, 0, 0, this.musicGain);
      if (s % 8 === 0) this.noise(0.09, 0.018, "highpass", 1700, 0.8, 0);
      if (s % 4 === 2) this.noise(0.09, 0.025, "lowpass", 260, 0.8);
    }, 250);
  }

  stopMusic() { if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; } }
}
