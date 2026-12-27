// All sound is synthesised, once, into buffers: the crack of the break, the vessel's own short ring, and a tail of tinkles
// that thins out. Playing one is then a single voice, so a hundred breaks stay cheap. A running streak climbs a pentatonic
// scale. Many shards landing at once cross into one pouring layer whose level follows how fast they land.
window.Glass = (() => {
  const SR = 44100, TAU = Math.PI * 2, rnd = Math.random, buf = s => new Float32Array(Math.ceil(s * SR));
  // decaying sine, added in place
  const ping = (x, at, f, tau, a) => { const s = Math.floor(at * SR), n = Math.min(x.length - s, Math.floor(tau * 6 * SR)), w = TAU * f / SR, ph = rnd() * TAU; for (let i = 0; i < n; i++) x[s + i] += Math.sin(ph + w * i) * Math.exp(-i / (tau * SR)) * a * Math.min(1, i / 12); };
  // noise through a one-pole pair: hp and lp in Hz
  const burst = (x, at, len, tau, a, hp, lp) => { const s = Math.floor(at * SR), n = Math.min(x.length - s, Math.floor(len * SR)); let l = 0, h = 0; const kl = 1 - Math.exp(-TAU * lp / SR), kh = 1 - Math.exp(-TAU * hp / SR); for (let i = 0; i < n; i++) { l += (rnd() * 2 - 1 - l) * kl; h += (l - h) * kh; x[s + i] += (l - h) * Math.exp(-i / (tau * SR)) * a; } };
  const norm = (x, p) => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= p / m; const f = Math.min(x.length, 900); for (let i = 0; i < f; i++) x[x.length - 1 - i] *= i / f; return x; };
  // size 0 small .. 1 carboy .. 2 chandelier. Bigger is lower, longer, and has more bits
  function smash(size) {
    const len = .75 + size * .75, x = buf(len);
    burst(x, 0, .012, .0022, 2.6, 1800, 16000); burst(x, .001, .16, .020 + size * .022, 1.15, 2600, 12000); burst(x, .006, .4, .07 + size * .05, .34, 4200, 15000);
    for (let i = 0; i < 26 + size * 34; i++) burst(x, .003 + rnd() ** 1.8 * (.07 + size * .13), .006, .0011, .9 * rnd(), 2200, 14000); // the crunch: many tiny fractures
    const f0 = 1500 / (1 + size * .9) * (.94 + rnd() * .12); [1, 2.32, 4.25, 6.63].forEach((m, i) => ping(x, .001, f0 * m * (.99 + rnd() * .02), (.085 + size * .06) / (1 + i * .7), .42 / (1 + i * .6)));
    const n = 34 + size * 60; for (let i = 0; i < n; i++) { const t = .02 - Math.log(1 - rnd() * .97) * (.10 + size * .15), f = 2300 * 2 ** (rnd() * 2.1 - size * .25); if (t < len - .05) { const a = .34 * rnd() * Math.exp(-t / (.22 + size * .2)); ping(x, t, f, .012 + rnd() ** 2 * .07, a); ping(x, t, f * (1.5 + rnd()), .010 + rnd() * .02, a * .6); } }
    if (size > .5) { let ph = 0; for (let i = 0; i < SR * .32; i++) { ph += TAU * (52 + 110 * Math.exp(-i / 1500)) / SR; x[i] += Math.sin(ph) * Math.exp(-i / 4200) * .75 * size; } }
    return norm(x, .9);
  }
  const crack = () => { const x = buf(.22); burst(x, 0, .008, .0014, 2, 2600, 16000); for (let i = 0; i < 7; i++) burst(x, .002 + rnd() * .035, .004, .0008, 1.2 * rnd(), 3000, 15000); const f = 2100 + rnd() * 900; [1, 2.4, 4.1].forEach((m, i) => ping(x, 0, f * m, .035 / (1 + i * .6), .4 / (1 + i))); return norm(x, .7); };
  const tick = () => { const x = buf(.14), f = 2600 * 2 ** (rnd() * 1.5); burst(x, 0, .003, .0006, .7, 3000, 15000); [1, 1.83, 2.9].forEach((m, i) => ping(x, 0, f * m, .022 / (1 + i * .5), .6 / (1 + i))); return norm(x, .5); };
  const thud = () => { const x = buf(.2); let ph = 0; for (let i = 0; i < x.length; i++) { ph += TAU * (74 + 130 * Math.exp(-i / 520)) / SR; x[i] = Math.sin(ph) * Math.exp(-i / 1500); } burst(x, 0, .03, .005, .8, 300, 2600); ping(x, 0, 640, .02, .25); return norm(x, .8); };
  const pour = () => { const L = 2.4, x = buf(L); for (let i = 0; i < 1500; i++) { const t = rnd() * (L - .1), f = 2200 * 2 ** (rnd() * 1.9); ping(x, t, f, .006 + rnd() ** 2 * .03, .2 * rnd()); if (i % 3 === 0) burst(x, t, .004, .0009, .5 * rnd(), 2500, 14000); } return norm(x, .6); };
  return { SR, smash, crack, tick, thud, pour };
})();
window.Sound = (() => {
  let ac, out, bank = {}, noise, fire, fireF, muted = false, live = [], lastTick = 0, land = 0, pourG, last = {}; const VOL = .8;
  const SCALE = [0, 2, 4, 7, 9], note = n => 392 * 2 ** ((SCALE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12), jit = a => 1 + (Math.random() - .5) * a;
  function wake() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC({ latencyHint: 'interactive' }); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 9; lim.attack.value = .003; lim.release.value = .14; lim.knee.value = 8;
    out = ac.createGain(); out.gain.value = muted ? 0 : VOL; out.connect(lim); lim.connect(ac.destination);
    const ir = ac.createBuffer(2, ac.sampleRate * 1.7, ac.sampleRate); for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); let l = 0; for (let i = 0; i < x.length; i++) { l += ((Math.random() * 2 - 1) - l) * .55; x[i] = l * (1 - i / x.length) ** 4; } }
    const rev = ac.createConvolver(), wet = ac.createGain(); rev.buffer = ir; wet.gain.value = .20; out.connect(rev); rev.connect(wet); wet.connect(lim);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = ac.createBufferSource(); loop.buffer = bank.pour[0]; loop.loop = true; loop.loopEnd = 2.3; pourG = ac.createGain(); pourG.gain.value = 0; loop.connect(pourG); pourG.connect(out); loop.start();
    const wh = ac.createBufferSource(); fireF = ac.createBiquadFilter(); fire = ac.createGain(); wh.buffer = noise; wh.loop = true; fireF.type = 'bandpass'; fireF.Q.value = .7; fireF.frequency.value = 300; fire.gain.value = 0; wh.connect(fireF); fireF.connect(fire); fire.connect(out); wh.start();
  }
  // buffers need no permission, so they are ready before the first press
  const G = window.Glass, wrap = x => { const b = new AudioBuffer({ length: x.length, sampleRate: G.SR }); b.copyToChannel(x, 0); return b; }, many = (n, f) => Array.from({ length: n }, () => wrap(f()));
  if (window.AudioBuffer) bank = { small: many(7, () => G.smash(0)), big: many(3, () => G.smash(1)), huge: many(1, () => G.smash(2)), crack: many(5, G.crack), tick: many(12, G.tick), thud: many(4, G.thud), pour: many(1, G.pour) };
  function play(k, vol, rate = 1, pan = 0, at = 0) {
    if (!ac) return; const set = bank[k]; let i = Math.floor(Math.random() * set.length); if (set.length > 1 && i === last[k]) i = (i + 1) % set.length; last[k] = i;
    if (live.length > 26) { const q = live.shift(); q.g.gain.setTargetAtTime(0, ac.currentTime, .012); q.s.stop(ac.currentTime + .06); }
    const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner(), q = { s, g }; s.buffer = set[i]; s.playbackRate.value = rate; g.gain.value = vol; p.pan.value = pan; s.connect(g); g.connect(p); p.connect(out); s.start(ac.currentTime + at); live.push(q); s.onended = () => { const j = live.indexOf(q); if (j >= 0) live.splice(j, 1); };
  }
  let tones = 0;
  function tone(f, t, len, vol, pan = 0, type = 'sine', slide = 0) {
    if (!ac || tones > 44) return; const o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner(), s = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); if (slide) o.frequency.exponentialRampToValueAtTime(slide, s + len);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + .003); g.gain.exponentialRampToValueAtTime(.0001, s + len); p.pan.value = pan; o.connect(g); g.connect(p); p.connect(out); tones++; o.onended = () => tones--; o.start(s); o.stop(s + len + .02);
  }
  function hiss(t, len, vol, freq, q, type = 'bandpass', rise = .002) {
    if (!ac) return; const b = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), s = ac.currentTime + t; b.buffer = noise; b.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(.0001, s); g.gain.linearRampToValueAtTime(vol, s + rise); g.gain.exponentialRampToValueAtTime(.0001, s + len); b.connect(f); f.connect(g); g.connect(out); b.start(s, Math.random() * .6); b.stop(s + len + .02);
  }
  const chime = (f, t, len, v) => { for (const [m, a, l] of [[1, 1, 1], [2.32, .32, .55], [4.25, .14, .3]]) tone(f * m, t, len * l, v * a); };
  let sameT = 0, same = 0;
  return {
    wake, get muted() { return muted; }, get ready() { return !!bank.small; },
    mute(m) { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : VOL, ac.currentTime, .02); },
    hit(pan, hard) { play('thud', hard ? .75 : .5, jit(.12) * (hard ? .82 : 1), pan); },
    swish() { hiss(0, .12, .05, 700, 1.1, 'bandpass', .03); },
    crack(pan, big) { play('crack', big ? .6 : .42, jit(.2) * (big ? .7 : 1), pan); },
    // weight 0.7 a light flask .. 7 a jar. The struck note climbs the scale along a chain; heavier glass sits lower and rings longer
    smash(weight, combo, pan, blow) {
      if (!ac) return; const now = ac.currentTime; if (now - sameT < .03) same++; else same = 0; sameT = now; const k = 1 / (1 + same * .7), c = Math.min(14, combo - 1), up = 2 ** (c / 30), hard = Math.min(1, .55 + blow / 1600); // breaks in one frame share the room
      if (weight > 3) { play('big', k * hard, jit(.08) * up, pan); play('thud', .85 * k, .52, pan * .5); play('small', .4 * k, .8 * up, pan, .035); [0, 2].forEach((n, i) => chime(note(c + n - 5), .006 + i * .05, 1.5, .09 * k)); return; }
      const low = 1.12 - weight * .16; play('small', .82 * k * hard, jit(.10) * low * up * 1.04, pan); play('thud', .26 * k * hard, 1.05 * low, pan); chime(note(c + (weight > 1.05 ? 0 : 1)), .004, .5 + weight * .25, .062 * k);
    },
    // thick glass coming down whole: the floor's thump, and the vessel booming once
    thump(k, pan) { play('thud', .35 + .55 * k, .62, pan); play('crack', .30 * k, .62, pan); [1, 2.7].forEach((m, i) => tone(196 * jit(.06) * m, .002, .34 / (1 + i), .10 * k / (1 + i), pan)); },
    land(pan) { land++; const now = ac ? ac.currentTime : 0; if (now - lastTick < .035) return; lastTick = now; play('tick', .10 + Math.random() * .16, jit(.4), pan); },
    // called every frame
    frame(dt) { if (!ac) return; land *= Math.exp(-dt * 7); pourG.gain.setTargetAtTime(Math.min(.55, Math.max(0, land - 5) * .010), ac.currentTime, .04); },
    // the flame: a breath that follows the hand, and a snap as each rope lets go
    flame(speed) { if (!ac) return; const v = Math.min(1, speed / 2600); fire.gain.setTargetAtTime(v ? .05 + v * .22 : 0, ac.currentTime, v ? .03 : .09); fireF.frequency.setTargetAtTime(260 + v * 900, ac.currentTime, .04); },
    snap(n, pan) { play('crack', .20, 1.5 + n * .06, pan); hiss(0, .05, .16, 3200, .8); tone(150 + n * 14, 0, .11, .20, pan, 'triangle', 74); hiss(.01, .5, .05, 900, .6, 'bandpass', .03); },
    knock(v, pan, what) { const a = Math.min(1, v / 900); if (what === 'anvil') { play('thud', .7 * a + .2, .8, pan); for (const [m, g, l] of [[1, .10, .5], [2.76, .08, .35], [5.4, .05, .2]]) tone(612 * m * jit(.01), 0, l, g * (a + .3), pan); return; } if (what === 'glass') { for (const [m, g] of [[1, .07], [2.3, .04]]) tone(1750 * jit(.3) * m, 0, .12, g * (a + .25), pan); play('tick', .22 * a + .05, .8, pan); return; } play('thud', (what === 'peg' ? .42 : .30) * a + .05, what === 'peg' ? 1.5 : what === 'hammer' ? .7 : .85, pan); },
    draw(len, pan) { for (let i = 0; i < 9; i++) hiss(i * len / 10, .03, .05 + i * .006, 500 + i * 70, 5); },
    loose(pan) { play('thud', .4, 1.7, pan); tone(118, 0, .22, .16, pan, 'triangle', 92); hiss(.01, .28, .10, 2600, 1.2, 'bandpass', .02); },
    stuck(pan) { play('thud', .42, 1.9, pan); tone(240, .004, .16, .05, pan, 'triangle'); },
    fling(pan) { play('thud', .55, .9, pan); tone(92, 0, .34, .24, pan, 'sine', 215); tone(184, .01, .26, .06, pan, 'triangle', 420); },
    melt() { hiss(0, 1.9, .30, 180, .6, 'bandpass', .5); tone(55, 0, 1.9, .22, 0, 'sine', 80); hiss(.3, 1.4, .05, 1300, 1, 'bandpass', .4); },
    pick() { play('tick', .10, 1.2); },
    slide(len) { hiss(0, len * .75, .07, 1100, 1.6, 'bandpass', len * .3); play('tick', .08, .6); },
    // clunk, click, then the pane's own note
    set(n) { play('thud', .42, 1.25); play('tick', .30, .55, 0, .045); chime(note(n % 10), .07, 1.8, .10); chime(note(n % 10 + 2), .15, 1.4, .045); },
    no() { hiss(0, .16, .06, 500, .8); },
    seat() { play('thud', .45, 1.35); tone(330, 0, .09, .07, 0, 'triangle'); },
    dawn() { [-10, -5, -3, 0, 2, 4, 5, 7, 9, 10, 12, 14].forEach((k, i) => { chime(note(k), i * .20, 5, .085); tone(note(k) * 1.003, i * .20, 5, .04); }); },
  };
})();
