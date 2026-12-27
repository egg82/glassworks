// Everything is synthesised. The signature is the chirp of lake ice: high notes travel through a plate
// faster than low ones, so a far crack arrives as a fast fall in pitch, f ~ 1 / (time)^2.
window.IceSound = class {
  constructor(ctx) { this.live = 0; this.muted = false; this.lastWake = -9; this.step = 0; this.recent = []; if (ctx) this.setup(ctx); }
  wake() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (AC) this.setup(new AC({ latencyHint: 'interactive' }));
  }
  setup(ac) {
    this.ac = ac;
    this.out = ac.createGain(); this.out.gain.value = this.muted ? 0 : 0.8;
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -15; lim.ratio.value = 9; lim.knee.value = 8; lim.attack.value = 0.002; lim.release.value = 0.18;
    this.dry = ac.createGain(); this.dry.connect(lim); lim.connect(this.out); this.out.connect(ac.destination);
    const len = ac.sampleRate * 3.2, ir = ac.createBuffer(2, len, ac.sampleRate); // a wide valley: late, dark, long
    for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const u = i / len, k = 0.5 * Math.pow(1 - u, 2) + 0.03; lp += ((Math.random() * 2 - 1) - lp) * k; x[i] = lp * Math.pow(1 - u, 3.2) * Math.min(1, i / 900); } }
    const rev = ac.createConvolver(); rev.buffer = ir; this.wet = ac.createGain(); this.wet.gain.value = 0.55; this.wet.connect(rev); rev.connect(lim);
    this.noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // the river under it all
    const b = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
    b.buffer = this.noise; b.loop = true; f.type = 'lowpass'; f.frequency.value = 210; g.gain.value = 0.03; l.frequency.value = 0.07; lg.gain.value = 0.012; l.connect(lg); lg.connect(g.gain); b.connect(f); f.connect(g); g.connect(this.dry); b.start(); l.start();
    // blade on ice, opened while dragging
    const s = ac.createBufferSource(), sf = this.scrF = ac.createBiquadFilter(); this.scr = ac.createGain(); s.buffer = this.noise; s.loop = true; sf.type = 'bandpass'; sf.Q.value = 1.4; sf.frequency.value = 3200; this.scr.gain.value = 0; s.connect(sf); sf.connect(this.scr); this.scr.connect(this.dry); s.start();
  }
  mute(m) { this.muted = m; if (this.ac) this.out.gain.setTargetAtTime(m ? 0 : 0.8, this.ac.currentTime, 0.02); }
  note(n) { const S = [0, 2, 3, 7, 9]; return 146.83 * 2 ** ((S[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12); } // D minor, five notes
  route(pan, wet) { const p = this.ac.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, pan)); p.connect(this.dry); if (wet) { const w = this.ac.createGain(); w.gain.value = wet; p.connect(w); w.connect(this.wet); } return p; }
  osc(at, len, vol, freq, pan, wet, type = 'sine', att = 0.002) { // freq: number or array curve
    if (!this.ac || this.live > 64) return; const ac = this.ac, o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
    o.type = type; if (freq.length) o.frequency.setValueCurveAtTime(freq, t, len); else o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(this.route(pan, wet)); this.live++; o.onended = () => this.live--; o.start(t); o.stop(t + len + 0.02);
  }
  hiss(at, len, vol, type, f0, f1, q, pan, wet) {
    if (!this.ac || this.live > 64) return; const ac = this.ac, b = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + at;
    b.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); b.connect(f); f.connect(g); g.connect(this.route(pan, wet)); this.live++; b.onended = () => this.live--; b.start(t, Math.random() * 1.5); b.stop(t + len + 0.02);
  }
  chirp(at, size, vol, pan, low) { // size 0..1: longer cracks fall further and slower
    const N = 48, len = 0.16 + size * 0.5, tau = 0.018 + size * 0.05, f0 = (5200 + 2600 * Math.random()) * (1 - size * 0.25), c = new Float32Array(N), c2 = new Float32Array(N);
    for (let i = 0; i < N; i++) { const t = i / (N - 1) * len, f = low + (f0 - low) / (1 + t / tau) ** 2; c[i] = f; c2[i] = f * 1.507; }
    this.osc(at, len, vol, c, pan, 0.8); this.osc(at + 0.004, len * 0.6, vol * 0.28, c2, pan, 0.5);
    return len;
  }
  scrape(v, q) { if (!this.ac) return; const t = this.ac.currentTime; this.scr.gain.setTargetAtTime(Math.min(0.16, v * 0.0022), t, 0.018); this.scrF.frequency.setTargetAtTime(2300 + q * 2600 + Math.min(1800, v * 14), t, 0.03); }
  press(pan) { const j = 0.9 + Math.random() * 0.2; this.hiss(0, 0.022, 0.30, 'highpass', 3800 * j, 3000, 0.7, pan, 0.1); this.osc(0, 0.055, 0.16, 1850 * j, pan, 0.15); this.osc(0, 0.07, 0.22, 210 * j, pan, 0, 'triangle'); }
  strike(len, q, pan) {
    const s = Math.min(1, len / 90), j = 0.94 + Math.random() * 0.12, now = this.ac ? this.ac.currentTime : 0;
    this.recent = this.recent.filter(t => now - t < 0.5); const crowd = 1 / (1 + this.recent.length * 0.45); this.recent.push(now);
    this.hiss(0, 0.014, 0.6 * crowd, 'highpass', 5200 * j, 4200, 0.6, pan, 0.4); // tick
    this.osc(0, 0.13 + s * 0.12, 0.42 * crowd * (0.4 + s), [130 * j, 78, 58, 50], pan, 0.2); // weight
    const low = this.note(9 - Math.round(s * 7)) * j ** 0.1, L = this.chirp(0.006, s, 0.30 * crowd * (0.55 + 0.45 * q), pan, low);
    if (s > 0.25) { this.chirp(0.085 + s * 0.06, s * 0.8, 0.12 * crowd, -pan * 0.7, low); this.chirp(0.19 + s * 0.1, s * 0.65, 0.055 * crowd, pan * 0.5, low); }
    const n = Math.min(12, 3 + (s * 14 | 0)); for (let i = 0; i < n; i++) this.hiss(0.01 + L * Math.pow(i / n, 1.4) * 0.8, 0.012 + Math.random() * 0.012, 0.13 * (1 - i / n * 0.7) * crowd, 'bandpass', 3000 + Math.random() * 4500, 2600, 3, pan + (Math.random() - 0.5) * 0.5, 0.15);
  }
  fork(at, len, pan) { const s = Math.min(1, len / 80); if (len < 6) return; this.chirp(at, s * 0.6, 0.075, pan, this.note(12 - Math.round(s * 5))); this.hiss(at, 0.01, 0.12, 'highpass', 6000, 5000, 0.7, pan, 0.2); }
  tap(big, pan) { this.hiss(0, 0.03, big ? 0.6 : 0.42, 'highpass', 4200, 2600, 0.7, pan, 0.3); this.osc(0, big ? 0.24 : 0.1, big ? 0.5 : 0.3, big ? [170, 80, 55, 46] : [260, 170, 130], pan, 0.15); this.chirp(0.004, big ? 0.3 : 0.05, big ? 0.18 : 0.11, pan, this.note(big ? 7 : 12)); }
  free(n, pan) {
    const s = Math.min(1, n / 80), f = this.note(6 - Math.round(s * 6)), d = 0.02;
    if (n < 5) { this.osc(d, 0.14, 0.10, this.note(13 + (Math.random() * 5 | 0)) * 1.01, pan, 0.4); this.osc(d, 0.06, 0.05, this.note(15) * 2.76, pan, 0.2); return; }
    for (const [m, a, l] of [[1, 0.30, 0.42], [2.31, 0.14, 0.2], [3.9, 0.07, 0.11]]) this.osc(d, l * (0.7 + s), a * (0.5 + 0.5 * s), f * m, pan, 0.35); // knock
    this.hiss(d + 0.05, 0.5 + s * 1.3, 0.10 + 0.24 * s, 'lowpass', 900, 160, 0.8, pan, 0.3); // water closes over the gap
    if (n >= 14) { this.osc(d, 0.9 + s * 1.3, 0.20 + 0.32 * s, [92, 70, 58, 50, 44, 41], pan * 0.4, 0.6, 'sine', 0.03); this.osc(d + 0.08, 0.8 + s, 0.045 + 0.05 * s, [184, 150, 139, 118, 110], pan * 0.4, 0.7, 'sawtooth', 0.12); } // groan
  }
  bell(pan) { const now = this.ac ? this.ac.currentTime : 0; this.step = now - this.lastWake < 1.2 ? Math.min(14, this.step + 1) : 0; this.lastWake = now; const f = this.note(10 + this.step); for (const [m, a, l] of [[1, 0.13, 1.9], [2.004, 0.05, 1.2], [3.01, 0.022, 0.6], [5.4, 0.012, 0.25]]) this.osc(0, l, a, f * m, pan, 0.9, 'sine', 0.012); }
  buy() { this.press(0); [5, 7, 10].forEach((n, i) => this.osc(0.03 + i * 0.06, 0.9, 0.11, this.note(n), 0, 0.7, 'triangle')); }
  swell() { this.hiss(0, 1.3, 0.22, 'lowpass', 200, 700, 0.7, 0, 0.5); this.osc(0, 1.1, 0.24, [48, 66, 60, 44], 0, 0.3, 'sine', 0.15); }
  freeze() { this.hiss(0, 2.4, 0.05, 'highpass', 5200, 8200, 0.7, 0, 0.6); for (let i = 0; i < 26; i++) { const u = i / 26; this.osc(u * 2.3 + Math.random() * 0.06, 0.16, 0.035 * (1 - u * 0.5), this.note(18 + (Math.random() * 7 | 0)), Math.random() * 1.6 - 0.8, 0.8); } this.chirp(2.45, 0.8, 0.12, 0, this.note(2)); }
  breakup() { this.hiss(0, 2.6, 0.30, 'lowpass', 260, 900, 0.6, 0, 0.5); this.osc(0, 2.6, 0.34, [44, 52, 60, 48, 40], 0, 0.4, 'sine', 0.3); for (let i = 0; i < 9; i++) this.chirp(i * 0.17 + Math.random() * 0.06, 0.2 + Math.random() * 0.4, 0.09, Math.random() * 1.6 - 0.8, this.note(3 + i)); }
  dawn() { [0, 3, 5, 7, 10, 12, 13, 15, 17, 20].forEach((n, i) => { this.osc(0.6 + i * 0.42, 6, 0.085, this.note(n), Math.sin(i * 2) * 0.6, 0.9, 'sine', 0.25); this.osc(0.6 + i * 0.42, 5, 0.04, this.note(n) * 1.004, -Math.sin(i * 2) * 0.6, 0.9, 'triangle', 0.4); }); }
};
