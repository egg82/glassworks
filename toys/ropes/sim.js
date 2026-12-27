// Cullet: the rules, with no drawing or sound, so a bot can play them in node.
(function (root) {
  const TAU = Math.PI * 2;
  const HUES = ['ruby', 'amber', 'emerald', 'cobalt'];

  // ---- shapes: glassware is a profile spun round its axis. pts = [y, radius] from lip to foot, in px.
  const PROFILES = {
    bottle: { wall: 4, base: 9, pts: [[-60, 12], [-58, 14.5], [-52, 14.5], [-49, 10.5], [-36, 10.5], [-29, 14], [-20, 27], [-10, 32], [0, 33], [44, 33], [54, 31.5], [59, 27], [61, 0]] },
    wine: { wall: 3.6, base: 12, pts: [[-74, 8], [-72, 10.5], [-66, 10.5], [-64, 8], [-34, 9], [-22, 13], [-8, 23], [4, 25.5], [58, 25.5], [66, 24.5], [70, 20], [72, 0]] },
    flask: { wall: 3.4, base: 8, pts: [[-60, 11], [-58, 13], [-54, 12], [-51, 8], [-28, 8.5], [-14, 14], [2, 28], [18, 36], [32, 37], [45, 31], [54, 20], [57, 0]] },
    decanter: { wall: 6, base: 14, facet: 5, pts: [[-70, 0], [-67, 9], [-58, 13.5], [-49, 9], [-46, 7], [-43, 15], [-39, 15], [-35, 9.5], [-24, 10], [-14, 20], [-2, 33], [10, 36], [44, 34], [52, 35], [58, 32], [60, 0]] },
    float: { wall: 4, base: 5, pts: [[-41, 0], [-40, 8], [-36, 17], [-28, 28], [-16, 37], [0, 41], [16, 37], [28, 28], [36, 17], [40, 8], [41, 0]] },
    carboy: { wall: 7, base: 15, pts: [[-98, 41], [-95, 46], [-86, 46], [-82, 40], [-74, 40], [-66, 48], [-54, 65], [-40, 72], [-26, 74], [66, 74], [82, 71], [92, 62], [96, 0]] },
    demijohn: { wall: 9, base: 16, pts: [[-96, 15], [-93, 20], [-84, 20], [-80, 14.5], [-64, 15.5], [-54, 27], [-38, 54], [-18, 70], [6, 75], [36, 73], [62, 62], [80, 45], [88, 32], [91, 0]] },
    // facet 1: a flat pressed slab, not spun
    brick: { wall: 60, base: 0, facet: 1, pts: [[-47, 0], [-46, 54], [-42, 60], [-36, 62], [36, 62], [42, 60], [46, 54], [47, 0]] },
    drop: { wall: 60, base: 0, facet: 3, pts: [[-40, 0], [-34, 5], [-26, 6], [-10, 11], [8, 18], [20, 19], [30, 14], [38, 0]] },
    bead: { wall: 60, base: 0, facet: 3, pts: [[-20, 0], [-16, 12], [-6, 19], [6, 19], [16, 12], [20, 0]] },
    column: { wall: 60, base: 0, facet: 4, pts: [[-90, 7], [-80, 18], [-72, 8], [-58, 10], [-34, 24], [-20, 27], [-6, 14], [4, 10], [12, 25], [26, 32], [40, 22], [52, 9], [62, 14], [72, 9], [80, 0]] },
    cup: { wall: 4, base: 8, facet: 5, pts: [[-14, 24], [-10, 23], [0, 18], [8, 9], [12, 6], [16, 0]] },
  };
  const NAMES = Object.keys(PROFILES);
  // monotone cubic through the points, so shoulders are round and nothing overshoots
  for (const P of Object.values(PROFILES)) {
    const p = P.pts, n = p.length, d = [], m = [];
    for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
    for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
    P.top = p[0][0]; P.foot = p[n - 1][0]; P.max = Math.max(...p.map(q => q[1]));
    P.at = y => {
      if (y < P.top || y > P.foot) return 0; let i = 0; while (i < n - 2 && y > p[i + 1][0]) i++;
      const h = p[i + 1][0] - p[i][0], t = (y - p[i][0]) / h, t2 = t * t, t3 = t2 * t;
      return Math.max(0, (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * p[i + 1][1] + (t3 - t2) * h * m[i + 1]);
    };
    // where a neck meets a body, cells are cut separately
    P.cut = null; for (let y = P.top + 8; y < P.foot; y++) if (P.at(y) > P.max * .62) { if (y - P.top > 22) P.cut = y - 3; break; }
  }
  const one = (k, s = 1) => [{ k, x: 0, y: 0, s }];
  // tough: the sudden change of speed (px/s) that breaks it whole. Half of that breaks it once cracked, 0.42 of it cracks it.
  const SHAPES = {
    bottle: { m: 1.1, tough: 400, worth: 3, cells: 25, parts: one('bottle') },
    wine: { m: 1.0, tough: 380, worth: 3, cells: 25, parts: one('wine') },
    flask: { m: .8, tough: 340, worth: 3, cells: 23, parts: one('flask') },
    decanter: { m: 1.3, tough: 430, worth: 3, cells: 27, parts: one('decanter') },
    float: { m: .8, tough: 340, worth: 3, cells: 23, parts: one('float') },
    carboy: { m: 7, tough: 620, worth: 15, cells: 74, big: true, parts: one('carboy', .85) },
    demijohn: { m: 7, tough: 620, worth: 15, cells: 70, big: true, parts: one('demijohn', .88) },
    brick: { m: 6, tough: 620, worth: 15, cells: 60, big: true, parts: one('brick', .92) },
  };
  // big glass is thick: it takes three harms to break. A landing is one, once; so is a blow of the hammer in the air. At rest one blow
  // finishes it. HOP: how fast it comes back up, px/s
  const LIFE = 3, HOP = [780, 420], HARM = [1, .62, .30], FLING = 1280;
  const SMALL = ['bottle', 'flask', 'wine', 'decanter', 'float'];
  // solid outline: a convex neck and a convex body, or a ball
  const hull = pts => {
    pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const h = [], cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    for (const p of pts) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); }
    const n = h.length + 1; for (const p of pts.slice(0, -1).reverse()) { while (h.length >= n && cr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h;
  };
  for (const [k, S] of Object.entries(SHAPES)) {
    const q = S.parts[0], P = PROFILES[q.k], s = q.s; S.kind = k; S.s = s; S.top = P.top * s; S.foot = P.foot * s; S.wide = P.max * s; S.lift = S.big ? 40 : 24; S.knot = S.top - S.lift;
    const span = (a, b, n) => { const v = []; for (let i = 0; i <= n; i++) { const y = a + (b - a) * i / n, r = Math.max(2, P.at(y) - 1); v.push([-r * s, y * s], [r * s, y * s]); } return { v: hull(v) }; };
    S.solid = k === 'float' ? [{ r: 40, x: 0, y: 0 }] : P.cut ? [span(P.top, P.cut, 3), span(P.cut + 2, P.foot - .5, 5)] : [span(P.top + 1, P.foot - .5, 7)];
    S.R = Math.max(-S.top, S.foot, S.wide) + 2; S.I = S.m * ((S.foot - S.top) ** 2 + (2 * S.wide) ** 2) / 12;
  }
  const FIX = {
    peg: { solid: [{ r: 19, x: 0, y: 0 }], R: 20, soft: .30, e: .55, mu: .05 },
    anvil: { solid: [{ v: [[-54, -24], [70, -24], [50, -6], [-54, -6]] }, { v: [[-26, -6], [26, -6], [40, 28], [-40, 28]] }], R: 78, soft: 3, e: .2, mu: .3 },
    // the pendulum's own point is its pin; it only turns
    hammer: { solid: [{ v: [[-38, 78], [38, 78], [38, 120], [-38, 120]] }], R: 128, soft: 1.15, e: .35, mu: .2, arm: 99 },
    // traps that work by themselves. `on` says where they go; half = half width on the floor
    spikes: { on: 'floor', solid: [], R: 0, half: 105 }, trampoline: { on: 'floor', solid: [], R: 0, half: 105 }, crossbow: { on: 'wall', solid: [], R: 0 },
  };
  const GIFTS = ['anvil', 'hammer', 'spikes', 'anvil', 'crossbow', 'hammer', 'peg', 'anvil'];
  const G = 2100, NEED = 700, PANES = 25, CUTS = 6, REACH = 250, AIM = 92, BEAM = 50, ARM = .58, LONG = .47, BLOW = 3.6, LINGER = 3.4;

  // the crossbow: seconds from shot to shot, seconds of it spent drawing, arrow speed, and how many pieces one goes through
  const BOW = 2.2, DRAW = .95, ARROW = 2600, THROUGH = 3;
  const areaOf = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return Math.abs(a / 2); };
  const centre = p => { let x = 0, y = 0; for (const v of p) { x += v[0]; y += v[1]; } return [x / p.length, y / p.length]; };
  // keep the part of `poly` nearer to a than to b
  function clip(poly, a, b) {
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = b[0] - a[0], ny = b[1] - a[1], out = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const dp = (p[0] - mx) * nx + (p[1] - my) * ny, dq = (q[0] - mx) * nx + (q[1] - my) * ny;
      if (dp <= 0) out.push(p);
      if (dp * dq < 0) { const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    return out;
  }

  // ---- contacts between convex solids. Returns the normal from a to b and up to two points with their depth.
  function place(o) {
    const c = Math.cos(o.a), s = Math.sin(o.a), W = o.w8 || (o.w8 = o.solid.map(q => q.v ? { v: q.v.map(() => [0, 0]), n: q.v.map(() => [0, 0]) } : { r: q.r, x: 0, y: 0 }));
    o.solid.forEach((q, i) => {
      const w = W[i]; if (!q.v) { w.x = o.x + q.x * c - q.y * s; w.y = o.y + q.x * s + q.y * c; return; }
      q.v.forEach((p, j) => { w.v[j][0] = o.x + p[0] * c - p[1] * s; w.v[j][1] = o.y + p[0] * s + p[1] * c; });
      for (let j = 0, n = w.v.length; j < n; j++) { const a = w.v[j], b = w.v[(j + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; w.n[j][0] = dy / l; w.n[j][1] = -dx / l; }
    });
  }
  const face = (A, B) => { // the side of A that B is least behind
    let best = -1e9, at = 0; for (let i = 0; i < A.v.length; i++) { const n = A.n[i], a = A.v[i]; let m = 1e9; for (const p of B.v) { const d = (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1]; if (d < m) m = d; } if (m > best) { best = m; at = i; if (m > 0) break; } } return [best, at];
  };
  function touch(A, B) {
    if (!A.v && !B.v) { const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), r = A.r + B.r; if (d >= r) return null; const n = d > .01 ? [dx / d, dy / d] : [0, 1]; return { n, p: [[A.x + n[0] * A.r, A.y + n[1] * A.r, r - d]] }; }
    if (!A.v) { const t = touch(B, A); if (t) t.n = [-t.n[0], -t.n[1]]; return t; }
    if (!B.v) {
      let best = -1e9, at = 0; for (let i = 0; i < A.v.length; i++) { const d = (B.x - A.v[i][0]) * A.n[i][0] + (B.y - A.v[i][1]) * A.n[i][1]; if (d > best) { best = d; at = i; } } if (best > B.r) return null;
      const a = A.v[at], b = A.v[(at + 1) % A.v.length], ex = b[0] - a[0], ey = b[1] - a[1], t = ((B.x - a[0]) * ex + (B.y - a[1]) * ey) / (ex * ex + ey * ey); let n = [A.n[at][0], A.n[at][1]], d = best;
      if (best > 0 && (t < 0 || t > 1)) { const q = t < 0 ? a : b, dx = B.x - q[0], dy = B.y - q[1]; d = Math.hypot(dx, dy); if (d >= B.r) return null; n = [dx / d, dy / d]; }
      return { n, p: [[B.x - n[0] * B.r, B.y - n[1] * B.r, B.r - d]] };
    }
    const [da, ia] = face(A, B); if (da > 0) return null; const [db, ib] = face(B, A); if (db > 0) return null;
    const flip = db > da + .5, R = flip ? B : A, I = flip ? A : B, i = flip ? ib : ia, n = R.n[i], a = R.v[i], b = R.v[(i + 1) % R.v.length], tx = -n[1], ty = n[0];
    let m = 1e9, k = 0; for (let j = 0; j < I.n.length; j++) { const d = I.n[j][0] * n[0] + I.n[j][1] * n[1]; if (d < m) { m = d; k = j; } }
    const pa = a[0] * tx + a[1] * ty, pb = b[0] * tx + b[1] * ty, lo = Math.min(pa, pb), hi = Math.max(pa, pb), c0 = I.v[k], c1 = I.v[(k + 1) % I.v.length], s0 = c0[0] * tx + c0[1] * ty, s1 = c1[0] * tx + c1[1] * ty, out = [];
    const at = s => { const f = Math.abs(s1 - s0) < 1e-6 ? 0 : Math.max(0, Math.min(1, (s - s0) / (s1 - s0))); return [c0[0] + (c1[0] - c0[0]) * f, c0[1] + (c1[1] - c0[1]) * f]; };
    for (const s of [Math.max(lo, Math.min(hi, s0)), Math.max(lo, Math.min(hi, s1))]) { const q = at(s), d = -((q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1]); if (d > 0) out.push([q[0], q[1], d]); }
    return out.length ? { n: flip ? [-n[0], -n[1]] : [n[0], n[1]], p: out } : null;
  }
  const cross = (a, b, c, d) => { // where ab meets cd: how far along ab, and along cd
    const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], k = rx * sy - ry * sx; if (Math.abs(k) < 1e-9) return null;
    const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / k, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / k; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null;
  };

  class Sim {
    constructor(W, H, on = {}, seed = 1) {
      this.on = on; this.seed = seed >>> 0; this.bank = 0; this.shift = 0; this.time = 0; this.long = false; this.dressed = true; // dressed: also move the loose rope ends
      this.fix = [{ type: 'peg', at: 2 }, { type: 'peg', at: 6 }, { type: 'spikes', at: null }, { type: 'trampoline', at: null }, { type: 'crossbow', at: null }]; this.arrows = []; this.things = [];
      this.stats = { broken: 0, shards: 0, hung: 0, best: 0 }; this.resize(W, H); this.hang();
    }
    rnd() { let t = this.seed = this.seed + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
    // a separate copy, for trying a cut out
    copy() { const { on, ...d } = this; return Object.assign(Object.create(Sim.prototype), structuredClone(d), { on: {}, dressed: false }); }
    get need() { return NEED; } get panes() { return Math.min(PANES, Math.floor(this.bank / NEED * PANES + 1e-6)); } get whole() { return this.bank >= NEED; }
    // the hammer is swung from the floor, so it reaches only so high
    // drawn, a crossbow waits: it looses when something falling is about to cross its line
    sees(h) {
      return this.pieces.some(p => { const d = (p.x - h.x) * h.dir, s = Math.max(0, d - 130) / ARROW; return p.free && d > 150 && Math.abs(p.vy) > 60 && Math.abs(p.y + p.vy * s + G * s * s / 2 - h.y) < p.sh.foot * .55; });
    }
    get reach() { return this.H * (this.long ? LONG : ARM); }
    resize(W, H) {
      this.W = W; this.H = H; this.floor = H - 6; this.cw = 8; this.heap = new Float32Array(Math.ceil(W / this.cw) + 1); this.bed();
      this.sockets = []; for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) this.sockets.push({ x: W * (.5 + (c - 2) * .172 + (r ? .043 : -.043)), y: H * (r ? .775 : .650), on: 'air' }); for (const f of [.15, .30, .70, .85]) this.sockets.push({ x: W * f, y: H - this.top(W * f), on: 'floor' }); for (const x of [36, W - 36]) this.sockets.push({ x, y: H * .745, on: 'wall' });
    }
    // the old stock the shift starts with: a thin bed, banked up at both sides
    bed() { const n = this.heap.length; for (let i = 0; i < n; i++) { const a = Math.abs(i / (n - 1) * 2 - 1); this.heap[i] = 40 + 150 * Math.max(0, a - .50) ** 1.5 * 2.2 + 7 * Math.sin(i * .21) + 5 * Math.sin(i * .53 + 1); } }

    // ---- hanging the glass, all of it above the hammer's reach
    hang() {
      const d = this.dressed; this.dressed = false; this.phase = 'still';
      for (let k = 0; k < 80; k++) { this.rig(); let ok = true; for (let i = 0; i < 150 && ok; i++) { this.tick(1 / 120); if (this.touched || this.pieces.some(p => p.x < p.sh.wide + 8 || p.x > this.W - p.sh.wide - 8 || p.y + p.sh.foot > this.H * ARM - 8)) ok = false; } this.tries = k + 1; if (ok) break; }
      this.dressed = d; for (const p of this.pieces) { p.vx = p.vy = p.w = 0; }
      this.phase = 'place'; this.cuts = CUTS; this.haul = 0; this.broke = 0; this.hung = this.pieces.length; this.by = { glass: 0, fix: 0, floor: 0, hammer: 0 }; this.log = []; this.cutAge = 9; this.breakAge = 9; this.rest = 0; this.chain = 0; this.stroke = null; this.wait = 0;
      this.build();
    }
    glass(kind, x, y) { const sh = SHAPES[kind], p = { kind, sh, solid: sh.solid, R: sh.R, x, y, a: 0, vx: 0, vy: 0, w: 0, im: 1 / sh.m, ii: 1 / sh.I, bm: 1 / sh.m, hue: Math.floor(this.rnd() * 4), seed: this.rnd() * 97, cells: null, sites: null, life: sh.big ? LIFE : 1, hops: 0, landed: false, hurt: 0, cool: 0, doom: 0, dead: false, free: false, id: this.pieces.length }; this.pieces.push(p); return p; }
    // ends are [body, x, y] in the body's own frame, or [null, x, y] in the room
    rope(a, c, via = null) { const r = { a, c, via, L: 0, on: true }; r.L = this.span(r); this.ropes.push(r); return r; }
    small() { return SMALL[Math.floor(this.rnd() * 5)]; }
    thick(n = 3) { return ['carboy', 'demijohn', 'brick'][Math.floor(this.rnd() * n)]; }
    rig() {
      this.pieces = []; this.ropes = []; this.shards = []; this.tails = []; this.wheels = []; this.arrows = []; this.bed();
      const R = (a, b) => a + this.rnd() * (b - a), n = Math.max(4, Math.floor((this.W - 90) / 160)), pitch = (this.W - 90) / n, X = c => 45 + pitch * (c + .5), k = Math.min(.86, this.H / 900), Y = v => BEAM + (v - BEAM) * k;
      const drop = (kind, x, y) => { const p = this.glass(kind, x, Y(y)); this.rope([null, x, BEAM], [p, 0, p.sh.knot]); return p; };
      const tie = (up, kind, gap) => { const s = SHAPES[kind], p = this.glass(kind, up.x, up.y + up.sh.foot + gap - s.knot); this.rope([up, 0, up.sh.foot - 2], [p, 0, s.knot]); return p; };
      const wide = { swing: 4, pulley: 3, jar: 1, one: 1, stack: 1 }, set = n >= 8 ? ['swing', 'pulley'] : [this.rnd() < .5 ? 'swing' : 'pulley']; let left = n - set.reduce((a, q) => a + wide[q], 0);
      let jars = n >= 12 ? 3 : n >= 8 ? 1 : 0; while (left-- > 0) set.push(jars-- > 0 ? 'jar' : this.rnd() < .5 ? 'stack' : 'one');
      for (let i = set.length; i-- > 1;) { const j = Math.floor(this.rnd() * (i + 1)); [set[i], set[j]] = [set[j], set[i]]; }
      let c = 0; for (const g of set) {
        const flip = this.rnd() < .5, w = wide[g], at = i => X(flip ? c + w - 1 - i : c + i), s = flip ? -1 : 1;
        if (g === 'one') { if (this.rnd() < .35) { const x = at(0), p = this.glass(this.small(), x, Y(R(230, 400))); this.rope([null, x - R(35, 60), BEAM], [p, 0, p.sh.knot]); this.rope([null, x + R(35, 60), BEAM], [p, 0, p.sh.knot]); } else drop(this.small(), at(0), R(210, 420)); }
        if (g === 'stack') tie(drop(this.small(), at(0), R(195, 225)), this.small(), R(14, 40));
        if (g === 'jar') { const p = drop(this.thick(), at(0), R(225, 260)); if (this.rnd() < .6) tie(p, this.small(), 10); }
        // a jar held up to one side on a long rope: cut the short one and it swings through its neighbours
        if (g === 'swing') { const p = this.glass(this.thick(2), at(0) + s * 6, Y(R(272, 292))); this.rope([null, p.x - s * 46, BEAM], [p, 0, p.sh.knot]); this.rope([null, at(1.95), BEAM], [p, 0, p.sh.knot]); drop(this.small(), at(1.12), R(395, 425)); drop(this.small(), at(2), R(400, 435)); if (this.rnd() < .7) drop(this.small(), at(3), R(350, 420)); else tie(drop(this.small(), at(3), R(195, 215)), this.small(), 20); }
        // a small piece balanced against a held jar: let the jar go and the small one is snatched up into the wheel
        if (g === 'pulley') { const a = at(0), b = at(2), p = this.glass(this.small(), a, Y(R(370, 420))), q = this.glass(this.thick(2), b, Y(R(250, 275))), V = [[a, BEAM + 26], [b - s * 10, BEAM + 26]]; this.wheels.push(...V); this.rope([p, 0, p.sh.knot], [q, 0, q.sh.knot], V); this.rope([null, b + s * 34, BEAM], [q, 0, q.sh.knot]); drop(this.small(), at(1), R(260, 400)); }
        c += w;
      }
    }
    // ---- fixtures
    build() { this.things = []; for (const f of this.fix) if (f.at !== null) { const F = FIX[f.type], s = this.sockets[f.at], h = f.type === 'hammer', o = { type: f.type, solid: F.solid, R: F.R, x: s.x, y: s.y, a: h ? 1.1 : 0, vx: 0, vy: 0, w: 0, im: 0, ii: h ? 1 / (6 * F.arm ** 2) : 0, bm: h ? 1 / 6 : 0, hit: 0, at: f.at, dir: s.x < this.W / 2 ? 1 : -1, t: .9, pull: 0, since: 9, hx: 0 }; place(o); this.things.push(o); } }
    move(i, at) { const f = this.fix[i]; if (this.phase !== 'place' || at !== null && this.sockets[at].on !== (FIX[f.type].on || 'air')) return false; const o = at === null ? null : this.fix.find(q => q !== f && q.at === at); if (o) o.at = f.at; f.at = at; this.build(); return true; }
    next() { this.shift++; const g = GIFTS[this.shift - 1]; if (g) this.fix.push({ type: g, at: null }); this.hang(); return g; }

    // ---- ropes
    end(e) { const b = e[0]; if (!b) return [e[1], e[2]]; if (b.limp && e[2] === b.sh.knot) return [b.limp.x, b.limp.y]; const c = Math.cos(b.a), s = Math.sin(b.a); return [b.x + e[1] * c - e[2] * s, b.y + e[1] * s + e[2] * c]; }
    path(r) { return [this.end(r.a), ...(r.via || []), this.end(r.c)]; }
    span(r) { const p = this.path(r); let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; }
    across(x0, y0, x1, y1) { const out = []; for (const r of this.ropes) { const p = this.path(r); for (let i = 1; i < p.length; i++) { const u = cross([x0, y0], [x1, y1], p[i - 1], p[i]); if (u) { out.push({ r, i, t: u[0], x: x0 + (x1 - x0) * u[0], y: y0 + (y1 - y0) * u[0] }); break; } } } return out.sort((a, b) => a.t - b.t); }
    // A stroke of flame parts every rope it crosses, at once. The first rope spends one flame; from there it carries REACH further.
    begin() { this.stroke = { left: Infinity, n: 0 }; }
    get canCut() { return (this.phase === 'place' || this.phase === 'cut') && (this.cuts > 0 || !!(this.stroke && this.stroke.n)); }
    slice(x0, y0, x1, y1) {
      const S = this.stroke; if (!S || !this.canCut || S.left <= 0) return 0; const l = Math.hypot(x1 - x0, y1 - y0); if (l < .01) return 0; let n = 0;
      for (const h of this.across(x0, y0, x1, y1)) {
        if (h.t * l > S.left) break; if (!S.n) { S.left = h.t * l + REACH; this.phase = 'cut'; this.cuts--; this.cutAge = 0; this.log.push({ at: this.time, last: null, broke: 0, worth: 0 }); }
        S.n++; n++; this.part(h.r, h.i, h.x, h.y, (x1 - x0) / l, (y1 - y0) / l); this.on.part && this.on.part(h.x, h.y, S.n);
      }
      S.left -= l; return n;
    }
    cut(x0, y0, x1, y1) { this.begin(); const n = this.slice(x0, y0, x1, y1); this.stroke = null; return n; }
    part(r, i, x, y, kx, ky) { if (!r.on) return; r.on = false; this.ropes = this.ropes.filter(q => q !== r); const p = this.path(r); this.tail(r.a, [...p.slice(0, i), [x, y]], kx, ky, 1); this.tail(r.c, [[x, y], ...p.slice(i)].reverse(), kx, ky, 1); this.loose(); }
    // free: nothing it hangs from leads back to the beam
    loose() { const held = new Set(); for (let k = 0; k < 4; k++) for (const r of this.ropes) { const a = r.a[0], c = r.c[0]; if (!a || held.has(a)) held.add(c); if (r.via && held.has(c)) held.add(a); } for (const p of this.pieces) p.free = !held.has(p); }
    tail(end, path, kx, ky, hot) {
      if (!this.dressed) return; const seg = 13, pts = [], n = path.length; let need = 0, l = 0;
      for (let i = 1; i < n; i++) { const a = path[i - 1], b = path[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); while (need <= l + d) { const f = d ? (need - l) / d : 0; pts.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f }); need += seg; } l += d; }
      if (pts.length < 2) return; const m = pts.length - 1, a = pts[m - 1], b = pts[m], d = Math.hypot(a.x - b.x, a.y - b.y) || 1; // the pull goes out of it: the end jumps back along itself and across
      pts.forEach((q, i) => { const f = (i / m) ** 2; q.vx = ((a.x - b.x) / d * 420 + kx * 260 + (this.rnd() - .5) * 200) * f; q.vy = ((a.y - b.y) / d * 420 + ky * 260) * f; }); this.tails.push({ end, pts, seg, t: 0, hot });
    }
    whip(dt) {
      for (const p of this.pieces) if (p.free && !this.ropes.some(r => r.a[0] === p && r.a[2] === p.sh.knot || r.c[0] === p && r.c[2] === p.sh.knot)) {
        const c = Math.cos(p.a), s = Math.sin(p.a), v = p.sh.top + 13, nx = p.x - v * s, ny = p.y + v * c, R = p.sh.lift + 12; if (!p.limp) { const e = this.end([p, 0, p.sh.knot]); p.limp = { x: e[0], y: e[1], vx: p.vx, vy: p.vy }; }
        const k = p.limp, ox = k.x, oy = k.y; k.vx *= 1 - 2 * dt; k.vy = k.vy * (1 - 2 * dt) + G * dt; k.x += k.vx * dt; k.y += k.vy * dt; const dx = k.x - nx, dy = k.y - ny, d = Math.hypot(dx, dy) || 1; if (d > R) { k.x = nx + dx / d * R; k.y = ny + dy / d * R; } k.vx = (k.x - ox) / dt; k.vy = (k.y - oy) / dt;
      }
      for (const T of this.tails) {
        T.t += dt; const P = T.pts, dead = T.end[0] && T.end[0].dead, top = !T.end[0], damp = Math.exp(-dt * (top ? 1.6 : 1.1));
        for (const q of P) { q.vy += G * dt; q.vx *= damp; q.vy *= damp; q.ox = q.x; q.oy = q.y; q.x += q.vx * dt; q.y += q.vy * dt; }
        for (let k = 0; k < 7; k++) { if (!dead) { const e = this.end(T.end); P[0].x = e[0]; P[0].y = e[1]; } for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; if (d <= T.seg) continue; const f = (d - T.seg) / d, s = i === 1 && !dead ? 1 : .5; if (s < 1) { a.x += dx * f * .5; a.y += dy * f * .5; } b.x -= dx * f * s; b.y -= dy * f * s; } }
        for (const q of P) { const y = this.H - this.top(q.x) - 3; if (!top && q.y > y) { q.y = y; q.ox += (q.x - q.ox) * .8; } q.vx = (q.x - q.ox) / dt; q.vy = (q.y - q.oy) / dt; }
      }
    }

    // ---- the hammer. The aim is generous, more so for glass on the move: it allows for where that was a moment ago and will be in a moment.
    // Anything small, or lying still, goes at one blow. Thick glass caught in the air flies off the way it was hit, and breaks what it meets.
    lying(p) { return p.free && p.bed && Math.hypot(p.vx, p.vy) < 140; }
    near(x, y) {
      const top = this.reach, out = []; if (y < top) return out;
      for (const p of this.pieces) if (!p.doom && p.y + p.sh.foot > top) { let d = 1e9; for (const k of [-.10, -.05, 0, .05, .10]) { const px = p.x + p.vx * k, py = p.y + p.vy * k, c = Math.cos(p.a), s = Math.sin(p.a); for (const v of [p.sh.top * .6, 0, p.sh.foot * .55]) d = Math.min(d, Math.hypot(px - v * s - x, py + v * c - y) - p.sh.wide * .9); } if (d < (this.lying(p) ? 78 : AIM)) out.push([d, p]); }
      return out.sort((a, b) => a[0] - b[0]);
    }
    strike(x, y, dx = 0, dy = 0) {
      const top = this.reach, near = this.near(x, y), l = Math.hypot(dx, dy); let n = 0, ax = x, ay = y;
      for (const [d, p] of near) {
        if (n && d > 34) break; const still = this.lying(p), fly = p.sh.big && !still; let ux = l > 150 ? dx / l : -.86, uy = l > 150 ? dy / l : -.35;
        if (fly) { ux = l > 250 ? dx / l : Math.max(-1, Math.min(1, (p.x - x) / p.sh.wide)) * .8; uy = (l > 250 ? dy / l : -.7) - .6; if (uy > -.3) uy = -.3; const m = Math.hypot(ux, uy); ux /= m; uy /= m; }
        const bx = p.x - ux * p.sh.wide * .8, by = Math.max(top, Math.min(p.y + p.sh.foot, Math.max(p.y + p.sh.top, y))); if (!n++ && !still) { ax = bx; ay = by; }
        if (fly) { p.vx = p.vx * .2 + ux * FLING; p.vy = Math.min(0, p.vy) * .2 + uy * FLING; p.w = Math.max(-9, Math.min(9, ux * 5 + (this.rnd() - .5) * 5)); p.hops = Math.min(p.hops, 1); } else { const k = p.sh.big ? 150 : 420; p.vx += ux * k; p.vy += uy * k; p.w -= ux * (by - p.y) * .02; }
        p.cool = 0; this.strain(p, p.sh.tough * (p.sh.big ? .8 : 1.6), bx, by, 'hammer', fly ? 1 : p.life);
      }
      this.on.strike && this.on.strike(x, y, n, ax, ay); return n;
    }
    // ---- breaking. The hit decides: the change of speed it forces on the glass.
    strain(p, dv, x, y, by, harm = 0) {
      if (p.sh.big) return this.wear(p, dv, x, y, by, harm);
      if (p.doom || p.dead || this.phase === 'still') return false; const T = p.sh.tough, go = dv >= T * (p.cells ? .5 : 1); if (by === 'fix') p.met = true;
      if (p.cool > 0 || !go && (p.cells || dv < T * .42)) return false;
      const c = Math.cos(p.a), s = Math.sin(p.a), dx = x - p.x, dy = y - p.y; this.crack(p, dx * c + dy * s, dy * c - dx * s); p.hurt = 1; p.cool = .10;
      if (go) { p.doom = p.sh.big ? .075 : .040; p.blow = { x, y, dv, by: by === 'floor' && p.met ? 'fix' : by }; } // seen cracked for an instant, then it goes
      this.on.crack && this.on.crack(p, x, y, go); return go;
    }
    // thick glass is worn down, one harm at a time. Returns whether it gives way
    wear(p, dv, x, y, by, harm) {
      if (p.doom || p.dead || this.phase === 'still') return false; if (by === 'fix') p.met = true;
      if (!harm) { if (by === 'floor' || p.cool > 0 || dv < p.sh.tough * (by === 'fix' ? .7 : 1)) return false; harm = 1; }
      p.life -= harm; const go = p.life <= 0, c = Math.cos(p.a), s = Math.sin(p.a), dx = x - p.x, dy = y - p.y; this.crack(p, dx * c + dy * s, dy * c - dx * s); p.hurt = 1; p.cool = .25;
      if (go) { p.doom = .075; p.blow = { x, y, dv, by }; } this.on.crack && this.on.crack(p, x, y, go); return go;
    }
    // it comes down whole, cracks, and tumbles back up, twice at most
    land(p, x, y) {
      const v = p.vy; if (v < 240 || p.hops > 1) return false;
      if (!p.landed && v > 500) { p.landed = true; this.strain(p, v, x, y, 'floor', 1); } this.on.land && this.on.land(p, x, y, v); if (p.doom) return true;
      const side = p.x < this.W * .15 ? 1 : p.x > this.W * .85 ? -1 : this.rnd() < .5 ? -1 : 1;
      p.vy = -HOP[p.hops++] * Math.min(1, v / 1100) * (.94 + this.rnd() * .12); p.vx = p.vx * .35 + side * (40 + this.rnd() * 130); p.w = side * (1.2 + this.rnd() * 3.2); return true;
    }
    // cut a piece into cells around the point it was hit; each cell remembers where in the vessel it came from
    crack(p, hx, hy) {
      const cells = [], bands = [], more = p.sh.big ? HARM[Math.max(0, p.life)] : 1, had = p.sites || (p.sites = []); // harmed again, the old cracks stay and new ones run between them
      for (const part of p.sh.parts) {
        const P = PROFILES[part.k];
        for (const [y0, y1] of P.cut ? [[P.top, P.cut], [P.cut, P.foot]] : [[P.top, P.foot]]) {
          let r = 0; for (let y = y0; y <= y1; y += 1) r = Math.max(r, P.at(y)); r += .5;
          bands.push({ part, P, r, y0, y1, a: r * (y1 - y0) * part.s * part.s });
        }
      }
      const total = bands.reduce((a, b) => a + b.a, 0);
      for (const [b, { part, P, r, y0, y1, a }] of bands.entries()) {
        const k = Math.max(p.sh.parts.length > 1 ? 1 : 3, Math.round(p.sh.cells * more * a / total)), sites = had[b] || (had[b] = []), poly = [[-r, y0], [r, y0], [r, y1], [-r, y1]];
        const lx = (hx - part.x) / part.s, ly = (hy - part.y) / part.s;
        for (let i = sites.length; i < k; i++) {
          const y = y0 + (y1 - y0) * this.rnd(); let s = [(this.rnd() * 2 - 1) * P.at(y), y];
          if (i % 5 > 1) { const q = i % 5 === 2 ? .45 : .74; s = [s[0] + (Math.max(-r, Math.min(r, lx)) - s[0]) * q, s[1] + (Math.max(y0, Math.min(y1, ly)) - s[1]) * q]; }
          sites.push(s);
        }
        sites.forEach((s, i) => {
          let q = poly; for (let j = 0; j < sites.length && q.length > 2; j++) if (j !== i) q = clip(q, s, sites[j]);
          if (q.length < 3) return;
          // its true outline is cut by the profile when drawn; weight and centre come from the part inside
          const inn = q.map(v => { const w = P.at(v[1]) + 1; return [Math.max(-w, Math.min(w, v[0])), v[1]]; });
          const ar = areaOf(inn) * part.s * part.s; if (ar < 5) return; const m = centre(inn);
          cells.push({ m, a: ar, v: q.map(w => [w[0] - m[0], w[1] - m[1]]), k: part.k, s: part.s, ox: part.x, oy: part.y, hue: part.hue === undefined ? p.hue : part.hue, tl: (this.rnd() - .5) * .5, ph: this.rnd() * TAU });
        });
      }
      p.cells = cells;
    }
    shatter(p) {
      p.dead = true; const S = p.sh, b = p.blow, co = Math.cos(p.a), si = Math.sin(p.a), dust = b.by === 'hammer';
      this.chain = this.breakAge < 1 ? this.chain + 1 : 1; const worth = dust ? S.worth * (S.big ? 2 : 1) / 3 : S.worth + Math.min(5, this.chain - 1);
      this.haul += worth; this.bank += worth; this.broke++; this.by[b.by]++; this.stats.broken++; this.stats.shards += p.cells.length; this.breakAge = 0; this.stats.best = Math.max(this.stats.best, this.chain);
      const g = this.log[this.log.length - 1]; if (g && !dust) { g.last = this.time - g.at; g.broke++; g.worth += worth; }
      const push = .70 + Math.min(1.6, b.dv / 650), mid = p.cells.reduce((a, c) => a + c.a, 0) / p.cells.length, room = Math.max(0, 1 - this.shards.length / 1600);
      p.cells.forEach((c, i) => {
        if (room < .3 && i % 2) return; const u = c.m[0] * c.s, v = c.m[1] * c.s, rx = u * co - v * si, ry = u * si + v * co, x = p.x + rx, y = p.y + ry, dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy) + 16, f = (130 + this.rnd() ** 2 * 560) * push * (S.big ? 1.25 : 1) * Math.min(1.9, Math.max(.6, (mid / c.a) ** .4));
        this.shards.push({ x, y, vx: (p.vx - p.w * ry) * .9 + dx / d * f + (this.rnd() - .5) * 120, vy: (p.vy + p.w * rx) * .9 + dy / d * f - 40 - this.rnd() * 130, rot: p.a, vr: p.w * .6 + (this.rnd() - .5) * 12, th: c.tl, vt: (this.rnd() < .5 ? -1 : 1) * (3 + this.rnd() * 14), ph: c.ph, z: 1, vz: !this.flat && this.rnd() < (S.big ? .10 : .05) * room ? 1.1 + this.rnd() * 1.8 : 0, m: c.m, k: c.k, s: c.s, v: c.v, a: c.a, hue: c.hue, t: 0, sharp: S.big ? .5 : 0, from: p.id, seed: p.seed });
      });
      for (const r of this.ropes.filter(r => r.a[0] === p || r.c[0] === p)) { const path = this.path(r), first = r.a[0] === p; if (first) path.reverse(); r.on = false; this.tail(first ? r.c : r.a, path, 0, 0, 0); }
      this.ropes = this.ropes.filter(r => r.on); this.pieces = this.pieces.filter(q => q !== p); this.loose(); this.on.shatter && this.on.shatter(p, b, worth);
    }

    // ---- the traps
    traps(dt) {
      for (const h of this.things) {
        h.since += dt; const F = FIX[h.type]; if (F.on === 'floor') h.y = this.H - (this.top(h.x - 60) + this.top(h.x) + this.top(h.x + 60)) / 3;
        if (F.on !== 'wall') continue; const was = h.t; h.t = Math.min(BOW, h.t + dt); if (was < BOW - DRAW && h.t >= BOW - DRAW) this.on.draw && this.on.draw(h, DRAW); h.pull = Math.max(0, Math.min(1, (h.t - BOW + DRAW) / (DRAW - .12)));
        if (h.t >= BOW && this.sees(h)) { h.t = 0; h.since = 0; h.pull = 0; this.arrows.push({ x: h.x + h.dir * 130, y: h.y, d: h.dir, hit: [], t: 0, stuck: false }); this.on.loose && this.on.loose(h); }
      }
      for (const a of this.arrows) {
        a.t += dt; if (a.stuck) continue; const x0 = a.x; a.x += a.d * ARROW * dt; const l = Math.min(x0, a.x) - 6, r = Math.max(x0, a.x) + 6, box = { v: [[l, a.y - 6], [r, a.y - 6], [r, a.y + 6], [l, a.y + 6]], n: [[0, -1], [1, 0], [0, 1], [-1, 0]] };
        for (const p of this.pieces) if (!p.doom && !a.hit.includes(p.id) && Math.abs(p.y - a.y) < p.R && p.x + p.R > l && p.x - p.R < r && a.hit.length < THROUGH && p.w8.some(s => touch(box, s))) { a.hit.push(p.id); p.cool = 0; p.vx += a.d * 160; this.strain(p, p.sh.tough * 1.6, a.x, a.y, 'fix', 2); this.on.pierce && this.on.pierce(a, p); }
        if (a.x < 14 || a.x > this.W - 14) { a.stuck = true; a.t = 0; a.x = a.x < 14 ? 10 : this.W - 10; this.on.stuck && this.on.stuck(a); }
      }
      this.arrows = this.arrows.filter(a => a.stuck ? a.t < 5 : a.hit.length < THROUGH);
    }
    // glass coming down on spikes breaks, whatever it is; a trampoline throws it back up, and each time further aside
    trap(p) {
      for (const h of this.things) {
        const F = FIX[h.type]; if (F.on !== 'floor' || Math.abs(p.x - h.x) > F.half + p.R) continue; let q = null; for (const s of p.w8) for (const v of s.v || [[s.x, s.y + s.r]]) if (Math.abs(v[0] - h.x) < F.half && (!q || v[1] > q[1])) q = v; if (!q || q[1] < h.y - (h.type === 'spikes' ? 40 : 48)) continue;
        if (h.type === 'spikes') { p.cool = 0; this.strain(p, p.sh.tough * 1.6, q[0], q[1], 'fix', LIFE); h.hit = 1; return true; }
        if (!p.free || p.vy < -50 || p.flung > 5) return false; const n = p.flung = (p.flung || 0) + 1, side = p.x < this.W * .1 ? 1 : p.x > this.W * .9 ? -1 : Math.abs(p.x - h.x) > 25 ? Math.sign(p.x - h.x) : this.rnd() < .5 ? -1 : 1;
        p.vy = -Math.max(1180, Math.min(1560, p.vy * .84)) * .94 ** (n - 1); p.vx = p.vx * .5 + side * (n > 3 ? 420 : (30 + this.rnd() * 60) * n); p.w = side * (1 + this.rnd() * 3); if (n > 4) { p.vy = -700; p.vx = side * 520; } h.since = 0; h.hx = q[0]; this.on.fling && this.on.fling(h, p); return true;
      }
      return false;
    }
    // ---- time
    step(dt) { if (dt < 1e-4) return; const n = Math.max(1, Math.ceil(dt * 170)); for (let i = 0; i < n; i++) this.tick(dt / n); }
    top(x) { const f = Math.max(0, Math.min(this.heap.length - 1.001, x / this.cw)), i = Math.floor(f); return 6 + this.heap[i] + (this.heap[i + 1] - this.heap[i]) * (f - i); }
    tick(dt) {
      this.time += dt; this.touched = false; const B = this.pieces, C = [], calm = this.phase === 'still' || this.phase === 'place';
      for (const p of B) { p.vy += G * dt; const d = p.free ? .05 : .30, r = p.free ? .25 : 1.3; p.vx *= 1 - d * dt; p.vy *= 1 - d * dt; p.w *= 1 - r * dt; p.cool -= dt; p.hurt = Math.max(0, p.hurt - dt * 4.5); p.bed = false; place(p); }
      for (const h of this.things) { h.hit = Math.max(0, h.hit - dt * 5); if (h.ii && !calm) { const L = FIX.hammer.arm, E = .5 * h.w * h.w + G / L * (1 - Math.cos(h.a)), want = G / L * (1 - Math.cos(1.1)); h.w -= G / L * Math.sin(h.a) * dt; h.w += Math.sign(h.w || -1) * Math.min(3, Math.max(-6, (want - E) * .12)) * dt; place(h); } }
      if (this.phase === 'cut') this.traps(dt);
      const meet = (a, b, t, soft, e, mu, by) => {
        let vn = 0, hx = 0, hy = 0; const n = t.n; if (a.sh && b.sh) this.touched = true;
        for (const q of t.p) { const v = (a.vx - a.w * (q[1] - a.y) - b.vx + b.w * (q[1] - b.y)) * n[0] + (a.vy + a.w * (q[0] - a.x) - b.vy - b.w * (q[0] - b.x)) * n[1]; if (v >= vn) { vn = v; hx = q[0]; hy = q[1]; } }
        if (vn > 25 || b.type === 'anvil' && a.free) {
          const J = vn / (a.bm + b.bm), da = this.strain(a, b.type === 'anvil' && a.free ? a.sh.tough * 1.3 + J * a.bm : J * a.bm * soft, hx, hy, by), db = b.sh ? this.strain(b, J * b.bm * soft, hx, hy, by) : false;
          if (vn > 60 && this.on.knock && this.phase !== 'still') this.on.knock(vn, hx, hy, a, b); if (b.type) b.hit = Math.max(b.hit, Math.min(1, vn / 500));
          if (da || db) { // glass that gives way takes the whole blow and hands on only a little of it
            const kick = (o, s, f) => { o.vx += s * n[0] * J * o.im * f; o.vy += s * n[1] * J * o.im * f; if (!o.im && o.ii) o.w += s * ((hx - o.x) * n[1] - (hy - o.y) * n[0]) * J * o.ii * f; };
            kick(a, -1, da ? 1.12 : .30); kick(b, 1, db ? 1.12 : .30); return;
          }
        }
        for (const q of t.p) {
          const ax = q[0] - a.x, ay = q[1] - a.y, bx = q[0] - b.x, by = q[1] - b.y, an = ax * n[1] - ay * n[0], bn = bx * n[1] - by * n[0], tx = -n[1], ty = n[0], at = ax * ty - ay * tx, bt = bx * ty - by * tx;
          const v = (a.vx - a.w * ay - b.vx + b.w * by) * n[0] + (a.vy + a.w * ax - b.vy - b.w * bx) * n[1];
          C.push({ a, b, n, ax, ay, bx, by, an, bn, at, bt, kn: 1 / (a.im + b.im + a.ii * an * an + b.ii * bn * bn), kt: 1 / (a.im + b.im + a.ii * at * at + b.ii * bt * bt), j: 0, f: 0, mu, go: v > 90 ? v * e : 0, pen: q[2], share: t.p.length });
        }
      };
      const still = { x: 0, y: 0, vx: 0, vy: 0, w: 0, im: 0, ii: 0, bm: 0 };
      for (let i = 0; i < B.length; i++) {
        const p = B[i]; if (p.doom) continue;
        for (let j = i + 1; j < B.length; j++) { const q = B[j]; if (p.doom || q.doom || (p.x - q.x) ** 2 + (p.y - q.y) ** 2 > (p.R + q.R) ** 2) continue; for (const s of p.w8) for (const u of q.w8) { if (p.doom || q.doom) break; const t = touch(s, u); if (t) meet(p, q, t, 1, .25, .2, 'glass'); } }
        for (const h of this.things) { if (p.doom || (p.x - h.x) ** 2 + (p.y - h.y) ** 2 > (p.R + h.R) ** 2) continue; const F = FIX[h.type]; for (const s of p.w8) for (const u of h.w8) { if (p.doom) break; const t = touch(s, u); if (t) meet(p, h, t, F.soft, F.e, F.mu, 'fix'); } }
        if (!calm && !p.doom && this.trap(p)) continue;
        // the heap gives: only what is already cracked, or falls very fast, breaks on it
        if (!p.doom && p.y + p.R > this.H - this.top(p.x) - 60) {
          const pts = []; for (const s of p.w8) { let v = s.v; if (!v) { const k = (this.top(s.x + 24) - this.top(s.x - 24)) / 48, l = Math.hypot(k, 1); v = [[s.x + k / l * s.r, s.y + s.r / l]]; } for (const q of v) { const d = q[1] - (this.H - this.top(q[0]) + 7); if (d > 0) pts.push([q[0], q[1], d]); } }
          if (pts.length) { pts.sort((a, b) => b[2] - a[2]); const two = [pts[0]], far = pts.find(q => Math.hypot(q[0] - pts[0][0], q[1] - pts[0][1]) > 14), k = (this.top(p.x + 40) - this.top(p.x - 40)) / 80, l = Math.hypot(k, 1); if (far) two.push(far); p.bed = true; if (!(p.sh.big && p.free && this.land(p, pts[0][0], pts[0][1]))) meet(p, still, { n: [k / l, 1 / l], p: two }, p.flung ? .5 : .31, .12, .6, 'floor'); }
        }
        if (!p.doom && (p.x < p.R || p.x > this.W - p.R)) { let m = null; for (const s of p.w8) for (const v of s.v || [[s.x - s.r, s.y], [s.x + s.r, s.y]]) { const d = p.x < p.R ? -v[0] : v[0] - this.W; if (d > 0 && (!m || d > m[2])) m = [v[0], v[1], d]; } if (m) meet(p, still, { n: [p.x < p.R ? -1 : 1, 0], p: [m] }, .3, .4, .2, 'floor'); }
      }
      // ropes pull, never push
      const T = []; for (const r of this.ropes) {
        const p = this.path(r), n = p.length, l = this.span(r); r.slack = Math.max(0, r.L - l); if (l < r.L - .3) continue; const row = { r, l, e: [], j: 0 };
        for (const [e, q, w] of [[r.a, p[0], p[1]], [r.c, p[n - 1], p[n - 2]]]) if (e[0]) { const d = Math.hypot(q[0] - w[0], q[1] - w[1]) || 1, ux = (q[0] - w[0]) / d, uy = (q[1] - w[1]) / d, o = e[0]; row.e.push({ o, ux, uy, k: (q[0] - o.x) * uy - (q[1] - o.y) * ux }); }
        row.m = 1 / row.e.reduce((s, e) => s + e.o.im + e.o.ii * e.k * e.k, 0); T.push(row);
      }
      for (let it = 0; it < 14; it++) {
        for (const r of T) { let v = Math.min(0, r.l - r.r.L) / dt; for (const e of r.e) v += e.o.vx * e.ux + e.o.vy * e.uy + e.o.w * e.k; const j = Math.max(0, r.j + v * r.m), d = j - r.j; r.j = j; for (const e of r.e) { e.o.vx -= e.ux * d * e.o.im; e.o.vy -= e.uy * d * e.o.im; e.o.w -= e.k * d * e.o.ii; } }
        for (const c of C) {
          const { a, b, n } = c; let rx = a.vx - a.w * c.ay - b.vx + b.w * c.by, ry = a.vy + a.w * c.ax - b.vy - b.w * c.bx, d = (rx * n[0] + ry * n[1] + c.go) * c.kn, j = Math.max(0, c.j + d); d = j - c.j; c.j = j;
          a.vx -= n[0] * d * a.im; a.vy -= n[1] * d * a.im; a.w -= c.an * d * a.ii; b.vx += n[0] * d * b.im; b.vy += n[1] * d * b.im; b.w += c.bn * d * b.ii;
          rx = a.vx - a.w * c.ay - b.vx + b.w * c.by; ry = a.vy + a.w * c.ax - b.vy - b.w * c.bx; d = (rx * -n[1] + ry * n[0]) * c.kt; j = Math.max(-c.mu * c.j, Math.min(c.mu * c.j, c.f + d)); d = j - c.f; c.f = j;
          a.vx += n[1] * d * a.im; a.vy -= n[0] * d * a.im; a.w -= c.at * d * a.ii; b.vx -= n[1] * d * b.im; b.vy += n[0] * d * b.im; b.w += c.bt * d * b.ii;
        }
      }
      for (const p of B) { if (p.bed) { p.w *= 1 - 5 * dt; p.vx *= 1 - 2.5 * dt; } p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.w * dt; }
      if (!calm) for (const h of this.things) if (h.ii) h.a += h.w * dt;
      for (const c of C) { const d = Math.min(8, Math.max(0, c.pen - .6)) * .5 / c.share, s = c.a.im + c.b.im; if (d > 0 && s) { c.a.x -= c.n[0] * d * c.a.im / s; c.a.y -= c.n[1] * d * c.a.im / s; c.b.x += c.n[0] * d * c.b.im / s; c.b.y += c.n[1] * d * c.b.im / s; } }
      for (const r of T) { const x = this.span(r.r) - r.r.L; if (x > 0) for (const e of r.e) { const j = Math.min(12, x) * .6 * r.m; e.o.x -= e.ux * j * e.o.im; e.o.y -= e.uy * j * e.o.im; e.o.a -= e.k * j * e.o.ii; } }
      if (this.phase === 'still') return;
      // snatched up into a wheel
      for (const r of this.ropes) if (r.via) for (const [e, w] of [[r.a, r.via[0]], [r.c, r.via[1]]]) { const q = this.end(e), p = e[0]; if (Math.hypot(q[0] - w[0], q[1] - w[1]) < 24 && p.vy < -60) this.strain(p, -p.vy * 1.4, p.x, p.y + p.sh.top, 'glass'); }
      // caught between two fixtures: after a moment it gives way under its own weight
      for (const p of B) { p.jam = p.free && !p.bed && Math.hypot(p.vx, p.vy) < 45 ? (p.jam || 0) + dt : 0; if (p.jam > .35) this.strain(p, p.sh.tough * 1.3, p.x, p.y + p.sh.foot * .8, 'fix'); }
      for (const p of B) if (p.doom && (p.doom -= dt) <= 0) this.shatter(p);
      this.fly(dt); if (this.dressed) this.whip(dt);
      if (this.phase !== 'cut') return; this.cutAge += dt; this.breakAge += dt;
      if (this.cuts > 0 && this.ropes.length) return;
      const busy = this.pieces.some(p => p.doom || (p.free ? Math.hypot(p.vx, p.vy) > 45 : this.cutAge < 3.2 && Math.hypot(p.vx, p.vy) > 190)); this.rest = busy ? 0 : this.rest + dt;
      // whole pieces left within reach can still be finished off, for a moment
      const spare = this.pieces.some(p => p.y + p.sh.foot > this.reach && p.free); if (!busy) this.wait += dt;
      if (this.cutAge > .9 && this.breakAge > .7 && this.rest > .25 && !this.shards.length && (!spare || this.wait > LINGER) || this.cutAge > 12) { this.phase = 'done'; this.on.done && this.on.done(); }
    }
    fly(dt) {
      const keep = [], crowd = this.shards.length > 1500;
      for (const s of this.shards) {
        s.t += dt; s.vy += G * .92 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.rot += s.vr * dt; s.th += s.vt * dt; s.z += s.vz * dt;
        if (s.x < 4 || s.x > this.W - 4) { s.vx *= -.35; s.x = Math.max(4, Math.min(this.W - 4, s.x)); }
        if (s.sharp > 0 && s.t > .02) {
          s.sharp -= dt; for (const p of this.pieces) if (p.id !== s.from && !p.doom && p.cutBy !== s.from) { const dx = s.x - p.x, dy = s.y - p.y, r = p.sh.wide + 6; if (dx * dx + dy * dy < r * r) { p.cutBy = s.from; this.strain(p, 60 + Math.hypot(s.vx - p.vx, s.vy - p.vy) * .28, s.x, s.y, 'glass'); s.vx *= .3; s.vy *= .3; s.sharp = 0; break; } }
        }
        if (s.vy > 260 && !s.vz) for (const h of this.things) if (h.type === 'trampoline' && Math.abs(s.x - h.x) < 100 && s.y > h.y - 50 && s.y < h.y) { s.vy *= -.72; s.vx += (this.rnd() - .5) * 160; h.since = Math.min(h.since, .12); h.hx = s.x; }
        if (s.vz) { if (s.y < this.H + 90) keep.push(s); continue; } // thrown toward the eye: falls past in front
        for (const h of this.things) { const dx = s.x - h.x, dy = s.y - h.y, r = h.type === 'peg' ? 22 : h.type === 'anvil' ? 30 : 0; if (r && dx * dx + dy * dy < r * r) { const d = Math.hypot(dx, dy) || 1, v = (s.vx * dx + s.vy * dy) / d; if (v < 0) { s.vx -= 1.45 * v * dx / d; s.vy -= 1.45 * v * dy / d; } s.x = h.x + dx / d * r; s.y = h.y + dy / d * r; } }
        const c = Math.max(0, Math.min(this.heap.length - 1, Math.round(s.x / this.cw))), top = this.floor - this.heap[c];
        if (s.y >= top || (crowd && s.t > .5)) {
          if (!crowd && s.vy > 420 && this.rnd() < .45) { s.y = top - 1; s.vy *= -.22; s.vx = s.vx * .5 + (this.rnd() - .5) * 90; s.vr *= .6; s.vt *= .6; keep.push(s); continue; }
          s.y = Math.min(s.y, top + 2 + this.rnd() * 7); this.pileUp(c, s.a); this.on.settle && this.on.settle(s);
        } else keep.push(s);
      }
      this.shards = keep;
    }
    pileUp(c, area) {
      const h = this.heap, limit = this.H * 0.3; let add = area / this.cw * 0.62;
      add *= Math.max(0.08, 1 - h[c] / limit); h[c] += add;
      // let steep sides slump
      for (let k = 0, i = c; k < 24; k++) {
        const l = i > 0 ? h[i - 1] : 1e9, r = i < h.length - 1 ? h[i + 1] : 1e9, j = l < r ? i - 1 : i + 1, d = h[i] - Math.min(l, r);
        if (d <= 5) break; h[i] -= d / 2 - 1; h[j] += d / 2 - 1; i = j;
      }
    }
  }
  root.Cullet = { Sim, HUES, SHAPES, PROFILES, NAMES, FIX, GIFTS, CUTS, REACH, BEAM, BLOW, AIM, LIFE, PANES, BOW, NEED, TAU, place, touch };
})(typeof window !== 'undefined' ? window : globalThis);
