export class Sfx {
  constructor() {
    this.ctx = null;
    this.on = true;
    this.master = null;
    this.gallopT = 0;
    this.last = new Map();
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 0.5;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggle() {
    this.on = !this.on;
    return this.on;
  }

  ok(key, gap = 0.05) {
    if (!this.on || !this.ctx) return false;
    const now = this.ctx.currentTime;
    if (now - (this.last.get(key) || 0) < gap) return false;
    this.last.set(key, now);
    return true;
  }

  tone(freq, dur, type = 'sine', vol = 0.3, slide = 0, delay = 0) {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noiseBurst(dur, freq, vol = 0.3, q = 1) {
    const c = this.ctx;
    const t = c.currentTime;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
    s.stop(t + dur + 0.02);
  }

  play(name) {
    if (!this.ok(name, 0.06)) return;
    switch (name) {
      case 'jump': this.tone(300, 0.18, 'triangle', 0.25, 380); break;
      case 'land': this.noiseBurst(0.12, 300, 0.3); break;
      case 'lane': this.noiseBurst(0.09, 1800, 0.12, 0.8); break;
      case 'thud': this.noiseBurst(0.22, 160, 0.5, 0.7); this.tone(90, 0.2, 'sine', 0.3, -40); break;
      case 'whoosh': case 'super': this.noiseBurst(0.3, 1200, 0.22, 0.5); this.tone(400, 0.3, 'triangle', 0.18, 600); break;
      case 'clean': this.tone(700, 0.1, 'triangle', 0.2); this.tone(1050, 0.16, 'triangle', 0.2, 0, 0.08); this.noiseBurst(0.1, 500, 0.15); break;
      case 'trip': this.tone(220, 0.22, 'square', 0.18, -110); this.noiseBurst(0.1, 800, 0.2); break;
      case 'bump': this.tone(120, 0.16, 'sawtooth', 0.2, -60); this.noiseBurst(0.1, 200, 0.3); break;
      case 'smash': this.noiseBurst(0.25, 1400, 0.35, 0.6); this.tone(180, 0.15, 'square', 0.15, -80); break;
      case 'splash': this.noiseBurst(0.22, 2400, 0.22, 0.5); break;
      case 'boost': this.tone(500, 0.3, 'triangle', 0.2, 700); break;
      case 'beep': this.tone(520, 0.16, 'square', 0.18); break;
      case 'go': this.tone(780, 0.4, 'square', 0.2); break;
      case 'lap': this.tone(660, 0.1, 'triangle', 0.22); this.tone(880, 0.14, 'triangle', 0.22, 0, 0.1); break;
      case 'finish':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.25, 0, i * 0.11));
        break;
      case 'ribbon':
        [660, 784, 988, 1319].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.22, 0, i * 0.09));
        break;
      case 'menu': this.tone(600, 0.06, 'triangle', 0.14); break;
      case 'select': this.tone(800, 0.1, 'triangle', 0.2); this.tone(1100, 0.1, 'triangle', 0.18, 0, 0.07); break;
      default: break;
    }
  }

  // tętent: 4-taktowy, tempo z prędkości (m/s, ~9 = bieg bazowy)
  gallop(h, dt) {
    if (!this.on || !this.ctx || h.airborne || h.speed < 2 || (h.state && h.state !== 'run')) return;
    h.gallopT = (h.gallopT || 0) - dt;
    if (h.gallopT > 0) return;
    h.gallopT = Math.max(0.08, 0.22 - (h.speed / 9) * 0.07);
    h.gallopBeat = ((h.gallopBeat || 0) + 1) % 4;
    const c = this.ctx;
    const t = c.currentTime;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = h.surface === 'ice' ? 2500 : h.surface === 'mud' ? 400 : h.surface === 'water' ? 1500 : 900;
    const g = c.createGain();
    const acc = h.gallopBeat === 0 ? 1.4 : 1;
    g.gain.setValueAtTime((h.slot >= 0 ? 0.1 : 0.04) * acc, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
    s.stop(t + 0.09);
  }
}
