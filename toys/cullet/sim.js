// Cullet: the rules, with no drawing or sound, so a bot can play them in node.
(function (root) {
  const TAU = Math.PI * 2;
  const HUES = ['ruby', 'amber', 'emerald', 'cobalt'];

  // The window is the upgrade tree: a centre roundel and eight wedges, set in any order once the centre is in.
  // What a pane costs depends only on how many are already set.
  const PANES = [
    { id: 'grip', name: 'Quick hands', text: 'Strike half again as fast.' },
    { id: 'face', name: 'Wide face', text: 'The hammer reaches further.' },
    { id: 'heavy', name: 'Sledge', text: 'Every strike does triple damage.' },
    { id: 'jars', name: 'Carboys', text: 'Great thick jars join the rail.' },
    { id: 'edges', name: 'Sharp edges', text: 'Flying shards break other glass.' },
    { id: 'ripple', name: 'Shockwave', text: 'Every fourth strike sends out a ring.' },
    { id: 'chand', name: 'Chandelier', text: 'One hangs in every shift.' },
    { id: 'ball', name: 'Wrecking ball', text: 'Swings through every four seconds.' },
    { id: 'reson', name: 'Resonance', text: 'A break rings all glass of its colour.' },
  ];
  const PRICES = [40, 90, 150, 220, 300, 420, 560, 750, 1000];
  const byId = Object.fromEntries(PANES.map(p => [p.id, p]));

  // ---- shapes: glassware is a profile spun round its axis. pts = [y, radius] from lip to foot, in px.
  const PROFILES = {
    bottle: { wall: 4, base: 9, pts: [[-60, 12], [-58, 14.5], [-52, 14.5], [-49, 10.5], [-36, 10.5], [-29, 14], [-20, 27], [-10, 32], [0, 33], [44, 33], [54, 31.5], [59, 27], [61, 0]] },
    wine: { wall: 3.6, base: 12, pts: [[-74, 8], [-72, 10.5], [-66, 10.5], [-64, 8], [-34, 9], [-22, 13], [-8, 23], [4, 25.5], [58, 25.5], [66, 24.5], [70, 20], [72, 0]] },
    flask: { wall: 3.4, base: 8, pts: [[-60, 11], [-58, 13], [-54, 12], [-51, 8], [-28, 8.5], [-14, 14], [2, 28], [18, 36], [32, 37], [45, 31], [54, 20], [57, 0]] },
    decanter: { wall: 6, base: 14, facet: 5, pts: [[-70, 0], [-67, 9], [-58, 13.5], [-49, 9], [-46, 7], [-43, 15], [-39, 15], [-35, 9.5], [-24, 10], [-14, 20], [-2, 33], [10, 36], [44, 34], [52, 35], [58, 32], [60, 0]] },
    float: { wall: 4, base: 5, pts: [[-41, 0], [-40, 8], [-36, 17], [-28, 28], [-16, 37], [0, 41], [16, 37], [28, 28], [36, 17], [40, 8], [41, 0]] },
    carboy: { wall: 7, base: 15, pts: [[-98, 41], [-95, 46], [-86, 46], [-82, 40], [-74, 40], [-66, 48], [-54, 65], [-40, 72], [-26, 74], [66, 74], [82, 71], [92, 62], [96, 0]] },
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
  // brass arms carry candles; the drops hang from them
  const ARMS = [-132, -84, 84, 132], hung = [{ k: 'column', x: 0, y: -18, s: 1, hue: 3 }];
  for (const x of ARMS) { const y = Math.abs(x) > 100 ? 2 : 22; hung.push({ k: 'cup', x, y, s: .85, hue: 1 }, { k: 'drop', x, y: y + 44, s: .72, hue: x < 0 ? 0 : 2 }); }
  for (let i = 0; i < 13; i++) { const a = (i - 6) / 6; hung.push({ k: 'drop', x: a * 104 + (a ? 0 : 0), y: 92 - a * a * 40 + (i % 2) * 13, s: .52 + (i % 2) * .16, hue: [0, 1, 3, 2][i % 4] }); }
  for (const d of [-1, 1]) for (let i = 1; i < 9; i++) { const t = i / 9; hung.push({ k: 'bead', x: d * t * 126, y: -98 + 92 * t + 46 * Math.sin(t * Math.PI) * .8, s: .24, hue: i % 4 }); }
  const SHAPES = {
    bottle: { r: 52, hp: 2, worth: 4, cells: 17, parts: one('bottle') },
    wine: { r: 56, hp: 2, worth: 4, cells: 17, parts: one('wine') },
    flask: { r: 48, hp: 1, worth: 3, cells: 16, parts: one('flask') },
    decanter: { r: 54, hp: 2, worth: 5, cells: 19, parts: one('decanter') },
    float: { r: 41, hp: 1, worth: 3, cells: 16, parts: one('float') },
    carboy: { r: 92, hp: 9, worth: 26, cells: 54, parts: one('carboy') },
    chandelier: { r: 140, hp: 26, worth: 150, cells: 120, parts: hung },
  };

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

  class Sim {
    constructor(W, H, on = {}, rnd = Math.random) {
      this.on = on; this.rnd = rnd;
      this.own = new Set(); this.bank = 0;
      this.stats = { shifts: 0, broken: 0, shards: 0, time: 0 };
      this.resize(W, H); this.phase = 'idle';
      this.pieces = []; this.shards = []; this.haul = 0; this.queue = [];
    }
    has(id) { return this.own.has(id); }
    resize(W, H) {
      this.W = W; this.H = H; this.floor = H - 6;
      const cols = Math.max(3, Math.floor((W - 90) / 150)), rows = Math.max(3, Math.floor((H * 0.6) / 162));
      this.slots = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
        this.slots.push({ x: (W - (cols - 1) * 150) / 2 + c * 150 + (r % 2 ? 34 : -34), y: 142 + r * 162, busy: null, wait: 0 });
      this.cw = 8; this.heap = new Float32Array(Math.ceil(W / this.cw) + 1);
    }
    // ---- tree
    get price() { return PRICES[this.own.size]; }
    canSee(p) { return p.id === 'grip' || this.has('grip'); }
    canBuy(p) { return !this.has(p.id) && this.canSee(p) && this.bank >= this.price; }
    buy(id) { if (!this.canBuy(byId[id])) return false; this.bank -= this.price; this.own.add(id); return true; }
    get whole() { return this.own.size === PANES.length; }
    get rate() { return this.has('grip') ? 5.4 : 3.6; }
    get reach() { return this.has('face') ? 92 : 50; }
    get power() { return this.has('heavy') ? 3 : 1; }
    get length() { return 14; }
    get hooks() { return Math.round(this.slots.length * 0.62); }

    // ---- a shift
    start() {
      this.phase = 'shift'; this.left = this.length; this.extra = 0; this.haul = 0; this.pieces = []; this.shards = []; this.queue = [];
      this.bed(); this.cool = 0; this.strikes = 0; this.ballT = 1.6; this.ball = null; this.combo = 0; this.comboT = 0;
      this.stats.shifts++;
      for (const s of this.slots) { s.busy = null; s.wait = this.rnd() * 0.5; }
      if (this.has('chand')) {
        const c = { x: this.W / 2, y: this.H * 0.33, busy: null }; this.hang(c, 'chandelier');
        for (const q of this.slots) if (Math.hypot(q.x - c.x, q.y - c.y) < 215) q.wait = 1e9;
      }
    }
    // the old stock the shift starts with: a thin bed, banked up at both sides
    bed() { const n = this.heap.length; for (let i = 0; i < n; i++) { const a = Math.abs(i / (n - 1) * 2 - 1); this.heap[i] = 40 + 150 * Math.max(0, a - .40) ** 1.5 * 2.2 + 7 * Math.sin(i * .21) + 5 * Math.sin(i * .53 + 1); } }
    hang(slot, kind) {
      const names = ['bottle', 'flask', 'wine', 'decanter', 'float'];
      kind = kind || (this.has('jars') && this.rnd() < 0.14 ? 'carboy' : names[Math.floor(this.rnd() * 5)]);
      const sh = SHAPES[kind], p = {
        kind, sh, slot, hue: Math.floor(this.rnd() * 4), hp: sh.hp, x: slot.x + (this.rnd() - .5) * 24, home: slot.y + (this.rnd() - .5) * 26,
        seed: this.rnd() * 97, y: -150, swing: (this.rnd() - .5) * 0.1, vs: 0, cells: null, hurt: 0, dead: false,
      };
      slot.busy = p; this.pieces.push(p); return p;
    }
    // cut a piece into cells around the point it was hit; each cell remembers where in the vessel it came from
    crack(p, hx, hy) {
      const cells = [], bands = [];
      for (const part of p.sh.parts) {
        const P = PROFILES[part.k];
        for (const [y0, y1] of P.cut ? [[P.top, P.cut], [P.cut, P.foot]] : [[P.top, P.foot]]) {
          let r = 0; for (let y = y0; y <= y1; y += 1) r = Math.max(r, P.at(y)); r += .5;
          bands.push({ part, P, r, y0, y1, a: r * (y1 - y0) * part.s * part.s });
        }
      }
      const total = bands.reduce((a, b) => a + b.a, 0);
      for (const { part, P, r, y0, y1, a } of bands) {
        const k = Math.max(p.sh.parts.length > 1 ? 1 : 3, Math.round(p.sh.cells * a / total)), sites = [], poly = [[-r, y0], [r, y0], [r, y1], [-r, y1]];
        const lx = (hx - part.x) / part.s, ly = (hy - part.y) / part.s;
        for (let i = 0; i < k; i++) {
          const y = y0 + (y1 - y0) * this.rnd(); let s = [(this.rnd() * 2 - 1) * P.at(y), y];
          if (i % 2) s = [s[0] + (Math.max(-r, Math.min(r, lx)) - s[0]) * 0.45, s[1] + (Math.max(y0, Math.min(y1, ly)) - s[1]) * 0.45];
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
    hit(p, dmg, hx, hy, how) {
      if (p.dead) return;
      const lx = hx - p.x, ly = hy - p.y;
      if (!p.cells) this.crack(p, lx, ly);
      p.hp -= dmg; p.hurt = 1; p.vs += Math.max(-1, Math.min(1, -lx / 40)) * 1.2;
      if (p.hp <= 0) this.shatter(p, hx, hy, how);
      else this.on.crack && this.on.crack(p, how);
    }
    shatter(p, hx, hy, how) {
      p.dead = true; p.slot.busy = null; p.slot.wait = 0.5 + this.rnd() * 0.5;
      this.haul += p.sh.worth; this.bank += p.sh.worth;
      this.combo++; this.comboT = 0.9; this.stats.broken++; this.stats.shards += p.cells.length;
      const force = how === 'hammer' ? 1 : how === 'ball' ? 1.25 : 0.7, big = p.sh.r > 60 ? 1.25 : 1;
      for (const c of p.cells) {
        const x = p.x + c.ox + c.m[0] * c.s, y = p.y + c.oy + c.m[1] * c.s, dx = x - hx, dy = y - hy, d = Math.hypot(dx, dy) + 14, f = (200 + this.rnd() ** 2 * 620) * force * big;
        this.shards.push({
          x, y, vx: dx / d * f + (this.rnd() - .5) * 150, vy: dy / d * f - 100 - this.rnd() * 170, rot: 0, vr: (this.rnd() - .5) * 13,
          th: c.tl, vt: (this.rnd() < .5 ? -1 : 1) * (4 + this.rnd() * 15), ph: c.ph, z: 1, vz: this.rnd() < .1 ? .7 + this.rnd() : 0, m: c.m, k: c.k, s: c.s,
          v: c.v, a: c.a, hue: c.hue, t: 0, sharp: this.has('edges') ? 0.8 : 0, from: p, seed: p.seed,
        });
      }
      this.on.shatter && this.on.shatter(p, hx, hy, how);
      if (this.has('reson') && how !== 'ring') {
        let n = 0; for (const q of this.pieces) if (!q.dead && q !== p && q.hue === p.hue && q.kind !== 'chandelier' && n++ < 8) this.queue.push({ t: 0.06 + n * 0.045, p: q });
        if (n) this.on.ring && this.on.ring(p);
      }
    }
    strike(x, y) {
      this.strikes++;
      const big = this.has('ripple') && this.strikes % 4 === 0, r = this.reach * (big ? 2.6 : 1);
      let n = 0;
      for (const p of [...this.pieces]) if (!p.dead && Math.hypot(p.x - x, p.y - y) < r + p.sh.r * 0.72) { this.hit(p, this.power, x, y, 'hammer'); n++; }
      this.on.strike && this.on.strike(x, y, r, n, big);
      return n;
    }
    // hand: {x, y, down, taps: [{x, y}]}. Holding strikes at the hand's rate; a tap strikes almost at once, and none is lost.
    step(dt, hand) {
      if (this.phase === 'shift') {
        this.stats.time += dt; this.left -= dt; this.cool -= dt;
        const gap = 1 / this.rate;
        if (hand.taps && hand.taps.length && this.cool <= gap - 0.07) { const q = hand.taps.shift(); this.strike(q.x, q.y); this.cool = gap; }
        else if (hand.down && this.cool <= 0) { this.strike(hand.x, hand.y); this.cool = gap; }
        let live = 0; for (const s of this.slots) if (s.busy) live++;
        for (const s of this.slots) if (!s.busy) { s.wait -= dt; }
        if (live < this.hooks) {
          const free = this.slots.filter(s => !s.busy && s.wait <= 0);
          for (let i = live; i < this.hooks && free.length; i++) this.hang(free.splice(Math.floor(this.rnd() * free.length), 1)[0]);
        }
        if (this.has('ball')) this.swingBall(dt);
        if ((this.comboT -= dt) <= 0) this.combo = 0;
        if (this.left <= 0) { this.phase = 'settle'; this.settleT = 0.9; this.ball = null; this.on.bell && this.on.bell(); }
      } else if (this.phase === 'settle') {
        this.settleT -= dt;
        if (this.settleT <= 0 && !this.shards.length) { this.phase = 'done'; this.on.done && this.on.done(); }
      }
      for (const q of this.queue) q.t -= dt;
      const due = this.queue.filter(q => q.t <= 0); this.queue = this.queue.filter(q => q.t > 0);
      for (const q of due) if (this.phase === 'shift') this.hit(q.p, 2, q.p.x, q.p.y, 'ring');
      for (const p of this.pieces) {
        p.y += (p.home - p.y) * Math.min(1, dt * 9); p.hurt = Math.max(0, p.hurt - dt * 5);
        p.vs += (-p.swing * 46 - p.vs * 2.4) * dt; p.swing = Math.max(-.8, Math.min(.8, p.swing + p.vs * dt));
      }
      if (this.pieces.some(p => p.dead)) this.pieces = this.pieces.filter(p => !p.dead);
      this.fly(dt);
    }
    swingBall(dt) {
      if (this.ball) {
        const b = this.ball; b.t += dt / 1.35; const a = (b.dir * (b.t * 2 - 1)) * 1.15, L = this.H * 0.74;
        b.x = this.W / 2 + Math.sin(a) * L * Math.max(1, this.W / this.H * 0.72); b.y = -60 + Math.cos(a) * L;
        for (const p of [...this.pieces]) if (!p.dead && !b.hit.has(p) && Math.hypot(p.x - b.x, p.y - b.y) < 62 + p.sh.r * 0.8) { b.hit.add(p); this.hit(p, 8, b.x, b.y, 'ball'); }
        if (b.t >= 1) this.ball = null;
      } else if ((this.ballT -= dt) <= 0) { this.ballT = 2.65; this.ball = { t: 0, x: -99, y: -99, dir: this.rnd() < .5 ? 1 : -1, hit: new Set() }; this.on.ball && this.on.ball(); }
    }
    fly(dt) {
      const keep = [], hot = this.phase === 'shift';
      const crowd = this.shards.length > 1800;
      for (const s of this.shards) {
        s.t += dt; s.vy += 1500 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.rot += s.vr * dt; s.th += s.vt * dt; s.z += s.vz * dt;
        if (s.x < 4 || s.x > this.W - 4) { s.vx *= -0.35; s.x = Math.max(4, Math.min(this.W - 4, s.x)); }
        if (hot && s.sharp > 0 && s.t > 0.03) {
          s.sharp -= dt;
          for (const p of this.pieces) if (!p.dead && p !== s.from) {
            const dx = s.x - p.x, dy = s.y - p.y, r = p.sh.r * 0.7;
            if (dx * dx + dy * dy < r * r) {
              this.hit(p, 0.4, s.x, s.y, 'shard');
              s.sharp = 0;
              break;
            }
          }
        }
        if (s.vz) { if (s.y < this.H + 90) keep.push(s); continue; } // thrown toward the eye: falls past in front
        const c = Math.max(0, Math.min(this.heap.length - 1, Math.round(s.x / this.cw))), top = this.floor - this.heap[c];
        if (s.y >= top || (crowd && s.t > 0.5)) {
          if (!crowd && s.vy > 420 && this.rnd() < 0.45) { s.y = top - 1; s.vy *= -0.22; s.vx = s.vx * 0.5 + (this.rnd() - .5) * 90; s.vr *= 0.6; s.vt *= 0.6; keep.push(s); continue; }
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
  root.Cullet = { Sim, PANES, HUES, SHAPES, PROFILES, NAMES, ARMS, byId, TAU };
})(typeof window !== 'undefined' ? window : globalThis);
