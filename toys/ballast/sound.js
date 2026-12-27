// All sound is synthesised here. Struck things share D minor pentatonic, so any pile of them stays in tune.
// Material is mostly how long it rings; size is mostly how low.
(function (root) {
'use strict';
const SCALE = [0, 3, 5, 7, 10], ROOT = 73.42; // D2
const note = i => ROOT * Math.pow(2, (SCALE[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5)) / 12);
// partials [ratio, level], ring seconds, noise level + band for the knock, scale step for a 10 kg thing
const MAT = {
  wood:    { p: [[1, 1], [2.6, .35], [4.3, .12]], ring: .13, n: .5, f: 900, step: 7 },
  piano:   { p: [[1, 1], [1.5, .8], [2, .7], [3, .5], [4.02, .3]], ring: 1.5, n: .6, f: 500, step: 9 },
  metal:   { p: [[1, 1], [2.32, .6], [4.25, .4], [6.6, .22]], ring: .5, n: .45, f: 1600, step: 9 },
  tin:     { p: [[1, .8], [2.7, .7], [5.1, .5]], ring: .22, n: .3, f: 3200, step: 12 },
  enamel:  { p: [[1, 1], [1.6, .5], [2.9, .4], [4.4, .2]], ring: .85, n: .3, f: 1200, step: 10 },
  bell:    { p: [[.5, .5], [1, 1], [1.2, .6], [2, .6], [2.76, .35], [5.4, .15]], ring: 2.6, n: .25, f: 1000, step: 11 },
  glass:   { p: [[1, .7], [2.4, .5], [5.3, .3]], ring: .24, n: .4, f: 2600, step: 11 },
  ceramic: { p: [[1, .9], [2.2, .5], [3.9, .3]], ring: .17, n: .35, f: 2000, step: 12 },
  rubber:  { p: [[1, 1], [1.9, .2]], ring: .09, n: .25, f: 350, step: 5, drop: .55 },
  cloth:   { p: [[1, .6]], ring: .07, n: .6, f: 260, step: 4, drop: .7 },
};
function create(Ctx, offline) {
  const ctx = offline || new Ctx({ latencyHint: 'interactive' }), A = { ctx, voices: 0, muted: false };
  const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const F = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || .7; if (to) b.connect(to); return b; };
  const out = G(.8), lim = ctx.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 7; lim.attack.value = .003; lim.release.value = .18; lim.connect(out); out.connect(ctx.destination);
  const bus = G(1, lim), len = ctx.sampleRate * 2, white = ctx.createBuffer(1, len, ctx.sampleRate); { const d = white.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; }
  const room = ctx.createConvolver(); { const n = ctx.sampleRate * 3.2 | 0, b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / n, k = .5 * Math.pow(1 - t, 2) + .04; l += ((Math.random() * 2 - 1) - l) * k; d[i] = l * Math.pow(1 - t, 2.6); } } room.buffer = b; } const wet = G(.5, lim); room.connect(wet);
  const noise = (t, dur) => { const s = ctx.createBufferSource(); s.buffer = white; s.loop = true; s.start(t, Math.random() * 1.8); s.stop(t + dur); return s; };
  const env = (g, t, peak, a, d) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0, t + a, d / 4); };
  const wob = (v, a) => v * (1 + (Math.random() - .5) * a);

  function struck(mat, kg, level, t, dest, bright) {
    const M = MAT[mat] || MAT.wood, step = Math.round(M.step - Math.log2(kg / 10) * 1.35 + (Math.random() * 3 - 1.5)), f = note(step) * wob(1, .012), punch = M.ring < .3 ? 2.6 : 1, ring = M.ring * (.8 + .16 * Math.log2(1 + kg / 10));
    const n = noise(t, .09), nf = F('bandpass', M.f * wob(1, .4), .8), ng = G(0, dest); n.connect(nf); nf.connect(ng); env(ng, t, level * M.n * punch, .001, .05);
    for (const [r, a] of M.p) { const fr = f * r * wob(1, .006); if (fr > 9000) continue; const o = ctx.createOscillator(), g = G(0, dest), d = ring / Math.pow(r < 1 ? 1 : r, .75); o.frequency.setValueAtTime(fr * (M.drop ? 1.7 : 1), t); if (M.drop) o.frequency.exponentialRampToValueAtTime(fr, t + .05); env(g, t, level * a * .34 * punch * (r > 1 ? bright : 1), .0015, d * 1.6); o.connect(g); o.start(t); o.stop(t + d * 2.4 + .05); }
    if (kg > 45) { const o = ctx.createOscillator(), g = G(0, dest); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + .12); env(g, t, level * Math.min(.9, .25 * Math.log10(kg)), .002, .22); o.connect(g); o.start(t); o.stop(t + .45); }
  }
  // many small hits at once turn into one rumbling layer instead of a hundred copies
  const recent = []; let heapG, heapF; { const s = ctx.createBufferSource(); s.buffer = white; s.loop = true; heapF = F('lowpass', 420, .6); heapG = G(0, bus); s.connect(heapF); heapF.connect(heapG); s.start(); }
  A.hit = e => {
    const t = ctx.currentTime; while (recent.length && t - recent[0] > .22) recent.shift(); recent.push(t); const crowd = recent.length, l = Math.min(1, Math.pow(e.v / 20, 1.3)) * Math.min(1.25, .45 + .2 * Math.log10(e.kg));
    heapG.gain.cancelScheduledValues(t); heapG.gain.setTargetAtTime(Math.min(.5, .035 * crowd * (.5 + l)), t, .012); heapG.gain.setTargetAtTime(0, t + .07, .11); heapF.frequency.setTargetAtTime(260 + 60 * crowd, t, .03);
    if (crowd > 7 && l < .5) return; const p = ctx.createStereoPanner(); p.pan.value = Math.max(-.8, Math.min(.8, e.x / 11)); p.connect(bus); p.connect(send); struck(e.mat, e.kg, l * .62 / Math.sqrt(1 + crowd * .22), t, p, .3 + .7 * l);
  };
  const send = G(.14, room);
  A.grab = e => { const t = ctx.currentTime; struck(e.mat, Math.max(4, e.kg * .6), .16, t, bus, .35); const n = noise(t, .12), f = F('bandpass', 700, 1.2), g = G(0, bus); n.connect(f); f.connect(g); env(g, t, .16, .004, .07); };
  A.throw = e => { // air: higher and shorter for light things, a low heave for heavy ones
    const t = ctx.currentTime, big = Math.min(1, Math.log10(e.kg + 1) / 3.2), d = .28 + .4 * big, n = noise(t, d + .1), f = F('bandpass', 400, 1.1), g = G(0, bus), hi = (2300 - 1700 * big) * (.6 + e.v / 60); f.frequency.setValueAtTime(hi * .35, t); f.frequency.exponentialRampToValueAtTime(hi, t + d * .3); f.frequency.exponentialRampToValueAtTime(hi * .3, t + d); n.connect(f); f.connect(g); g.connect(send); env(g, t, Math.min(.5, .12 + e.v / 95), d * .22, d * .8);
  };
  A.crash = e => { // far below: fainter and duller with height, nothing at all among the stars
    const up = Math.min(1, e.alt), lv = Math.pow(1 - up, 1.5) * Math.min(1.3, .4 + .27 * Math.log10(e.kg)); if (lv < .02) return; const t = ctx.currentTime, lp = F('lowpass', 1500 * Math.pow(1 - up, 1.4) + 170, .5), a = G(.55, bus), b = G(1.1, room); lp.connect(a); lp.connect(b);
    const n = noise(t, .9), g = G(0, lp); n.connect(g); env(g, t, .42 * lv, .006, .4); struck(e.mat, e.kg * 1.6, .8 * lv, t, lp, 1); for (let i = 0; i < 4; i++) struck(e.mat, Math.max(4, e.kg * (.15 + Math.random() * .3)), .32 * lv * Math.random(), t + .05 + Math.random() * .42, lp, 1);
  };
  A.tug = e => { const t = ctx.currentTime, f = note(3 + e.streak); for (const [r, a, d] of [[1, .5, .5], [2.76, .34, .3], [5.4, .22, .16], [8.9, .1, .08]]) { const o = ctx.createOscillator(), g = G(0, bus); o.type = 'triangle'; o.frequency.value = f * r; env(g, t, a * .5, .001, d * 1.6); o.connect(g); g.connect(send); o.start(t); o.stop(t + d * 2.5); } const o = ctx.createOscillator(), lp = F('lowpass', 380, 5), g = G(0, bus); o.type = 'sawtooth'; o.frequency.setValueAtTime(58 + 7 * e.streak, t); o.frequency.linearRampToValueAtTime(76 + 9 * e.streak, t + .28); lp.frequency.linearRampToValueAtTime(760, t + .2); env(g, t, .22, .02, .4); o.connect(lp); lp.connect(g); o.start(t); o.stop(t + .7); A.hit({ mat: 'metal', kg: 60, v: 9, x: e.x }); };
  A.snap = e => {
    const t = ctx.currentTime, n = noise(t, .6), f = F('lowpass', 5200, .6), g = G(0, bus); f.frequency.exponentialRampToValueAtTime(260, t + .4); n.connect(f); f.connect(g); g.connect(send); env(g, t, .85, .001, .34); const o = ctx.createOscillator(), og = G(0, bus); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(34, t + .5); env(og, t, .95, .002, .7); o.connect(og); o.start(t); o.stop(t + 1.3);
    for (let i = 0; i < 16; i++) { const at = t + .06 + Math.pow(i / 16, 1.4) * 1.5; struck('metal', 14 + i * 9, .30 * (1 - i / 17), at, send2, .7); } if (e.i < 3) [5, 7, 9, 10].forEach((s, i) => soft(note(s + e.i), t + .35 + i * .09, .10, 3.2));
  };
  const send2 = G(1, bus); send2.connect(send);
  function soft(f, t, lv, d) { for (const [r, a] of [[1, 1], [2, .3], [3.01, .1]]) { const o = ctx.createOscillator(), g = G(0, bus); o.frequency.value = f * r; env(g, t, lv * a, .012, d / r); o.connect(g); g.connect(sendBig); o.start(t); o.stop(t + d * 1.8); } }
  const sendBig = G(.9, room);
  A.taut = () => { const t = ctx.currentTime, o = ctx.createOscillator(), lp = F('lowpass', 260, 7), g = G(0, bus); o.type = 'sawtooth'; o.frequency.setValueAtTime(41, t); o.frequency.linearRampToValueAtTime(57, t + .8); lp.frequency.linearRampToValueAtTime(620, t + .7); env(g, t, .28, .15, 1.0); o.connect(lp); lp.connect(g); g.connect(send); o.start(t); o.stop(t + 1.8); };
  A.stomp = () => { const t = ctx.currentTime, o = ctx.createOscillator(), g = G(0, bus); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(30, t + .3); env(g, t, .95, .003, .5); o.connect(g); o.start(t); o.stop(t + .9); const n = noise(t, .5), f = F('lowpass', 500), ng = G(0, bus); n.connect(f); f.connect(ng); env(ng, t, .5, .004, .3); };
  A.spring = () => { const t = ctx.currentTime, o = ctx.createOscillator(), v = ctx.createOscillator(), vg = G(38), g = G(0, bus), b = note(6 + (Math.random() * 4 | 0)); o.type = 'triangle'; o.frequency.setValueAtTime(b, t); o.frequency.exponentialRampToValueAtTime(b * 2.1, t + .28); v.frequency.setValueAtTime(34, t); v.frequency.linearRampToValueAtTime(15, t + .35); v.connect(vg); vg.connect(o.frequency); env(g, t, .22, .004, .42); o.connect(g); g.connect(send); o.start(t); v.start(t); o.stop(t + .7); v.stop(t + .7); };
  A.toggle = e => { const t = ctx.currentTime; soft(note(e.on ? 12 : 10), t, .10, .5); soft(note(e.on ? 14 : 8), t + .07, .10, .7); };
  A.gone = () => {};

  // beds: city rumble and wind that thin out with height, and one held chord per band of sky
  const bed = (type, f, q) => { const s = ctx.createBufferSource(); s.buffer = white; s.loop = true; const b = F(type, f, q), g = G(0, bus); s.connect(b); b.connect(g); s.start(0, Math.random()); return { b, g }; };
  const city = bed('lowpass', 130, .8), wind = bed('bandpass', 480, 1.4), scrape = bed('bandpass', 850, 1.6);
  const pads = [[0, 3, 5], [5, 8, 10, 12], [10, 13, 16, 19]].map((ns, k) => { const g = G(0, bus), lp = F('lowpass', [420, 900, 1700][k], .4, g); g.connect(G(.5, room)); for (const s of ns) for (const d of [-1, 1]) { const o = ctx.createOscillator(); o.type = k ? 'triangle' : 'sawtooth'; o.frequency.value = note(s); o.detune.value = d * (5 + s * .3); o.connect(G(.10 / Math.sqrt(ns.length), lp)); o.start(); } return g; });
  const bump = (x, a, b, c, d) => Math.max(0, Math.min(1, (x - a) / (b - a), (d - x) / (d - c)));
  A.frame = S => {
    const t = ctx.currentTime, a = S.alt, hush = S.ending ? Math.max(0, 1 - S.ending / 1.2) : 1, sway = .7 + .3 * Math.sin(t * .37) * Math.sin(t * .83 + 1), set = (p, v, k) => p.setTargetAtTime(v, t, k);
    set(city.g.gain, .34 * bump(a, -1, -.9, .2, .46) * hush, .4); set(wind.g.gain, (.030 + .11 * bump(a, .3, .5, .7, 1.1)) * sway * hush, .4); set(wind.b.frequency, 380 + 420 * sway * (.6 + a), .5); set(scrape.g.gain, S.grabs.length ? .13 * S.scrape : 0, .03);
    set(pads[0].gain, .34 * bump(a, -1, -.9, .34, .46) * hush, .8); set(pads[1].gain, .42 * bump(a, .38, .47, .7, .84) * hush, .5); set(pads[2].gain, S.ending ? .5 * bump(S.ending, 2.5, 6, 11, 14) : .34 * bump(a, .74, .86, 3, 4), .8);
  };
  A.end = () => { const t = ctx.currentTime + 2.6; [10, 12, 14, 15, 17, 14, 19, 17, 20, 22, 19, 24].forEach((s, i) => soft(note(s), t + i * .52 + Math.random() * .06, .13, 3.4)); };
  A.mute = m => { A.muted = m; out.gain.setTargetAtTime(m ? 0 : .8, ctx.currentTime, .02); };
  A.events = list => { let hits = 0; for (const e of list) { if (e.type === 'hit' && ++hits > 5) continue; if (typeof A[e.type] === 'function' && !['events', 'frame', 'mute'].includes(e.type)) A[e.type](e); } };
  return A;
}
root.BallastSound = { create };
})(typeof globalThis !== 'undefined' ? globalThis : this);
