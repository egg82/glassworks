// Sound: each plate mode on screen is one bell partial. Everything is synthesised.
(function (root) {
'use strict';
root.createSound = function (g, ctxIn) {
  let ac = null, out, wet, dry, noise, surfGain, muted = false, rain = 0, live = [], nextTick = 0;
  // partial = plate ratio over the lowest mode, pulled to the nearest note of D minor pentatonic
  const BASE = 73.42, LOW = g.modes[0].f, SCALE = [0, 3, 5, 7, 10], R = Math.random;
  const note = f => { const st = 12 * Math.log2(f / LOW); let best = 0, bd = 99; for (let o = 0; o < 6; o++) for (const s of SCALE) { const d = Math.abs(o * 12 + s - st); if (d < bd) { bd = d; best = o * 12 + s; } } return BASE * Math.pow(2, best / 12); };
  const freq = g.modes.map(m => note(m.f));

  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    ac = ctxIn || new (root.AudioContext || root.webkitAudioContext)({ latencyHint: 'interactive' });
    out = ac.createGain(); out.gain.value = muted ? 0 : 0.8;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -17; comp.ratio.value = 5; comp.attack.value = 0.014; comp.release.value = 0.22; comp.knee.value = 12;
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -3; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08; lim.knee.value = 0;
    dry = ac.createGain(); wet = ac.createGain(); wet.gain.value = 0.34;
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; }
    const len = ac.sampleRate * 3 | 0, ir = ac.createBuffer(2, len, ac.sampleRate);      // a stone hall
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const t = i / ac.sampleRate; lp += ((R() * 2 - 1) - lp) * (0.10 + 0.5 * Math.exp(-t * 3)); d[i] = lp * Math.exp(-t * 1.9) * Math.min(1, t / 0.012); } }
    const conv = ac.createConvolver(); conv.buffer = ir; dry.connect(comp); dry.connect(wet); wet.connect(conv); conv.connect(comp); comp.connect(lim); lim.connect(out); out.connect(ac.destination);
    // the steady hiss of crust landing on the heap
    const surf = ac.createBufferSource(); surf.buffer = noise; surf.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3100; bp.Q.value = 0.6; surfGain = ac.createGain(); surfGain.gain.value = 0; surf.connect(bp); bp.connect(surfGain); surfGain.connect(dry); surf.start();
  }
  const env = (at, a, peak, dec) => { const n = ac.createGain(); n.gain.setValueAtTime(0, at); n.gain.linearRampToValueAtTime(peak, at + a); n.gain.setTargetAtTime(0, at + a, dec); return n; };
  function pan(x) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-0.7, Math.min(0.7, x)); return p; }
  function hiss(at, type, f, q, peak, dec, x, rate) { const s = ac.createBufferSource(); s.buffer = noise; s.playbackRate.value = rate || 1; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const n = env(at, 0.0015, peak, dec), p = pan(x || 0); s.connect(b); b.connect(n); n.connect(p); p.connect(dry); s.start(at, R() * 1.2); s.stop(at + dec * 7 + 0.05); }
  function tone(at, f, peak, a, dec, x, type, to) { const o = ac.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + 0.09); const n = env(at, a, peak, dec), p = pan(x || 0); o.connect(n); n.connect(p); p.connect(dry); o.start(at); o.stop(at + dec * 6 + 0.05); }

  function partial(at, m, amp, bright) {
    const f = freq[m.id] * (1 + (R() - 0.5) * 0.0012), dec = 2.1 / (1 + Math.sqrt(m.f / LOW) * 0.30), n = env(at, 0.003, amp, dec);
    // two near-equal tones, one swell apart: the same beat the rim shows
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), g2 = ac.createGain(); o1.frequency.value = f; o2.frequency.value = f + 1 / g.T.beat; g2.gain.value = 0.62; o1.connect(n); o2.connect(g2); g2.connect(n); n.connect(dry);
    const end = at + dec * 5; o1.start(at); o2.start(at); o1.stop(end); o2.stop(end); live.push({ n, end });
    if (bright > 0) tone(at, f * 2.003, amp * 0.22 * bright, 0.002, dec * 0.35, 0);
  }
  const choke = (q, t, k) => { q.n.gain.cancelScheduledValues(t); q.n.gain.setTargetAtTime(0, t, k); };
  function strike(e) {
    const t = ac.currentTime, x = e.x * 0.6, p = Math.min(1, 0.45 + e.power * 0.28), head = g.own.iron ? 2 : g.own.wood ? 1 : 0, v = 0.94 + R() * 0.12;
    live = live.filter(q => q.end > t);
    if (!e.good && e.wasRinging) { for (const q of live) choke(q, t, 0.09); live = []; }       // off the swell the plate chokes
    else if (live.length > 22) for (const q of live.splice(0, live.length - 22)) choke(q, t, 0.15);
    // contact
    if (head === 0) { hiss(t, 'lowpass', 520 * v, 0.8, 0.55 * p, 0.022, x); tone(t, 150 * v, 0.80 * p, 0.002, 0.055, x, 'sine', 62); }
    else if (head === 1) { hiss(t, 'bandpass', 980 * v, 1.6, 0.85 * p, 0.016, x); tone(t, 410 * v, 0.30 * p, 0.001, 0.028, x, 'triangle', 240); tone(t, 128 * v, 0.80 * p, 0.002, 0.06, x, 'sine', 58); }
    else { hiss(t, 'bandpass', 2300 * v, 1.1, 0.55 * p, 0.012, x); tone(t, 1180 * v, 0.10 * p, 0.001, 0.045, x, 'triangle'); tone(t, 112 * v, 0.85 * p, 0.002, 0.065, x, 'sine', 52); }
    if (e.ram) { tone(t, 74, 0.95, 0.003, 0.20, 0, 'sine', 36.7); hiss(t, 'lowpass', 240, 0.7, 0.8, 0.07, 0); }
    // body and tail
    const loud = (e.good ? 0.215 : 0.14) * p * (1 + 0.10 * e.stack);
    partial(t, g.modes[0], loud * 0.55, 0);
    for (const q of e.list) partial(t, q.m, loud * Math.pow(q.w, 0.6) * Math.pow(LOW / q.m.f, 0.16), 0.4 + 0.3 * head);
    if (e.count) crumble(e.count, x);
  }
  function crumble(n, x) {                                     // the crust letting go
    const t = ac.currentTime, k = Math.min(1, Math.log2(1 + n) / 9); hiss(t + 0.012, 'bandpass', 1500 - 700 * k, 0.7, 0.34 * k, 0.03 + 0.07 * k, x); hiss(t + 0.03, 'highpass', 3400, 0.5, 0.10 * k, 0.05 + 0.12 * k, x, 1.3);
    for (let i = 0, c = 3 + 10 * k | 0; i < c; i++) hiss(t + 0.02 + R() * 0.16, 'bandpass', 900 + R() * 2600, 6, 0.16 * (0.4 + R() * 0.6), 0.006 + R() * 0.010, x + (R() - 0.5) * 0.5);
  }
  function frame(landed, dt) {                                 // every frame, with how many flakes touched down
    if (!ac) return; rain += (landed / Math.max(dt, 0.004) - rain) * Math.min(1, dt * 14); const t = ac.currentTime;
    surfGain.gain.setTargetAtTime(Math.min(0.20, 0.0075 * Math.sqrt(rain)), t, 0.03);
    if (landed && t > nextTick) { nextTick = t + 0.035 + R() * 0.03; tone(t, [1174.7, 1396.9, 1568, 1760, 2093, 2349.3][R() * 6 | 0] * 1.5 * (1 + (R() - 0.5) * 0.02), 0.018 + 0.016 * R(), 0.001, 0.014 + R() * 0.016, (R() - 0.5) * 0.9, 'triangle'); }
  }
  function pick() { if (ac) { const t = ac.currentTime; hiss(t, 'bandpass', 1300, 3, 0.25, 0.012, 0); tone(t, g.own.iron ? 880 : 440, 0.07, 0.002, 0.07, 0, 'triangle'); } }
  function finale() { const t = ac.currentTime; [0, 1, 2, 4].forEach((k, i) => partial(t + i * 0.28, g.modes[k], 0.16, 0)); }
  function done() { const t = ac.currentTime; for (const m of g.modes) if (m.id % 2 === 0 || m.id < 8) partial(t + 0.15 + m.id * 0.085, m, 0.17 * Math.pow(LOW / m.f, 0.22), 0.6); tone(t, 73.4, 0.5, 0.02, 1.8, 0); tone(t, 36.7, 0.4, 0.05, 1.8, 0); }
  function draw() { hiss(ac.currentTime, 'bandpass', 420, 1.2, 0.035, 0.05, 0, 0.6); }
  return { start, strike, crumble, frame, pick, finale, done, draw, freq, mute(v) { muted = v; if (ac) out.gain.setTargetAtTime(v ? 0 : 0.8, ac.currentTime, 0.02); }, get on() { return !!ac; } };
};
})(globalThis);
