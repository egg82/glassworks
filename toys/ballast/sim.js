// Rules and rigid bodies. No drawing, no sound: things that happen are pushed to sim.events.
(function (root) {
'use strict';
const H = 1 / 120, ITER = 10, RIM = 8.2, LEAVE_Y = -1.7;

// w,h in world units; hull is the convex collision outline (y up). n-gon for round things.
const box = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
const ngon = (r, n) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; });
const trap = (w, h, top) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2 * top, h / 2], [-w / 2 * top, h / 2]];
const KIND = {
  kettle:   { kg: 3,    w: .56, h: .50, mat: 'tin',     hull: trap(.46, .46, .7) },
  gnome:    { kg: 6,    w: .46, h: .84, mat: 'ceramic', hull: trap(.44, .82, .35) },
  bucket:   { kg: 5,    w: .60, h: .60, mat: 'tin',     hull: [[-.2, -.29], [.2, -.29], [.28, .24], [-.28, .24]] },
  lamp:     { kg: 8,    w: .62, h: 1.6, mat: 'tin',     hull: [[-.2, -.79], [.2, -.79], [.28, .42], [.16, .79], [-.16, .79], [-.28, .42]] },
  chair:    { kg: 9,    w: .70, h: 1.1, mat: 'wood',    hull: [[-.33, -.54], [.33, -.54], [.33, .02], [-.2, .54], [-.33, .54]] },
  bike:     { kg: 12,   w: 1.7, h: 1.0, mat: 'tin',     hull: [[-.62, -.49], [.62, -.49], [.83, -.22], [.55, .42], [-.3, .42], [-.83, -.22]] },
  tyre:     { kg: 14,   w: .84, h: .84, mat: 'rubber',  hull: ngon(.42, 14) },
  suitcase: { kg: 16,   w: .92, h: .72, mat: 'wood',    hull: box(.9, .6).map(p => [p[0], p[1] - .05]) },
  crate:    { kg: 18,   w: .82, h: .82, mat: 'wood',    hull: box(.8, .8) },
  tv:       { kg: 25,   w: .92, h: 1.1, mat: 'glass',   hull: box(.88, .7).map(p => [p[0], p[1] - .19]) },
  toilet:   { kg: 30,   w: .80, h: .96, mat: 'ceramic', hull: [[-.36, -.47], [.12, -.47], [.38, .02], [-.08, .46], [-.38, .46]] },
  drum:     { kg: 40,   w: .74, h: 1.0, mat: 'metal',   hull: box(.72, .98) },
  sofa:     { kg: 55,   w: 2.0, h: .90, mat: 'cloth',   hull: [[-.98, -.43], [.98, -.43], [.98, .16], [.8, .42], [-.8, .42], [-.98, .16]] },
  washer:   { kg: 70,   w: .92, h: 1.0, mat: 'metal',   hull: box(.9, .98) },
  wardrobe: { kg: 75,   w: 1.2, h: 1.9, mat: 'wood',    hull: box(1.16, 1.86) },
  bath:     { kg: 80,   w: 1.9, h: .84, mat: 'enamel',  hull: [[-.62, -.41], [.62, -.41], [.92, .28], [-.92, .28]] },
  fridge:   { kg: 90,   w: .92, h: 1.8, mat: 'metal',   hull: box(.9, 1.77) },
  phonebox: { kg: 180,  w: .96, h: 2.2, mat: 'glass',   hull: box(.92, 2.17) },
  piano:    { kg: 240,  w: 1.8, h: 1.4, mat: 'piano',   hull: box(1.72, 1.37) },
  bell:     { kg: 260,  w: 1.3, h: 1.3, mat: 'bell',    hull: [[-.6, -.6], [.6, -.6], [.36, .36], [.14, .62], [-.14, .62], [-.36, .36]] },
  safe:     { kg: 320,  w: 1.1, h: 1.1, mat: 'metal',   hull: box(1.06, 1.07) },
  rocket:   { kg: 420,  w: .92, h: 2.6, mat: 'metal',   hull: [[-.42, -1.28], [.42, -1.28], [.34, .6], [0, 1.28], [-.34, .6]] },
  car:      { kg: 900,  w: 3.2, h: 1.3, mat: 'metal',   hull: [[-1.4, -.63], [1.4, -.63], [1.56, -.1], [.74, .6], [-.8, .6], [-1.56, .1]] },
  engine:   { kg: 2400, w: 4.4, h: 2.1, mat: 'bell',    hull: [[-2.0, -1.03], [2.15, -1.03], [2.0, .35], [-1.0, .98], [-2.1, .98]] },
};
// Each wave is met after the chain before it parts. Light first, monuments last.
const WAVES = [
  { car: 1, piano: 1, wardrobe: 2, fridge: 1, washer: 2, bath: 2, sofa: 1, drum: 4, toilet: 2, tv: 3, crate: 7, suitcase: 5, tyre: 6, bike: 2, chair: 5, lamp: 2, bucket: 3, gnome: 2, kettle: 2 },
  { car: 1, piano: 1, bell: 1, wardrobe: 1, bath: 1, fridge: 1, drum: 3, crate: 3, tyre: 3, tv: 1 },
  { car: 1, safe: 1, phonebox: 2, rocket: 1, sofa: 1, washer: 2, drum: 2, crate: 2, bike: 1, gnome: 1 },
  { engine: 1, rocket: 1, bell: 1, phonebox: 1, bath: 1, piano: 1, tyre: 2, gnome: 2, kettle: 1 },
];
const val = k => Math.pow(KIND[k].kg, .45);
const NEED = [.36, .62, .74, .985];            // share of everything met so far that must be gone before chain i goes tight
const GATE = [.33, .55, .70, 1.0];             // where chain i stops the climb (0 ground .. 1 last chain)
const CHAINS = [                               // anchor, direction it runs, strength
  { ax: -7.0, ay: -2.0, dx: -.40, dy: -.917, hp: 5 },
  { ax: 7.0, ay: -2.0, dx: .40, dy: -.917, hp: 5 },
  { ax: -3.5, ay: -1.35, dx: -.20, dy: -.98, hp: 5 },
  { ax: 3.4, ay: -1.35, dx: .17, dy: -.985, hp: 7 },
];
const RING = [2.1, 2.1, 3.0, 3.0];             // how far down the chain the hand ring sits
const UPGRADES = [   // free switches, each lit after a few things have gone over
  { id: 'gloves', name: 'Gloves',   line: 'Heavy things move',      at: 8 },
  { id: 'rope',   name: 'Rope',     line: 'Two more come along',    at: 20 },
  { id: 'spring', name: 'Mattress', line: 'Drop it here, it flies', at: 34 },
  { id: 'stomp',  name: 'Stomp',    line: 'Press the rock',         at: 46 },
];
const SPRING = { x0: 6.3, x1: 7.9 };

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

let nextId = 1;
function makeBody(kind, x, y, a) {
  const K = KIND[kind];
  let A = 0, cx = 0, cy = 0, I = 0; const v = K.hull, n = v.length;
  for (let i = 0; i < n; i++) { const p = v[i], q = v[(i + 1) % n], c = p[0] * q[1] - p[1] * q[0]; A += c / 2; cx += (p[0] + q[0]) * c / 6; cy += (p[1] + q[1]) * c / 6; I += c * (p[0] * p[0] + p[0] * q[0] + q[0] * q[0] + p[1] * p[1] + p[1] * q[1] + q[1] * q[1]) / 12; }
  cx /= A; cy /= A; I = I / A - cx * cx - cy * cy;
  const loc = v.map(p => [p[0] - cx, p[1] - cy]);
  // solver mass is squeezed so a car can rest on a chair; the hand feels the real one through grip()
  const m = Math.pow(K.kg, .5);
  return finish({ id: nextId++, kind, kg: K.kg, mat: K.mat, cx, cy, x, y, a, vx: 0, vy: 0, w: 0, m, im: 1 / m, ii: 1 / (m * I * 1.15), loc, sleep: 0, asleep: false, held: false, thrown: 0, plough: 0, ghost: 0, touch: 0, launch: 0, glow: 0, hit: 0, bounce: K.mat === 'rubber' ? .45 : .08 });
}
function finish(b) {
  const n = b.loc.length; b.n = n; b.r = Math.max(...b.loc.map(p => Math.hypot(p[0], p[1])));
  b.ln = b.loc.map((p, i) => { const q = b.loc[(i + 1) % n], ex = q[0] - p[0], ey = q[1] - p[1], l = Math.hypot(ex, ey); return [ey / l, -ex / l]; });
  b.vx_ = new Float64Array(n); b.vy_ = new Float64Array(n); b.nx_ = new Float64Array(n); b.ny_ = new Float64Array(n);
  place(b); return b;
}
function place(b) {
  const c = Math.cos(b.a), s = Math.sin(b.a);
  for (let i = 0; i < b.n; i++) {
    const p = b.loc[i], q = b.ln[i];
    b.vx_[i] = b.x + c * p[0] - s * p[1]; b.vy_[i] = b.y + s * p[0] + c * p[1];
    b.nx_[i] = c * q[0] - s * q[1]; b.ny_[i] = s * q[0] + c * q[1];
  }
}
function slab(x0, y0, x1, y1, depth) {   // static ground piece whose top runs from (x0,y0) to (x1,y1)
  const x = (x0 + x1) / 2, y = (y0 + y1) / 2;
  return finish({ id: nextId++, stat: true, x, y, a: 0, vx: 0, vy: 0, w: 0, m: 0, im: 0, ii: 0, bounce: 0, asleep: true, mat: 'rock',
    loc: [[x0 - x, y0 - y - depth], [x1 - x, y1 - y - depth], [x1 - x, y1 - y], [x0 - x, y0 - y]] });
}

let sepEdge = 0;
function maxSep(A, B) {
  let best = -1e9; sepEdge = 0;
  for (let i = 0; i < A.n; i++) {
    const nx = A.nx_[i], ny = A.ny_[i], ox = A.vx_[i], oy = A.vy_[i]; let mn = 1e9;
    for (let j = 0; j < B.n; j++) { const d = nx * (B.vx_[j] - ox) + ny * (B.vy_[j] - oy); if (d < mn) mn = d; }
    if (mn > best) { best = mn; sepEdge = i; if (mn > 0) return mn; }
  }
  return best;
}
function clip(pts, sx, sy, off) {
  const a = sx * pts[0][0] + sy * pts[0][1] - off, b = sx * pts[1][0] + sy * pts[1][1] - off, out = [];
  if (a <= 0) out.push(pts[0]); if (b <= 0) out.push(pts[1]);
  if (a * b < 0) { const t = a / (a - b); out.push([pts[0][0] + t * (pts[1][0] - pts[0][0]), pts[0][1] + t * (pts[1][1] - pts[0][1]), (a > 0 ? pts[0][2] : pts[1][2]) + 100]); }
  return out;
}
function collide(A, B) {        // contact points, normal from A to B
  const sa = maxSep(A, B), ea = sepEdge; if (sa > 0) return null;
  const sb = maxSep(B, A), eb = sepEdge; if (sb > 0) return null;
  const flip = sb > sa + .004, R = flip ? B : A, N = flip ? A : B, e = flip ? eb : ea;
  const nx = R.nx_[e], ny = R.ny_[e];
  let inc = 0, mn = 1e9; for (let i = 0; i < N.n; i++) { const d = nx * N.nx_[i] + ny * N.ny_[i]; if (d < mn) { mn = d; inc = i; } }
  const i2 = (inc + 1) % N.n, e2 = (e + 1) % R.n;
  let p = [[N.vx_[inc], N.vy_[inc], inc * 2], [N.vx_[i2], N.vy_[i2], inc * 2 + 1]];
  const tx = -ny, ty = nx, lo = tx * R.vx_[e] + ty * R.vy_[e], hi = tx * R.vx_[e2] + ty * R.vy_[e2];
  p = clip(p, -tx, -ty, -lo); if (p.length < 2) return null;
  p = clip(p, tx, ty, hi); if (p.length < 2) return null;
  const front = nx * R.vx_[e] + ny * R.vy_[e], pts = [];
  for (const q of p) { const s = nx * q[0] + ny * q[1] - front; if (s <= 0) pts.push({ x: q[0], y: q[1], s, id: q[2] + e * 1000 + (flip ? 1e5 : 0), pn: 0, pt: 0 }); }
  return pts.length ? { nx: flip ? -nx : nx, ny: flip ? -ny : ny, pts } : null;
}
function smooth(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }

function create(opt) {
  opt = opt || {};
  const R = rng(opt.seed || 7);
  const S = {
    t: 0, acc: 0, events: [], bodies: [], fallers: [], ground: [], contacts: new Map(),
    hand: { x: 0, y: 4, down: false }, trail: [], grabs: [], chainGrab: null,
    thrownKg: 0, thrownVal: 0, thrown: 0, throws: 0, queue: [], later: [],
    alt: 0, altV: 0, altGoal: 0, bob: 0, bobV: 0, tilt: 0, tiltV: 0, slow: 0, scrape: 0,
    own: {}, stompCool: 0, springT: 0, springKick: 0, ending: 0, done: false, travel: 0, holdTime: 0,
    chains: CHAINS.map((c, i) => ({ ...c, i, ringAt: RING[i], max: c.hp, state: 'slack', rx: 0, ry: 0, rvx: 0, rvy: 0, streak: 0, last: -9, ring: 0, tight: 0 })),
  };
  Object.assign(S, { KIND, UPGRADES, GATE, SPRING, RIM, smooth });
  const ev = (type, o) => { S.events.push(Object.assign({ type }, o)); if (S.events.length > 400) S.events.shift(); };

  S.ground = [slab(-5, 0, 5, 0, 1.4), slab(5, 0, 7.2, -.16, 1.4), slab(7.2, -.16, RIM, -.55, 1.1), slab(-7.2, -.16, -5, 0, 1.4), slab(-RIM, -.55, -7.2, -.16, 1.1)];
  S.need = []; { let run = 0; WAVES.forEach((w, i) => { for (const k in w) run += val(k) * w[k]; S.need[i] = run * NEED[i]; }); }

  const list = w => { const o = []; for (const k in WAVES[w]) for (let i = 0; i < WAVES[w][k]; i++) o.push(k); return o; };
  const shuffle = L => { for (let i = L.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [L[i], L[j]] = [L[j], L[i]]; } return L; };
  const gravity = () => S.ending ? 0 : 30 - 17 * smooth(.62, .85, S.alt);
  const wake = b => { if (!b.stat) { b.asleep = false; b.sleep = 0; } };

  let stamp = 0;
  // ---------- opening heap: big things first, dropped and settled before the player sees it
  (function heap() {
    const L = shuffle(list(0)), order = L.filter(k => KIND[k].kg >= 55).concat(L.filter(k => KIND[k].kg < 55));
    let i = 0, tick = 0;
    while (tick < 3000) {
      if (i < order.length && tick % 24 === 0) { const f = i / order.length; S.bodies.push(makeBody(order[i], (R() * 2 - 1) * (5.6 - 3.4 * f), 9 + 2 * f, (R() - .5) * .9)); i++; }
      sub(true); tick++;
      for (const b of S.bodies) if (b.y < LEAVE_Y) { b.x = (R() * 2 - 1) * 2.5; b.y = 10; b.vx = b.vy = b.w = 0; wake(b); place(b); }
      if (i >= order.length && S.bodies.every(b => b.asleep)) break;
    }
    S.t = 0; S.events.length = 0; for (const b of S.bodies) b.touch = b.hit = 0;
  })();

  function pair(a, b, stamp) {
    const C = S.contacts, key = a.id * 65536 + b.id, old = C.get(key);
    if (a.asleep && b.asleep) { if (old) old.stamp = stamp; return; }
    if (a.ghost > S.t || b.ghost > S.t || (!a.stat && (a.slip > S.t || b.slip > S.t))) return;
    const m = collide(a, b); if (!m) return;
    if (old) for (const p of m.pts) for (const q of old.pts) if (q.id === p.id) { p.pn = q.pn; p.pt = q.pt; }
    m.a = a; m.b = b; m.stamp = stamp; m.fresh = !old;
    if (a.asleep && !a.stat && (b.held || b.vx * b.vx + b.vy * b.vy > .5)) wake(a);
    if (b.asleep && !b.stat && (a.held || a.vx * a.vx + a.vy * a.vy > .5)) wake(b);
    C.set(key, m);
  }
  function sub(quiet) {
    const g = quiet ? 30 : gravity(), B = S.bodies, C = S.contacts;
    for (const b of B) { if (b.asleep) continue; b.vy -= g * H; b.w *= b.held ? .965 : .996; b.vx *= .9992; }
    stamp++; B.sort((p, q) => (p.x - p.r) - (q.x - q.r));
    for (let i = 0, n = B.length; i < n; i++) {
      const a = B[i];
      for (const s of S.ground) if (Math.abs(a.x - s.x) < a.r + 5.3 && a.y - a.r < .1) pair(s, a, stamp);
      for (let j = i + 1; j < n; j++) { const b = B[j]; if (b.x - b.r > a.x + a.r) break; const dy = a.y - b.y; if (dy > a.r + b.r || -dy > a.r + b.r) continue; a.id < b.id ? pair(a, b, stamp) : pair(b, a, stamp); }
    }
    const act = [];
    for (const [k, c] of C) {
      if (c.stamp !== stamp) { C.delete(k); if (c.a.asleep) wake(c.a); if (c.b.asleep) wake(c.b); continue; }
      if (!(c.a.asleep && c.b.asleep)) act.push(c);
    }
    for (const c of act) {
      const { a, b, nx, ny } = c; let ima = a.asleep ? 0 : a.im, iia = a.asleep ? 0 : a.ii, imb = b.asleep ? 0 : b.im, iib = b.asleep ? 0 : b.ii;
      const pa = a.plough > S.t && !a.held, pb = b.plough > S.t && !b.held;
      if (pa) { ima *= .16; iia *= .16; } if (pb) { imb *= .16; iib *= .16; }
      c.ima = ima; c.imb = imb; c.iia = iia; c.iib = iib;
      c.mu = (a.held || b.held) ? .12 : (pa || pb) ? .1 : .62;
      const e = Math.max(a.bounce, b.bounce); let hit = 0; a.touch = S.t; b.touch = S.t;
      for (const p of c.pts) {
        p.ax = p.x - a.x; p.ay = p.y - a.y; p.bx = p.x - b.x; p.by = p.y - b.y;
        const ran = p.ax * ny - p.ay * nx, rbn = p.bx * ny - p.by * nx, rat = p.ax * nx + p.ay * ny, rbt = p.bx * nx + p.by * ny;
        p.mn = 1 / (ima + imb + iia * ran * ran + iib * rbn * rbn + 1e-9); p.mt = 1 / (ima + imb + iia * rat * rat + iib * rbt * rbt + 1e-9);
        const vn = (b.vx - b.w * p.by - a.vx + a.w * p.ay) * nx + (b.vy + b.w * p.bx - a.vy - a.w * p.ax) * ny; if (-vn > hit) hit = -vn;
        p.bias = Math.min(6, .18 / H * Math.max(0, -p.s - .012)); if (vn < -2.2) p.bias = Math.max(p.bias, -e * vn);
      }
      if (c.fresh && hit > 2.4 && !quiet) {
        const small = a.stat ? b : a.kg < b.kg ? a : b;
        if (S.t - small.hit > .09) { small.hit = S.t; ev('hit', { x: c.pts[0].x, y: c.pts[0].y, v: hit, kg: small.kg, mat: small.mat, other: (small === a ? b : a).mat }); }
      }
      if (a.held || b.held) S.scrape = Math.max(S.scrape, Math.min(1, Math.hypot(b.vx - a.vx, b.vy - a.vy) / 14));
    }
    for (const c of act) for (const p of c.pts) apply(c, p, p.pn * c.nx - p.pt * c.ny, p.pn * c.ny + p.pt * c.nx);
    for (const j of S.grabs) prepGrab(j);
    for (let k = 0; k < ITER; k++) {
      for (const j of S.grabs) solveGrab(j);
      for (const c of act) {
        const { a, b, nx, ny } = c;
        for (const p of c.pts) {
          let dx = b.vx - b.w * p.by - a.vx + a.w * p.ay, dy = b.vy + b.w * p.bx - a.vy - a.w * p.ax;
          let l = -(dx * -ny + dy * nx) * p.mt, mx = c.mu * p.pn, o = p.pt; p.pt = Math.max(-mx, Math.min(mx, o + l)); l = p.pt - o; apply(c, p, -ny * l, nx * l);
          dx = b.vx - b.w * p.by - a.vx + a.w * p.ay; dy = b.vy + b.w * p.bx - a.vy - a.w * p.ax;
          l = (p.bias - (dx * nx + dy * ny)) * p.mn; o = p.pn; p.pn = Math.max(0, o + l); l = p.pn - o; apply(c, p, nx * l, ny * l);
        }
      }
    }
    for (const b of B) {
      if (b.asleep) continue;
      const sp = Math.hypot(b.vx, b.vy); if (sp > 70) { b.vx *= 70 / sp; b.vy *= 70 / sp; }
      b.w = Math.max(-22, Math.min(22, b.w)); b.x += b.vx * H; b.y += b.vy * H; b.a += b.w * H; place(b);
      if (!b.held && b.vx * b.vx + b.vy * b.vy < .06 && b.w * b.w < .08) { b.sleep += H; if (b.sleep > .4) { b.asleep = true; b.vx = b.vy = b.w = 0; } } else b.sleep = 0;
    }
    if (quiet) S.t += H;
  }
  function apply(c, p, ix, iy) {
    const { a, b } = c;
    if (c.ima) { a.vx -= ix * c.ima; a.vy -= iy * c.ima; a.w -= c.iia * (p.ax * iy - p.ay * ix); }
    if (c.imb) { b.vx += ix * c.imb; b.vy += iy * c.imb; b.w += c.iib * (p.bx * iy - p.by * ix); }
  }

  // ---------- the hand. Pull is limited by weight, so a kettle whips and a piano trails.
  function grip(kg) { // greatest acceleration the hand can give, and how stiffly it follows
    const g = S.own.gloves ? 1.9 : 1;
    return { acc: g * 1150 * Math.pow(kg, -.44), hz: Math.min(11, (S.own.gloves ? 1.35 : 1) * 13 * Math.pow(kg, -.2)) };
  }
  function prepGrab(j) {
    const b = j.b, G = grip(b.kg), c = Math.cos(b.a), s = Math.sin(b.a);
    j.rx = c * j.lx - s * j.ly; j.ry = s * j.lx + c * j.ly;
    const om = 2 * Math.PI * G.hz * (j.lead ? 1 : .6), k = b.m * om * om, d = 2 * b.m * .85 * om;
    j.gm = 1 / (H * (d + H * k)); const beta = H * k * j.gm;
    const k11 = b.im + b.ii * j.ry * j.ry + j.gm, k12 = -b.ii * j.rx * j.ry, k22 = b.im + b.ii * j.rx * j.rx + j.gm, det = 1 / (k11 * k22 - k12 * k12);
    j.i11 = det * k22; j.i12 = -det * k12; j.i22 = det * k11;
    const ex = b.x + j.rx - S.hand.x - j.ox, ey = b.y + j.ry - S.hand.y - j.oy;
    j.cx = beta * ex; j.cy = beta * ey; j.max = b.m * G.acc * H; j.stretch = Math.hypot(ex, ey);
    j.stuck = j.stretch > 1.3 ? (j.stuck || 0) + H : 0; if (j.stuck > .2) b.slip = S.t + .12;   // a buried thing works loose instead of jamming the hand
    b.vx += b.im * j.px; b.vy += b.im * j.py; b.w += b.ii * (j.rx * j.py - j.ry * j.px);
  }
  function solveGrab(j) {
    const b = j.b, cx = b.vx - b.w * j.ry + j.cx + j.gm * j.px, cy = b.vy + b.w * j.rx + j.cy + j.gm * j.py;
    const ox = j.px, oy = j.py; j.px -= j.i11 * cx + j.i12 * cy; j.py -= j.i12 * cx + j.i22 * cy;
    const l = Math.hypot(j.px, j.py); if (l > j.max) { j.px *= j.max / l; j.py *= j.max / l; }
    const ix = j.px - ox, iy = j.py - oy; b.vx += b.im * ix; b.vy += b.im * iy; b.w += b.ii * (j.rx * iy - j.ry * ix);
  }
  const inside = (b, x, y) => { let d = -1e9; for (let i = 0; i < b.n; i++) d = Math.max(d, b.nx_[i] * (x - b.vx_[i]) + b.ny_[i] * (y - b.vy_[i])); return d; };
  S.pick = function (x, y, reach) {        // under the hand first, else the nearest within reach
    let best = null, bd = reach == null ? .45 : reach;
    for (const b of S.bodies) { if (b.y - b.r > 12) continue; let d = inside(b, x, y); if (d < 0) d = -1 / Math.sqrt(b.kg) ; if (d < bd) { bd = d; best = b; } }
    return best;
  };
  S.ringPos = c => ({ x: c.ax + c.dx * c.ringAt + c.rx, y: c.ay + c.dy * c.ringAt + c.ry });
  S.pickChain = function (x, y, reach) { for (const c of S.chains) if (c.state === 'taut') { const p = S.ringPos(c); if (Math.hypot(p.x - x, p.y - y) < (reach || 1.3)) return c; } return null; };
  S.onRock = (x, y) => y < .1 && y > -6.4 && Math.abs(x) < RIM * (1 - .13 * -Math.min(0, y));

  S.move = function (x, y) { const h = S.hand; if (h.down) S.travel += Math.hypot(x - h.x, y - h.y); h.x = x; h.y = y; };
  S.press = function (x, y, reach) {
    S.move(x, y); S.hand.down = true; S.trail.length = 0;
    const c = S.pickChain(x, y, reach ? 1.7 : 0);
    if (c) { S.chainGrab = { c, gx: x, gy: y }; ev('ring', { x, y }); return 'chain'; }
    const b = S.pick(x, y, reach);
    if (b) {
      take(b, x, y, true);
      if (S.own.rope) S.bodies.filter(o => o !== b && !o.held && o.y < 11).map(o => [Math.hypot(o.x - b.x, o.y - b.y) - o.r * .5, o]).filter(o => o[0] < 2.6).sort((p, q) => p[0] - q[0]).slice(0, 2).forEach(o => take(o[1], o[1].x, o[1].y, false));
      ev('grab', { x, y, kg: b.kg, mat: b.mat, n: S.grabs.length }); return 'body';
    }
    if (S.own.stomp && S.onRock(x, y)) { if (S.stompCool <= 0) stomp(x, y); return 'rock'; }
    ev('miss', { x, y }); return null;
  };
  function take(b, x, y, lead) {
    wake(b); b.held = true; b.ghost = 0; b.plough = 0; b.glow = 1;
    const c = Math.cos(b.a), s = Math.sin(b.a), dx = x - b.x, dy = y - b.y, q = lead ? 1 : 0;
    let lx = (c * dx + s * dy) * q, ly = (-s * dx + c * dy) * q; const l = Math.hypot(lx, ly), mx = b.r * .8; if (l > mx) { lx *= mx / l; ly *= mx / l; }
    const far = lead ? 0 : .9, d = Math.hypot(b.x - S.hand.x, b.y - S.hand.y) || 1;
    S.grabs.push({ b, lx, ly, ox: (b.x - S.hand.x) / d * far, oy: (b.y - S.hand.y) / d * far, px: 0, py: 0, lead, stretch: 0 });
  }
  S.release = function (x, y) {
    S.move(x, y); S.hand.down = false; S.chainGrab = null;
    if (!S.grabs.length) return;
    // include where the hand is right now: a fast flick can start and end between two steps
    const hv = handSpeed(), hs = Math.hypot(hv.x, hv.y); let top = 0, kg = 0; const lead = S.grabs[0].b;
    for (const j of S.grabs) {
      const b = j.b, light = Math.min(.9, 5 / Math.pow(b.kg, .6)); b.held = false;
      if (hs > 7) { b.vx += (hv.x - b.vx) * light; b.vy += (hv.y - b.vy) * light; }
      const sp = Math.hypot(b.vx, b.vy);
      if (hs > 7 && sp > 5) {               // a flick that means "over the edge" gets there: at most 1.6x
        const dir = Math.sign(b.vx) || 1, dist = Math.max(0, RIM + .8 - b.x * dir), g = gravity(), up = Math.max(0, b.vy), fly = (up + Math.sqrt(up * up + 2 * g * Math.max(.4, b.y))) / g;
        const need = dist / Math.max(.25, fly), have = Math.abs(b.vx), k = have > need * .4 && have < need ? Math.min(1.6, need / have) : 1;
        b.vx *= k * (1.1); b.vy = b.vy * (1.05) + (k > 1 ? 2.2 : 0);
        b.thrown = S.t; b.plough = S.t + .35;
        if (Math.abs(b.w) < 2) b.w -= dir * (2 + 3 * R()) / Math.pow(b.kg / 10, .25);
      }
      top = Math.max(top, Math.hypot(b.vx, b.vy)); kg += b.kg;
    }
    if (top > 7) S.throws++;
    ev(top > 7 ? 'throw' : 'drop', { x: lead.x, y: lead.y, v: top, kg, mat: lead.mat, n: S.grabs.length });
    S.grabs.length = 0;
  };
  function handSpeed() {
    const T = S.trail; T.push({ x: S.hand.x, y: S.hand.y, t: S.t + H }); if (T.length < 2) return { x: 0, y: 0 };
    const e = T[T.length - 1]; let i = T.length - 2; while (i > 0 && e.t - T[i - 1].t < .06) i--;
    // fastest stretch of the last 60 ms: letting go a touch late shouldn't kill the throw
    let bx = 0, by = 0, bl = 0; const slide = (p, q) => { const d = Math.max(1 / 60, q.t - p.t), x = (q.x - p.x) / d, y = (q.y - p.y) / d, l = Math.hypot(x, y); if (l > bl) { bl = l; bx = x; by = y; } };
    slide(T[i], e); const m = (i + T.length - 1) >> 1; slide(T[i], T[m]);
    if (bl > 48) { bx *= 48 / bl; by *= 48 / bl; } return { x: bx, y: by };
  }
  function stomp(x, y) {
    S.stompCool = 2.4; const q = Math.sqrt(gravity() / 30);
    for (const b of S.bodies) {
      if (b.y > 9) continue; const near = Math.max(.35, 1 - Math.abs(b.x - x) / 14), f = Math.pow(20 / Math.max(20, b.kg), .12);
      wake(b); b.vy += 10.5 * near * f * q; b.vx += (Math.sign(b.x) * 1.6 + b.x * .42) * f; b.w += (R() - .5) * 5 * f;
    }
    S.bobV -= 3.2; ev('stomp', { x, y });
  }
  S.ready = id => S.thrown >= UPGRADES.find(u => u.id === id).at;
  S.toggle = function (id) {
    if (!S.ready(id) || S.ending) return false;
    S.own[id] = !S.own[id]; ev('toggle', { id, on: S.own[id] }); if (id === 'spring') S.bodies.forEach(wake); return true;
  };

  function leave(b, i) {
    S.bodies.splice(i, 1); const g = S.grabs.findIndex(j => j.b === b); if (g >= 0) S.grabs.splice(g, 1); b.held = false;
    for (const [k, c] of S.contacts) if (c.a === b || c.b === b) { S.contacts.delete(k); wake(c.a === b ? c.b : c.a); }
    S.thrownKg += b.kg; S.thrown++; S.thrownVal += val(b.kind);
    const push = Math.pow(b.kg, .42) * .34; S.bobV += push; S.tiltV += Math.sign(b.x) * push * .012;
    S.fallers.push({ b, x: b.x, y: b.y, vx: b.vx, vy: Math.max(-24, b.vy), a: b.a, w: b.w || 2, s: 1, t: 0, delay: .75 + 4.6 * Math.pow(Math.min(1, S.alt), .8), alt: S.alt });
    ev('gone', { x: b.x, y: b.y, kg: b.kg, mat: b.mat, kind: b.kind });
  }
  function spawnWave(w) {
    const L = shuffle(list(w)).sort((a, b) => (KIND[b].kg > 200) - (KIND[a].kg > 200));
    S.later = []; pour(L, .9); ev('wave', { w });
  }
  function pour(L, wait) { S.queue = L.map((k, i) => ({ k, t: S.t + wait + i * .13 })); }
  function altitude() {
    let i = 0; while (i < 4 && S.chains[i].state === 'gone') i++;
    if (i === 4) return 1.35;
    const a0 = i ? S.need[i - 1] : 0, g0 = i ? GATE[i - 1] + .13 : 0, f = Math.max(0, Math.min(1, (S.thrownVal - a0) / (S.need[i] - a0))), c = S.chains[i];
    c.tight = f; if (f >= 1 && c.state === 'slack' && !S.queue.length && !S.later.length) { c.state = 'taut'; S.bobV -= 2; ev('taut', { i }); }
    return g0 + (GATE[i] - g0) * f;
  }
  function chains(dt) {
    for (const c of S.chains) {
      if (c.state === 'gone') continue;
      const g = S.chainGrab && S.chainGrab.c === c ? S.chainGrab : null; let tx = 0, ty = 0;
      if (g) {
        const px = S.hand.x - g.gx, py = S.hand.y - g.gy, l = Math.hypot(px, py), L = 1.15, k = l > 0 ? L * (1 - Math.exp(-l / L)) / l : 0; tx = px * k; ty = py * k;
        if (l > .8 && S.t - c.last > .2) tug(c, px / l, py / l, g);
      }
      const K = g ? 900 : 260, D = g ? 46 : 7;
      c.rvx += ((tx - c.rx) * K - c.rvx * D) * dt; c.rvy += ((ty - c.ry) * K - c.rvy * D) * dt; c.rx += c.rvx * dt; c.ry += c.rvy * dt; c.ring = Math.max(0, c.ring - dt * 1.7);
    }
  }
  function tug(c, ux, uy, g) {             // steady pulls build on each other; frantic or lazy ones don't
    const gap = S.t - c.last; c.last = S.t; c.streak = gap > .27 && gap < 1.05 ? Math.min(4, c.streak + 1) : 0;
    c.hp -= (1 + c.streak * .4); c.ring = 1; c.rvx += ux * 14; c.rvy += uy * 14;
    g.gx = S.hand.x; g.gy = S.hand.y; S.bobV -= 1.5; S.tiltV += ux * .02;
    const p = S.ringPos(c); ev('tug', { x: p.x, y: p.y, streak: c.streak, left: Math.max(0, c.hp / c.max), i: c.i });
    if (c.hp > 0) return;
    c.state = 'gone'; S.chainGrab = null; S.slow = .5; S.bobV += 7; ev('snap', { x: p.x, y: p.y, i: c.i });
    if (c.i < 3) return spawnWave(c.i + 1);
    S.ending = 1e-6; S.release(S.hand.x, S.hand.y); ev('end', {});
    for (const b of S.bodies) { wake(b); b.vy += 1 + R() * 1.5; b.vx += Math.sign(b.x) * (1 + R()); b.w += R() - .5; }
  }

  S.step = function (dt) {
    dt = Math.min(dt, .1); if (S.slow > 0) { S.slow -= dt; dt *= .3; }
    S.acc += dt; S.scrape = 0;
    while (S.acc >= H) {
      S.acc -= H; S.t += H;
      S.trail.push({ x: S.hand.x, y: S.hand.y, t: S.t }); if (S.trail.length > 24) S.trail.shift();
      if (S.hand.down) S.holdTime += H;
      if (S.later.length && !S.queue.length && S.bodies.length < 17) { pour(S.later.shift(), .1); ev('load', {}); }
      while (S.queue.length && S.queue[0].t <= S.t) { const b = makeBody(S.queue.shift().k, (R() * 2 - 1) * 3.6, 13 + R() * 1.5, (R() - .5) * 1.4); b.vy = -4; b.w = (R() - .5) * 1.5; S.bodies.push(b); }
      sub(false); chains(H);
      if (S.own.spring) {
        S.springT = Math.max(0, S.springT - H); S.springKick *= .965;
        if (S.springT <= 0) for (const b of S.bodies) if (!b.held && b.x > SPRING.x0 && b.x < SPRING.x1 + .3 && b.touch > S.t - .05 && b.launch < S.t && Math.min(...b.vy_) < .25) {
          const q = Math.sqrt(gravity() / 30); wake(b); b.vx = 9 + R() * 4; b.vy = (17 + R() * 5) * q; b.w = -(3 + R() * 4); b.launch = S.t + .5; b.ghost = S.t + .28; b.thrown = S.t; S.springT = .3; S.springKick = 1; ev('spring', { x: b.x, y: 0, kg: b.kg }); break;
        }
      }
      for (let i = S.bodies.length - 1; i >= 0; i--) { const b = S.bodies[i]; b.glow = Math.max(b.held ? .35 : 0, b.glow - H * 4); if (S.ending) { if (b.y > 14 || b.y < -9) S.bodies.splice(i, 1); } else if (b.y < LEAVE_Y || Math.abs(b.x) > 19) leave(b, i); }
      for (let i = S.fallers.length - 1; i >= 0; i--) {
        const f = S.fallers[i]; f.t += H; f.s = Math.exp(-1.35 * f.t); f.vy = Math.max(-19, f.vy - 30 * H); f.vx *= .992;
        f.x += f.vx * f.s * H; f.y += f.vy * f.s * H; f.a += f.w * H;
        if (f.t > f.delay) { S.fallers.splice(i, 1); ev('crash', { x: f.x, kg: f.b.kg, mat: f.b.mat, alt: f.alt }); }
      }
      S.stompCool -= H; S.altGoal = Math.max(S.altGoal, altitude());
      S.altV += ((S.altGoal - S.alt) * 5.5 - S.altV * 4.4) * H; S.alt += S.altV * H * (S.ending ? .35 : 1);
      S.bobV += (-S.bob * 26 - S.bobV * 3.4) * H; S.bob += S.bobV * H;
      S.tiltV += (-S.tilt * 20 - S.tiltV * 3) * H; S.tilt += S.tiltV * H;
      if (S.ending) { S.ending += H; if (S.ending > 11 && !S.done) { S.done = true; ev('done', {}); } }
    }
  };
  S.state = () => ({ t: +S.t.toFixed(2), alt: +S.alt.toFixed(3), thrownKg: S.thrownKg, thrown: S.thrown, throws: S.throws, left: S.bodies.length + S.queue.length + S.later.flat().length, chains: S.chains.map(c => c.state), own: Object.keys(S.own).filter(k => S.own[k]), ending: +S.ending.toFixed(2), done: S.done });
  return S;
}
root.BallastSim = { create, KIND, UPGRADES };
if (typeof module !== 'undefined') module.exports = root.BallastSim;
})(typeof globalThis !== 'undefined' ? globalThis : this);
