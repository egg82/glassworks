// Verdigris rules: plate modes, crust, strikes, upgrades. No drawing, no sound. Runs in node and the browser.
(function (root) {
'use strict';

// ---------- free-edge circular plate modes: w = J_n(kr) + c I_n(kr) ----------
const NU = 0.33, MAXF = 185, PROFILE = 256;

function bessel(n, x, sign) {            // sign -1: J_n, +1: I_n
  let term = 1; const h = x / 2;
  for (let i = 1; i <= n; i++) term *= h / i;
  let sum = term;
  for (let m = 1; m < 70; m++) { term *= sign * h * h / (m * (m + n)); sum += term; if (Math.abs(term) < 1e-17) break; }
  return sum;
}
function dBessel(n, x, sign) {
  return n === 0 ? sign * bessel(1, x, sign) : bessel(n - 1, x, sign) - n / x * bessel(n, x, sign);
}
// bending moment and edge shear at r = 1; both must vanish on a free edge
function edge(n, k, sign) {
  const w = bessel(n, k, sign), d = k * dBessel(n, k, sign), lap = sign * k * k * w;
  const moment = lap - (1 - NU) * (d - n * n * w);
  const shear = sign * k * k * d - (1 - NU) * n * n * (d - w);
  return [moment, shear];
}
function det(n, k) { const a = edge(n, k, -1), b = edge(n, k, 1); return (a[0] * b[1] - a[1] * b[0]) * Math.exp(-k); }

function makeModes() {
  const modes = [];
  for (let n = 0; n <= 12; n++) {
    let prev = det(n, 1.5), s = n < 2 ? 1 : 0;
    for (let k = 1.52; k * k < MAXF; k += 0.02) {
      const cur = det(n, k);
      if (prev * cur < 0) {
        let lo = k - 0.02, hi = k, flo = prev;
        for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2, f = det(n, mid); if (f * flo > 0) { lo = mid; flo = f; } else hi = mid; }
        const kk = (lo + hi) / 2, a = edge(n, kk, -1), b = edge(n, kk, 1), c = -a[0] / b[0];
        const prof = new Float32Array(PROFILE); let norm = 0;
        for (let i = 0; i < PROFILE; i++) {
          const r = i / (PROFILE - 1);
          prof[i] = bessel(n, kk * r, -1) + c * bessel(n, kk * r, 1);
          norm += prof[i] * prof[i] * r * 2 / (PROFILE - 1);
        }
        for (let i = 0; i < PROFILE; i++) prof[i] /= Math.sqrt(norm);
        modes.push({ n, s, f: kk * kk, prof });
        s++;
      }
      prev = cur;
    }
  }
  modes.sort((a, b) => a.f - b.f);
  modes.forEach((m, i) => { m.id = i; });
  return modes;
}
function radial(mode, r) {
  const x = Math.min(0.9999, Math.max(0, r)) * (PROFILE - 1), i = x | 0;
  return mode.prof[i] + (mode.prof[i + 1] - mode.prof[i]) * (x - i);
}

// ---------- helpers ----------
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hash2(x, y) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function fbm(x, y) { return vnoise(x, y) * 0.55 + vnoise(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + vnoise(x * 4.3 + 1, y * 4.3 + 9) * 0.15; }

// ---------- tuning ----------
const T = {
  beat: 1.15,                      // seconds between swells
  swellWindow: 0.21,               // half width of "in time"
  swellBeats: 4,                   // how many swells before the stack fades
  fullHold: 0.712,                  // seconds to a full draw
  swing: 0.05,                     // release to contact
  gap: 0.17,                       // least time between contacts
  reach: [34, 92, 180],            // highest plate frequency a full draw excites: felt, wood, iron
  head: [1.0, 1.1, 1.35],
  stack: [1, 1.12, 1.24, 1.36, 1.5],
  offBeat: 0.85,
  tapPower: 2.46, drawPower: 4.2,
  second: 1.0, ram: 2.0,
  curve: 1.6,
  grip: [0, 1.4, 1.15, 1, 1, 1, 1],   // by layers left
  bossR: 0.13, bossGrip: 1.15,
  vinegarR: 0.2, vinegar: 0.62,
  fatigue: 0.35, wearMax: 0.9,    // crust that nearly fell cracks and holds less
  island: 70,
  landDelay: 0.85,
  finishAt: 0.1,
  rest: 16,                        // seconds with the clean disc before the green comes back
};
let MODES = null;

function create(seed) {
  if (!MODES) MODES = makeModes();
  const rand = rng(seed || 7);

  // plates: darts with a varying radius
  const P = [], G = 108, grid = new Map(), key = (a, b) => a * 1000 + b;
  const cell = v => Math.floor((v + 1.1) / 2.2 * G);
  for (let i = 0; i < 150000; i++) {
    const a = rand() * 6.283185, r = Math.sqrt(rand()) * 0.985, x = Math.cos(a) * r, y = Math.sin(a) * r;
    const rad = 0.0125 + 0.0135 * vnoise(x * 5 + 40, y * 5 + 11);
    const cx = cell(x), cy = cell(y); let ok = true;
    for (let u = -2; u <= 2 && ok; u++) for (let v = -2; v <= 2 && ok; v++) {
      const l = grid.get(key(cx + u, cy + v)); if (!l) continue;
      for (const q of l) { const dx = P[q].x - x, dy = P[q].y - y, m = (P[q].rad + rad) * 0.62; if (dx * dx + dy * dy < m * m) { ok = false; break; } }
    }
    if (!ok) continue;
    const k = key(cx, cy); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(P.length);
    P.push({ x, y, rad });
  }
  const N = P.length;
  const px = new Float32Array(N), py = new Float32Array(N), pr = new Float32Array(N), pa = new Float32Array(N), size = new Float32Array(N);
  const layers = new Uint8Array(N), wet = new Float32Array(N), wear = new Float32Array(N), near1 = new Float32Array(N), vary = new Float32Array(N);
  let total = 0;
  for (let i = 0; i < N; i++) {
    const p = P[i]; px[i] = p.x; py[i] = p.y; pr[i] = Math.hypot(p.x, p.y); pa[i] = Math.atan2(p.y, p.x); size[i] = p.rad;
    vary[i] = 0.9 + 0.2 * rand();
  }
  const full = new Uint8Array(N);
  function crust(sx, sy) {                 // a fresh coat; thicker in drifts, at the rim and dead centre
    total = 0;
    for (let i = 0; i < N; i++) {
      const t = fbm(px[i] * 2.6 + sx, py[i] * 2.6 + sy);
      full[i] = (t < 0.36 ? 1 : t < 0.6 ? 2 : 3) + (pr[i] > 0.9 ? 1 : 0); if (pr[i] < T.bossR) full[i] = 4;
      total += full[i];
    }
  }
  crust(20, 5); layers.set(full);
  // nearest and second-nearest plate, with a wobble so edges are not ruler straight
  const near = { a: 0, b: 0, e: 0 };
  function plateAt(x, y) {
    const wx = x + (vnoise(x * 38 + 5, y * 38) - 0.5) * 0.016 + (vnoise(x * 110, y * 110 + 9) - 0.5) * 0.006;
    const wy = y + (vnoise(x * 38, y * 38 + 77) - 0.5) * 0.016 + (vnoise(x * 110 + 31, y * 110) - 0.5) * 0.006;
    const cx = cell(wx), cy = cell(wy); let d1 = 9, d2 = 9, i1 = 0, i2 = 0;
    for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) {
      const l = grid.get(key(cx + u, cy + v)); if (!l) continue;
      for (const q of l) {
        const dx = px[q] - wx, dy = py[q] - wy, d = Math.sqrt(dx * dx + dy * dy) - size[q] * 0.5;
        if (d < d1) { d2 = d1; i2 = i1; d1 = d; i1 = q; } else if (d < d2) { d2 = d; i2 = q; }
      }
    }
    near.a = i1; near.b = i2; near.e = (d2 - d1) * 0.5; return near;
  }
  // neighbours, from a coarse scan
  const nb = Array.from({ length: N }, () => new Set());
  for (let j = 0; j < 700; j++) for (let i = 0; i < 700; i++) {
    const x = i / 349.5 - 1, y = j / 349.5 - 1; if (x * x + y * y > 1) continue;
    const q = plateAt(x, y); if (q.e < 0.0035) { nb[q.a].add(q.b); nb[q.b].add(q.a); }
  }
  const neigh = nb.map(s => Array.from(s));

  const S = {
    t: 0, N, px, py, pr, pa, size, layers, wet, wear, neigh, plateAt, modes: MODES, T,
    total, left: total, bank: 0, discs: 0, strikes: 0, own: {},
    down: false, downAt: 0, x: 0, y: 0, stack: 0, ringAt: -99, lastContact: -99,
    pending: [], landing: [], events: [], phase: 'play', phaseAt: 0,
  };

  const reach = () => T.reach[S.own.iron ? 2 : S.own.wood ? 1 : 0];
  const headPower = () => T.head[S.own.iron ? 2 : S.own.wood ? 1 : 0];

  // which modes a strike at (x,y) with draw h (0..1) sets ringing
  function excite(x, y, h) {
    const r = Math.min(0.97, Math.hypot(x, y)), a = Math.atan2(y, x), a2 = Math.atan2(y, -x);
    const lf = Math.log(5.3) + (Math.log(reach()) - Math.log(5.3)) * h;
    let list = [];
    for (const m of MODES) {
      const g = radial(m, r); let c = Math.cos(m.n * a), s = Math.sin(m.n * a);
      if (S.own.second) { c += Math.cos(m.n * a2); s += Math.sin(m.n * a2); c *= 0.5; s *= 0.5; }
      const drive = g * g * (c * c + s * s), d = (Math.log(m.f) - lf) / 0.27;
      const w = Math.pow(drive, 1.3) * Math.exp(-d * d);
      if (w > 0) list.push({ m, w, c: c * Math.sign(g), s: s * Math.sign(g) });
    }
    list.sort((p, q) => q.w - p.w); list = list.slice(0, 4).filter(e => e.w > list[0].w * 0.08);
    let sum = 0; for (const e of list) sum += e.w;
    for (const e of list) { const l = Math.hypot(e.c, e.s) || 1; e.c /= l; e.s /= l; e.w /= sum; }
    return list;
  }
  // how much the metal moves at (r, a): mean square over the modes
  function motion(list, r, a) {
    let e = 0;
    for (const q of list) { const g = radial(q.m, r), z = g * (q.c * Math.cos(q.m.n * a) + q.s * Math.sin(q.m.n * a)); e += q.w * z * z; }
    return e;
  }

  // 1 on a swell, 0 between
  function inTime(at) {
    const since = at - S.ringAt; if (since < T.beat * 0.5 || since > T.beat * (T.swellBeats + 0.5)) return 0;
    const off = Math.abs(((since / T.beat + 0.5) % 1) - 0.5) * T.beat;
    return off < T.swellWindow ? 1 : Math.max(0, 1 - (off - T.swellWindow) / 0.1);
  }
  const ringing = at => at - S.ringAt < T.beat * (T.swellBeats + 0.5);
  function isRam(at) { return !!S.own.ram && S.stack >= 3 && inTime(at) > 0.5; }

  const move = new Float32Array(N);
  // the one truth: used for the preview and for the strike itself
  function solve(x, y, h, at, out) {
    const list = excite(x, y, h), k = inTime(at), ram = isRam(at);
    let max = 1e-6;
    for (let i = 0; i < N; i++) { const e = motion(list, pr[i], pa[i]); move[i] = e; if (e > max) max = e; }
    const up = T.stack[Math.min(4, S.stack + 1)], base = ringing(at) && at - S.ringAt > 0.1 ? T.offBeat : 1;
    let power = (T.tapPower + (T.drawPower - T.tapPower) * h) * headPower() * (base + (up - base) * k);
    if (S.own.second) power *= T.second;
    if (ram) power *= T.ram;
    const deep = ram ? 3 : S.own.wood || S.own.iron ? 2 : 1;
    let count = 0;
    for (let i = 0; i < N; i++) {
      out[i] = 0; let l = layers[i]; if (!l) continue;
      const e = power * Math.pow(move[i] / max, T.curve);
      let taken = 0, need = 0; const loose = 1 - wear[i];
      while (taken < deep && l > 0) {
        need += (taken ? 0.45 : loose) * T.grip[l] * vary[i] * (wet[i] > 0 ? T.vinegar : 1) * (pr[i] < T.bossR ? T.bossGrip : 1);
        if (e < need) { if (!taken) near1[i] = e / need; break; } taken++; l--;
      }
      out[i] = taken; count += taken;
    }
    if (S.own.cut) count += undercut(out);
    return { list, power, count, k, ram };
  }
  const seen = new Uint8Array(N), queue = new Int32Array(N);
  function undercut(out) {
    seen.fill(0); let extra = 0;
    for (let i = 0; i < N; i++) {
      if (seen[i] || layers[i] - out[i] <= 0) continue;
      let head = 0, tail = 0; queue[tail++] = i; seen[i] = 1;
      while (head < tail) for (const j of neigh[queue[head++]]) if (!seen[j] && layers[j] - out[j] > 0) { seen[j] = 1; queue[tail++] = j; }
      if (tail <= T.island) for (let q = 0; q < tail; q++) { const j = queue[q], more = layers[j] - out[j]; out[j] += more; extra += more; }
    }
    return extra;
  }

  const holdOf = at => Math.min(1, Math.max(0, (at - S.downAt) / T.fullHold));
  const clampToDisc = (x, y) => { const r = Math.hypot(x, y); return r > 0.97 ? [x / r * 0.97, y / r * 0.97] : [x, y]; };

  S.press = (x, y) => { if (S.phase === 'finale' || S.phase === 'grow') return; [S.x, S.y] = clampToDisc(x, y); S.down = true; S.downAt = S.t; S.events.push({ type: 'press' }); };
  S.aim = (x, y) => { [S.x, S.y] = clampToDisc(x, y); };
  S.release = (x, y) => {
    if (!S.down) return; S.down = false; if (x !== undefined) S.aim(x, y);
    const at = Math.max(S.t + T.swing, S.lastContact + T.gap);
    S.lastContact = at;
    S.pending.push({ x: S.x, y: S.y, h: holdOf(S.t), at, ram: isRam(at) });
    S.events.push({ type: 'swing', at, ram: isRam(at) });
  };
  S.cancel = () => { S.down = false; };

  const plan = new Uint8Array(N);
  function strike(p) {
    const res = solve(p.x, p.y, p.h, p.at, plan), good = res.k > 0.5, wasRinging = ringing(p.at) && S.strikes > 0;
    const shed = [], bared = [];
    for (let i = 0; i < N; i++) if (plan[i]) {
      const from = layers[i]; layers[i] -= plan[i]; S.left -= plan[i]; wear[i] = 0; shed.push({ i, from, n: plan[i], move: move[i] });
      if (!layers[i]) bared.push(i);
    } else if (layers[i]) wear[i] = Math.min(T.wearMax, wear[i] + T.fatigue * near1[i] * near1[i]);
    S.strikes++;
    if (good) S.stack = res.ram ? 1 : Math.min(4, S.stack + 1); else S.stack = Math.max(0, S.stack - 2);
    S.ringAt = p.at;
    if (S.own.vinegar) for (let i = 0; i < N; i++) if (Math.hypot(px[i] - p.x, py[i] - p.y) < T.vinegarR) wet[i] = 1;
    if (res.count) S.landing.push({ at: S.t + T.landDelay, n: res.count });
    S.events.push({ type: 'strike', x: p.x, y: p.y, h: p.h, list: res.list, power: res.power, count: res.count, good, wasRinging, ram: res.ram, stack: S.stack, shed, bared, at: p.at });
    if (S.phase === 'play' && S.left <= S.total * T.finishAt) { S.phase = 'finale'; S.phaseAt = S.t; S.down = false; S.pending.length = 0; S.events.push({ type: 'finale' }); }
  }

  S.step = dt => {
    S.t += dt;
    if (S.phase === 'done' && S.t - S.phaseAt > T.rest && !S.down && !S.pending.length) { S.phase = 'grow'; S.phaseAt = S.t; S.discs++; crust(20 + S.discs * 13.7, 5 + S.discs * 7.1); wet.fill(0); wear.fill(0); S.total = total; S.left = 0; S.stack = 0; S.ringAt = -99; S.events.push({ type: 'grow' }); }
    if (S.phase === 'grow') {                 // green creeps back in from the rim
      const u = (S.t - S.phaseAt) / 3;
      for (let i = 0; i < N; i++) { const want = Math.min(full[i], Math.floor(Math.max(0, (u - (1 - pr[i]) * 0.6 - vary[i] * 0.2 + 0.2) * 12))); if (want > layers[i]) { S.left += want - layers[i]; layers[i] = want; } }
      if (S.left >= S.total) { S.phase = 'play'; S.phaseAt = S.t; }
    }
    while (S.pending.length && S.pending[0].at <= S.t) strike(S.pending.shift());
    while (S.landing.length && S.landing[0].at <= S.t) { const l = S.landing.shift(); S.bank += l.n; }
    if (S.stack && !ringing(S.t)) { S.stack = 0; S.events.push({ type: 'still' }); }
    if (S.phase === 'finale') {
      const u = (S.t - S.phaseAt - 1.2) / 2.2;            // the last crust lets go from the rim inward
      if (u > 0) {
        const shed = [], bared = [];
        for (let i = 0; i < N; i++) if (layers[i] && pr[i] >= 1 - u) { shed.push({ i, from: layers[i], n: layers[i], move: 1 }); S.left -= layers[i]; layers[i] = 0; bared.push(i); }
        if (shed.length) S.events.push({ type: 'fall', shed, bared });
        if (u >= 1.02) { S.phase = 'done'; S.phaseAt = S.t; S.events.push({ type: 'done', strikes: S.strikes, time: S.t }); }
      }
    }
  };
  S.preview = out => solve(S.x, S.y, S.down ? holdOf(S.t) : 0, S.t + T.swing, out);
  Object.assign(S, { solve, motion, excite, inTime, ringing, isRam, holdOf, radial });
  return S;
}

root.Verdigris = { create, T, makeModes, vnoise, fbm, rng };
})(typeof globalThis !== 'undefined' ? globalThis : this);
