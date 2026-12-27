// Rules only: no drawing, no sound. Runs in the page and in node.
(function (root) {
  const ICE = 0, GONE = 1, BANK = 2, WATER = 3;
  const H = 100, SPACING = 3.5, FIELD = 0.5, SPEED = 190, TOUGH = 1.3, CALM = 9; // TOUGH: ice strength. CALM: seconds of open water

  const UPGRADES = [
    { id: 'blade', name: 'Long blade', line: 'Longer score' },
    { id: 'maul', name: 'Star maul', line: 'Taps burst' },
    { id: 'split', name: 'Split tip', line: 'Cracks fork' },
    { id: 'swell', name: 'Swell', line: 'Slabs drive cracks' },
  ];

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  class Ice {
    constructor(opts = {}) {
      this.seed = opts.seed ?? 7;
      this.W = Math.max(125, Math.min(225, H * (opts.aspect ?? 1.78)));
      this.H = H;
      this.r = rng(this.seed);
      this.t = 0;
      this.events = [];
      this.queue = [];
      this.tips = [];
      this.floes = [];
      this.waves = [];
      this.pending = [];
      this.drag = null;
      this.actions = 0;
      this.owned = {};
      this.woken = 0;
      this.load(0);
    }
    load(n) { // fresh ice
      this.sheet = n; this.woken = 0;
      this.events.push({ k: 'sheet', n });
      this.queue = []; this.pending = []; this.tips = []; this.waves = []; this.drag = null;
      this.ending = false; this.clearAt = null; this.floes = [];
      this.buildMesh();
      this.buildBands();
      this.buildFloes();
      this.buildLights();
      this.total = this.left = this.cells.filter(c => c.s === ICE).length;
      this.readyAt = this.t + (n ? 1.8 : 0);
      this.changed = this.cracked = true;
    }

    // ---- world -------------------------------------------------------------
    kindAt(x, y) {
      if (y < -2 || y > H + 2 || x < -2) return BANK; // held beyond the frame
      return ICE;
    }
    buildMesh() {
      const r = this.r, sites = [], dy = SPACING * 0.87;
      for (let j = -3; j * dy < H + 9; j++) for (let i = -3; i * SPACING < this.W + 9; i++)
        sites.push([(i + (j & 1) * 0.5 + (r() - 0.5) * 0.85) * SPACING, (j + (r() - 0.5) * 0.85) * dy]);
      const B = 5, gw = Math.ceil((this.W + 40) / B), gh = Math.ceil((H + 40) / B), grid = Array.from({ length: gw * gh }, () => []);
      const gi = (x, y) => Math.max(0, Math.min(gw - 1, Math.floor((x + 20) / B))) + gw * Math.max(0, Math.min(gh - 1, Math.floor((y + 20) / B)));
      sites.forEach((s, i) => grid[gi(s[0], s[1])].push(i));
      this.siteGrid = { B, gw, gh, grid };
      this.sites = sites;
      this.cells = []; this.verts = []; this.edges = [];
      const vkey = new Map(), ekey = new Map();
      for (let i = 0; i < sites.length; i++) {
        const [sx, sy] = sites[i];
        // corner: x, y, neighbour across the side that leaves this corner
        let poly = [[sx - 11, sy - 11, -1], [sx + 11, sy - 11, -2], [sx + 11, sy + 11, -3], [sx - 11, sy + 11, -4]];
        const near = [], cx = Math.floor((sx + 20) / B), cy = Math.floor((sy + 20) / B);
        for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
          const X = cx + a, Y = cy + b;
          if (X >= 0 && Y >= 0 && X < gw && Y < gh) for (const k of grid[X + gw * Y]) if (k !== i) near.push(k);
        }
        const d2 = k => (sites[k][0] - sx) ** 2 + (sites[k][1] - sy) ** 2;
        near.sort((p, q) => d2(p) - d2(q));
        for (const k of near) {
          const nx = sites[k][0] - sx, ny = sites[k][1] - sy, c = (nx * nx + ny * ny) / 2;
          const d = poly.map(p => (p[0] - sx) * nx + (p[1] - sy) * ny - c);
          if (d.every(v => v <= 0)) continue;
          const out = [];
          for (let m = 0; m < poly.length; m++) {
            const p = poly[m], q = poly[(m + 1) % poly.length], a = d[m], b = d[(m + 1) % poly.length];
            const cut = () => { const u = a / (a - b); return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; };
            if (a <= 0) { out.push(p); if (b > 0) out.push([...cut(), k]); } else if (b <= 0) out.push([...cut(), p[2]]);
          }
          poly = out;
        }
        const cell = { i, x: sx, y: sy, s: this.kindAt(sx, sy), v: [], e: [] };
        const rim = poly.some(p => p[2] < 0);
        if (rim && cell.s === ICE) cell.s = BANK;
        this.cells.push(cell);
        if (rim) continue;
        const n = poly.length;
        for (let m = 0; m < n; m++) {
          const key = [i, poly[(m + n - 1) % n][2], poly[m][2]].sort((a, b) => a - b).join();
          let v = vkey.get(key);
          if (v === undefined) { v = this.verts.length; vkey.set(key, v); this.verts.push({ i: v, x: poly[m][0], y: poly[m][1], e: [] }); }
          cell.v.push(v);
        }
        for (let m = 0; m < n; m++) {
          const j = poly[m][2], a = cell.v[m], b = cell.v[(m + 1) % n], key = i < j ? i + ',' + j : j + ',' + i;
          let e = ekey.get(key);
          if (e === undefined) {
            if (a === b) continue;
            e = this.edges.length; ekey.set(key, e);
            const A = this.verts[a], C = this.verts[b];
            this.edges.push({ i: e, a, b, c0: i, c1: j, len: Math.hypot(A.x - C.x, A.y - C.y), cut: false, born: -99, w: 0 });
            A.e.push(e); C.e.push(e);
          }
          cell.e.push(e);
        }
      }
      const vb = Array.from({ length: gw * gh }, () => []);
      this.verts.forEach(v => { v.hx = v.x; v.hy = v.y; vb[gi(v.x, v.y)].push(v.i); });
      this.vertGrid = vb;
    }
    cellAt(x, y) {
      const { B, gw, gh, grid } = this.siteGrid, cx = Math.floor((x + 20) / B), cy = Math.floor((y + 20) / B);
      let best = -1, bd = 1e9;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const X = cx + a, Y = cy + b;
        if (X < 0 || Y < 0 || X >= gw || Y >= gh) continue;
        for (const k of grid[X + gw * Y]) { const s = this.sites[k], d = (s[0] - x) ** 2 + (s[1] - y) ** 2; if (d < bd) { bd = d; best = k; } }
      }
      return best < 0 ? null : this.cells[best];
    }
    vertsNear(x, y, R, fn) {
      const { B, gw, gh } = this.siteGrid;
      const x0 = Math.max(0, Math.floor((x - R + 18) / B)), x1 = Math.min(gw - 1, Math.floor((x + R + 22) / B));
      const y0 = Math.max(0, Math.floor((y - R + 18) / B)), y1 = Math.min(gh - 1, Math.floor((y + R + 22) / B));
      for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) for (const k of this.vertGrid[X + gw * Y]) {
        const v = this.verts[k], d = Math.hypot(v.x - x, v.y - y);
        if (d <= R) fn(v, d);
      }
    }
    solid(e) { // still whole, and could crack
      if (e.cut) return false;
      const a = this.cells[e.c0].s, b = this.cells[e.c1].s;
      return (a === ICE && (b === ICE || b === BANK)) || (b === ICE && a === BANK);
    }
    touchesIce(e) { return this.cells[e.c0].s === ICE || this.cells[e.c1].s === ICE; }
    openVert(v) { // a crack or water already reaches this corner
      let ice = false, open = false;
      for (const k of v.e) { const e = this.edges[k]; if (this.touchesIce(e)) { ice = true; if (!this.solid(e)) open = true; } }
      return ice && open;
    }

    // Stress bands: long curves the crack likes to follow.
    buildBands() {
      const r = this.r, W = this.W, bands = [];
      const add = (n, s, w, f) => { const pts = []; for (let i = 0; i <= n; i++) pts.push(f(i / n)); bands.push({ pts, s, w }); };
      // long sweeps, most running the same way, a few across them
      const sweep = (cx, cy, ang, s, w) => {
        const a = 3 + r() * 5, f = 0.03 + r() * 0.02, p = r() * 6.3, ux = Math.cos(ang), uy = Math.sin(ang), L = W * 0.75;
        add(110, s, w, u => { const q = (u - 0.5) * 2 * L, o = a * Math.sin(q * f + p) + 1.2 * Math.sin(q * 0.1 + p * 2); return [cx + ux * q - uy * o, cy + uy * q + ux * o]; });
      };
      const n = Math.round(W / 38);
      for (let k = 0; k < n; k++) sweep(W * (k + 0.5 + (r() - 0.5) * 0.3) / n, 50, -0.62 + (r() - 0.5) * 0.4, 0.88 + r() * 0.12, 3 + r() * 0.8);
      for (let k = 0; k < n - 1; k++) sweep(W * (k + 0.8 + (r() - 0.5) * 0.3) / n, 50, 0.95 + (r() - 0.5) * 0.6, 0.72 + r() * 0.2, 2.4 + r() * 0.7);
      this.bands = bands;
      const fw = this.fw = Math.ceil(W / FIELD) + 1, fh = this.fh = Math.ceil(H / FIELD) + 1;
      // two strongest bands per grid point: strength, tangent, offset to the centre line, id
      const F = this.field = new Float32Array(fw * fh * 12), tmp = new Float32Array(fw * fh * 5);
      const tint = this.tint = new Float32Array(fw * fh * 4);
      for (let b = 0; b < bands.length; b++) {
        const { pts, s, w } = bands[b], R = w * 2.8;
        tmp.fill(1e9);
        for (let i = 0; i + 1 < pts.length; i++) {
          const [ax, ay] = pts[i], [bx, by] = pts[i + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy, L = Math.sqrt(L2);
          const X0 = Math.max(0, Math.floor((Math.min(ax, bx) - R) / FIELD)), X1 = Math.min(fw - 1, Math.ceil((Math.max(ax, bx) + R) / FIELD));
          const Y0 = Math.max(0, Math.floor((Math.min(ay, by) - R) / FIELD)), Y1 = Math.min(fh - 1, Math.ceil((Math.max(ay, by) + R) / FIELD));
          for (let Y = Y0; Y <= Y1; Y++) for (let X = X0; X <= X1; X++) {
            const px = X * FIELD, py = Y * FIELD, u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
            const ox = ax + dx * u - px, oy = ay + dy * u - py, d = ox * ox + oy * oy, o = (X + Y * fw) * 5;
            if (d < tmp[o]) { tmp[o] = d; tmp[o + 1] = dx / L; tmp[o + 2] = dy / L; tmp[o + 3] = ox; tmp[o + 4] = oy; }
          }
        }
        for (let k = 0; k < fw * fh; k++) {
          const q = k * 5, d = tmp[q]; if (d > R * R) continue;
          const v = s * Math.exp(-d / (w * w)), o = k * 12;
          // light through strained ice: hue turns across the band
          const side = (tmp[q + 3] * tmp[q + 2] - tmp[q + 4] * tmp[q + 1]) / w, env = s * Math.exp(-d / (w * w * 2.1)), h = 0.5 + side * 0.30;
          const hue = c => 0.5 + 0.5 * Math.cos(6.2832 * (h * 0.95 + c));
          tint[k * 4] += env * hue(0.42); tint[k * 4 + 1] += env * hue(0.06) * 0.85; tint[k * 4 + 2] += env * hue(0.74); tint[k * 4 + 3] = Math.max(tint[k * 4 + 3], v);
          let at = -1;
          if (v > F[o]) { for (let m = 0; m < 6; m++) F[o + 6 + m] = F[o + m]; at = o; } else if (v > F[o + 6]) at = o + 6;
          if (at >= 0) { F[at] = v; F[at + 1] = tmp[q + 1]; F[at + 2] = tmp[q + 2]; F[at + 3] = tmp[q + 3]; F[at + 4] = tmp[q + 4]; F[at + 5] = b; }
        }
      }
    }
    at(x, y) {
      const X = Math.max(0, Math.min(this.fw - 1, Math.round(x / FIELD))), Y = Math.max(0, Math.min(this.fh - 1, Math.round(y / FIELD)));
      return (X + Y * this.fw) * 12;
    }
    buildLights() {
      const r = this.r, W = this.W; this.lights = [];
      this.boat = { x: W * 0.36, y: 41, a: -0.52 };
      const put = (x, y, gap) => {
        const c = this.cellAt(x, y);
        if (!c || c.s !== ICE || this.lights.some(l => Math.hypot(l.x - x, l.y - y) < gap)) return;
        this.lights.push({ i: this.lights.length, x, y, cell: c.i, depth: 0.3 + r() * 0.7, hue: r(), woke: null });
      };
      put(this.boat.x - 13, this.boat.y - 7, 3); put(this.boat.x + 12, this.boat.y - 14, 3); put(this.boat.x + 5, this.boat.y + 10, 3);
      const want = Math.round(W * 0.11);
      for (let k = 0; k < 4000 && this.lights.length < want; k++) {
        const x = 7 + r() * W * 0.8, y = 8 + r() * 78;
        if (Math.hypot(x - this.boat.x, y - this.boat.y) > 18) put(x, y, 15);
      }
    }
    // The downstream corner has already gone: a dark channel with big floes lying in it.
    buildFloes() {
      const r = this.r, W = this.W, seeds = [];
      for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) seeds.push([W * 0.52 + (i + (j & 1) * 0.5 + (r() - 0.5) * 0.7) * 19, -4 + (j + (r() - 0.5) * 0.6) * 17]);
      const edge = (x, y) => x / W + (0.5 - y / H) * 0.34 + 0.02 * Math.sin(y * 0.2); // more open toward the top right
      const near = (x, y) => { let a = -1, b = -1, da = 1e9, db = 1e9; seeds.forEach((s, i) => { const d = (s[0] - x) ** 2 + (s[1] - y) ** 2; if (d < da) { db = da; b = a; da = d; a = i; } else if (d < db) { db = d; b = i; } }); return [a, b]; };
      const loose = seeds.map(s => edge(s[0], s[1]) > 0.80), groups = seeds.map(() => []);
      for (const c of this.cells) if (c.s === ICE || (c.s === BANK && c.x > W * 0.5 && c.e.length)) { const [a] = near(c.x, c.y); if (loose[a]) { groups[a].push(c.i); c.s = GONE; } }
      for (const v of this.verts) { // clean straight sides
        const ids = new Set(v.e.flatMap(k => [this.edges[k].c0, this.edges[k].c1]).map(i => near(this.cells[i].x, this.cells[i].y)[0])); if (ids.size < 2 || ![...ids].some(i => loose[i])) continue;
        const [a, b] = near(v.x, v.y), A = seeds[a], B = seeds[b], nx = B[0] - A[0], ny = B[1] - A[1], L = Math.hypot(nx, ny), d = ((v.x - (A[0] + B[0]) / 2) * nx + (v.y - (A[1] + B[1]) / 2) * ny) / L, m = SPACING * 0.62, q = Math.max(-m, Math.min(m, -d));
        v.x += nx / L * q; v.y += ny / L * q;
      }
      for (const p of this.parts()) if (this.falls(p)) for (const i of p.cells) this.cells[i].s = GONE;
      groups.forEach((cells, i) => {
        if (cells.length < 4 || r() < 0.34) return;
        let x = 0, y = 0; for (const k of cells) { x += this.cells[k].x; y += this.cells[k].y; } x /= cells.length; y /= cells.length;
        const f = { cells, n: cells.length, ox: x, oy: y, x: x + 2.5 + r() * 2.5 + (edge(x, y) - 0.8) * 26, y: y + (r() - 0.5) * 3, a: (r() - 0.5) * 0.3, t: 3, va: (r() - 0.5) * 0.02, life: 1e9, still: true, size: 0.8 + r() * 0.1 };
        this.floes.push(f); this.events.push({ k: 'free', n: f.n, x, y, floe: f, quiet: true });
      });
    }

    // ---- where a crack goes --------------------------------------------------
    // A smooth path first (aimable), then fitted to the cell edges (looks like ice).
    trace(p, dir, E, seenBands) {
      const F = this.field, h = 0.6, pts = [[p[0], p[1]]], forks = [];
      let [x, y] = p, [dx, dy] = dir, end = 'ice', used = 0, cell = this.cellAt(x, y);
      const seen = new Set(seenBands || []);
      while (E > 0 && pts.length < 700) {
        const o = this.at(x, y);
        let pick = -1, pull = 0;
        for (const q of [o, o + 6]) { const al = Math.abs(F[q + 1] * dx + F[q + 2] * dy), k = F[q] * Math.max(0, (al - 0.45) / 0.55); if (k > pull) { pull = k; pick = q; } }
        if (pick >= 0) {
          const sg = Math.sign(F[pick + 1] * dx + F[pick + 2] * dy) || 1;
          const tx = F[pick + 1] * sg + F[pick + 3] * 0.2, ty = F[pick + 2] * sg + F[pick + 4] * 0.2, k = Math.min(1, pull * 0.5), l = Math.hypot(tx, ty) || 1;
          dx += (tx / l - dx) * k; dy += (ty / l - dy) * k;
          seen.add(F[pick + 5]);
          const q = pick === o ? o + 6 : o;
          if (F[q] > 0.45 && !seen.has(F[q + 5]) && Math.hypot(F[q + 3], F[q + 4]) < 1 && Math.abs(F[q + 1] * dx + F[q + 2] * dy) < 0.8) {
            seen.add(F[q + 5]); forks.push({ p: [x, y], dir: [F[q + 1], F[q + 2]], at: used, band: F[q + 5], from: F[pick + 5] });
          }
        }
        const wob = (Math.sin(x * 0.7 + y * 0.3) + Math.sin(y * 0.9 - x * 0.35)) * 0.05 * (1 - pull);
        [dx, dy] = [dx - dy * wob, dy + dx * wob];
        const l = Math.hypot(dx, dy); dx /= l; dy /= l;
        x += dx * h; y += dy * h; used += h;
        E -= h * TOUGH * 2.3 * (1 - 0.88 * pull);
        const c = this.cellAt(x, y);
        pts.push([x, y]);
        if (!c || c.s !== ICE) { end = c && c.s === BANK ? 'bank' : 'water'; break; }
        if (cell && c !== cell) { const e = c.e.find(k => this.edges[k].c0 === cell.i || this.edges[k].c1 === cell.i); if (e !== undefined && this.edges[e].cut) { end = 'crack'; break; } }
        cell = c;
      }
      if (end === 'ice') { // forgive a near miss
        let best = null, bd = 5;
        this.vertsNear(x, y, bd, (v, d) => { if (d < bd && ((v.x - x) * dx + (v.y - y) * dy) > d * 0.25 && this.openVert(v)) { bd = d; best = v; } });
        if (best) { pts.push([best.x, best.y]); used += bd; end = 'crack'; }
      }
      return { pts, forks, end, len: used, dir: [dx, dy] };
    }
    // Ice breaks in long flat faces with small kinks, not curves.
    facet(pts) {
      const out = [], r = this.r; let i = 0;
      while (i < pts.length - 1) {
        let j = Math.min(pts.length - 1, i + 6 + Math.floor(r() * 9)); if (pts.length - 1 - j < 5) j = pts.length - 1;
        const a = out.length ? out[out.length - 1] : pts[i], b = pts[j].slice(); if (j < pts.length - 1) { b[0] += (r() - 0.5) * 1.3; b[1] += (r() - 0.5) * 1.3; }
        const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.6)); for (let k = out.length ? 1 : 0; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
        i = j;
      }
      return out.length > 1 ? out : pts;
    }
    // cheapest walk along cell edges that hugs a drawn line
    fit(pts) {
      const near = new Map();
      for (const [x, y] of pts) this.vertsNear(x, y, 4.2, (v, d) => { const o = near.get(v.i); if (o === undefined || d < o[0]) near.set(v.i, [d, x, y]); });
      const ends = [pts[0], pts[pts.length - 1]].map(([x, y]) => {
        let b = -1, bd = 1e9;
        for (const i of near.keys()) { const v = this.verts[i], d = Math.hypot(v.x - x, v.y - y); if (d < bd && v.e.some(k => this.touchesIce(this.edges[k]))) { bd = d; b = i; } }
        return b;
      });
      if (ends[0] < 0 || ends[0] === ends[1]) return [];
      const dist = new Map([[ends[0], 0]]), via = new Map(), open = [[0, ends[0]]], shut = new Set();
      while (open.length) {
        let m = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i;
        const [d, i] = open[m]; open[m] = open[open.length - 1]; open.pop();
        if (shut.has(i)) continue; shut.add(i);
        if (i === ends[1]) break;
        for (const k of this.verts[i].e) {
          const e = this.edges[k]; if (!this.touchesIce(e)) continue;
          const j = e.a === i ? e.b : e.a, off = near.get(j); if (off === undefined || shut.has(j)) continue;
          const nd = d + (e.len + 0.05) * (1 + off[0] * off[0] * 0.7);
          if (nd < (dist.get(j) ?? 1e9)) { dist.set(j, nd); via.set(j, k); open.push([nd, j]); }
        }
      }
      if (!via.has(ends[1])) return [];
      const path = [];
      for (let i = ends[1]; i !== ends[0];) { const e = this.edges[via.get(i)], j = e.a === i ? e.b : e.a; path.push({ e: e.i, from: j, to: i }); i = j; }
      path.reverse(); path.near = near;
      return path;
    }
    // Pull the walked corners toward the smooth path, so breaks have long clean faces.
    straighten(path) {
      for (const p of path) {
        const v = this.verts[p.to], n = path.near.get(p.to);
        if (!n || v.e.some(k => this.edges[k].cut || !this.solid(this.edges[k]))) continue;
        let dx = (n[1] - v.hx) * 0.92, dy = (n[2] - v.hy) * 0.92; const l = Math.hypot(dx, dy), m = SPACING * 0.46;
        if (l > m) { dx *= m / l; dy *= m / l; }
        v.x = v.hx + dx; v.y = v.hy + dy; this.changed = true;
      }
    }

    get bladeLen() { return this.owned.blade ? 28 : 19; }

    // Clip a drag to the ice.
    groove(raw) {
      const L = this.bladeLen, pts = [];
      let len = 0, prev = null;
      const ice = (x, y) => { const c = this.cellAt(x, y); return c && c.s === ICE; };
      for (const p of raw) {
        if (!prev) { prev = p; if (ice(p[0], p[1])) pts.push(p.slice()); continue; }
        const d = Math.hypot(p[0] - prev[0], p[1] - prev[1]); if (d < 1e-6) continue;
        const n = Math.ceil(d / 0.8);
        for (let i = 1; i <= n && len < L; i++) {
          const x = prev[0] + (p[0] - prev[0]) * i / n, y = prev[1] + (p[1] - prev[1]) * i / n;
          if (ice(x, y)) { if (pts.length) len += d / n; pts.push([x, y]); }
          else if (len > 4) { pts.push([x, y]); pts.len = len; pts.out = true; return pts; } else { pts.length = 0; len = 0; }
        }
        prev = p;
        if (len >= L) break;
      }
      pts.len = len; pts.full = len >= L;
      return pts;
    }
    heading(pts, rev) {
      const n = pts.length, a = rev ? pts[Math.min(n - 1, 9)] : pts[Math.max(0, n - 10)], b = rev ? pts[0] : pts[n - 1];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    }
    quality(pts) { // how well the score lies along the stress, 0..1
      const F = this.field; let q = 0;
      for (let i = 1; i < pts.length; i++) {
        const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1], l = Math.hypot(dx, dy) || 1, o = this.at(pts[i][0], pts[i][1]);
        q += Math.max(F[o] * Math.abs(F[o + 1] * dx + F[o + 2] * dy), F[o + 6] * Math.abs(F[o + 7] * dx + F[o + 8] * dy)) / l;
      }
      return pts.length > 1 ? q / (pts.length - 1) : 0;
    }

    // Everything a score will do, without doing it.
    plan(raw) {
      const g = this.groove(raw);
      if (g.length < 4 || g.len < 2) return null;
      let bonus = 1, tip = null, bd = 3.8;
      this.vertsNear(g[0][0], g[0][1], bd, (v, d) => { if (d < bd && this.openVert(v)) { bd = d; tip = v; } });
      if (tip) { g.unshift([tip.x, tip.y]); if (this.tips.some(t => t.v === tip.i)) bonus = 1.45; }
      const q = this.quality(g), E = (9 + 0.9 * g.len) * (0.45 + 1.5 * q) * bonus, lines = [];
      const split = this.owned.split, forkMax = split ? 5 : 1, share = split ? 0.62 : 0.34;
      const grow = (tr, delay, e, depth) => {
        for (const f of tr.forks) for (const s of split ? [1, -1] : [f.dir[0] + f.dir[1] > 0 ? 1 : -1]) {
          if (lines.length > forkMax) return;
          const b = this.trace(f.p, [f.dir[0] * s, f.dir[1] * s], e * share, [f.band, f.from]);
          lines.push({ pts: b.pts, len: b.len, end: b.end, dir: b.dir, delay: delay + f.at / SPEED, w: 0.6 });
          if (depth < 1 && split) grow(b, delay + f.at / SPEED, e * share, depth + 1);
        }
      };
      if (!g.out) {
        const front = this.trace(g[g.length - 1], this.heading(g), E);
        lines.push({ pts: g.concat(front.pts), len: g.len + front.len, end: front.end, dir: front.dir, delay: 0, w: 1 });
        grow(front, g.len / SPEED, E, 0);
      } else lines.push({ pts: g, len: g.len, end: 'water', delay: 0, w: 1 });
      if (!tip) {
        const back = this.trace(g[0], this.heading(g, true), E * (g.out ? 1 : 0.3));
        lines.push({ pts: back.pts, len: back.len, end: back.end, dir: back.dir, delay: 0.02, w: 0.8 });
        if (g.out) grow(back, 0, E, 0);
      }
      return { groove: g, lines, q, E };
    }

    // ---- actions -------------------------------------------------------------
    press(x, y) { this.drag = { raw: [[x, y]], t: this.t }; this.events.push({ k: 'press', x, y }); }
    move(x, y) {
      const d = this.drag; if (!d) return;
      const p = d.raw[d.raw.length - 1]; if (Math.hypot(x - p[0], y - p[1]) < 0.35) return;
      d.raw.push([x, y]);
    }
    release(x, y) {
      const d = this.drag; if (!d) return; this.drag = null;
      if (x !== undefined) { const p = d.raw[d.raw.length - 1]; if (Math.hypot(x - p[0], y - p[1]) > 0.05) d.raw.push([x, y]); }
      if (this.clearAt || this.t < this.readyAt) return;
      this.actions++;
      const a = d.raw[0], z = d.raw[d.raw.length - 1];
      let far = 0; for (const p of d.raw) far = Math.max(far, Math.hypot(p[0] - a[0], p[1] - a[1]));
      if (far < 2.4) return this.tap(a[0], a[1]);
      const p = this.plan(d.raw);
      if (p) this.commit(p.lines, 0, p.q, true); else this.tap(z[0], z[1]);
    }
    tap(x, y) {
      const c = this.cellAt(x, y);
      if (!c || c.s !== ICE) { this.events.push({ k: c && c.s === BANK ? 'snow' : 'splash', x, y }); return; }
      const big = !!this.owned.maul, n = big ? 6 : 3, E = big ? 7 : 3, F = this.field, o = this.at(c.x, c.y), hole = [c.i], lines = [];
      const a0 = F[o] > 0.25 ? Math.atan2(F[o + 2], F[o + 1]) : Math.atan2(c.y - y, c.x - x);
      for (let i = 0; i < n; i++) {
        const a = a0 + i * 6.2832 / n + (n === 3 && i ? 0.3 : 0), tr = this.trace([c.x, c.y], [Math.cos(a), Math.sin(a)], E);
        lines.push({ pts: tr.pts, len: tr.len, end: tr.end, dir: tr.dir, delay: 0, w: 0.5 });
      }
      this.events.push({ k: 'tap', x, y, big });
      this.commit(lines, 0, 0.2, false);
      this.pending.push({ t: this.t + 0.05, cells: hole, crumb: true });
    }
    commit(lines, delay, q, scored) {
      let longest = 0;
      for (const l of lines) {
        const path = this.fit(this.facet(l.pts)); if (!path.length) continue;
        this.straighten(path);
        const T = 0.05 + l.len / SPEED, t0 = this.t + delay + l.delay, tot = path.reduce((s, p) => s + this.edges[p.e].len, 0);
        let L = 0;
        for (const p of path) {
          L += this.edges[p.e].len;
          const u = L / tot; // fast at first, slowing as it spends itself
          this.queue.push({ t: t0 + T * (1 - Math.sqrt(1 - u * 0.999)), e: p.e, to: p.to, from: p.from, w: (l.w || 0.6) * (1 - 0.72 * u) });
        }
        const last = this.verts[path[path.length - 1].to];
        this.queue.push({ t: t0 + T + 0.001, tip: last.i, end: l.end, dir: l.dir });
        longest = Math.max(longest, l.len);
        this.events.push({ k: 'run', len: l.len, T, delay: t0 - this.t, x: l.pts[0][0], y: l.pts[0][1], x1: last.x, y1: last.y, end: l.end, q });
      }
      this.queue.sort((a, b) => a.t - b.t);
      if (scored) this.events.push({ k: 'strike', len: longest, q, x: lines[0].pts[0][0], y: lines[0].pts[0][1] });
    }
    flip(id) { this.owned[id] = !this.owned[id]; this.events.push({ k: 'flip', id, on: this.owned[id] }); }

    // ---- breaking free ---------------------------------------------------------
    parts() { // regions of ice, and whether a shore still holds them
      const mark = new Int32Array(this.cells.length).fill(-1), out = [];
      for (const c of this.cells) {
        if (c.s !== ICE || mark[c.i] >= 0) continue;
        const id = out.length, list = [c.i]; let held = false; mark[c.i] = id;
        for (let h = 0; h < list.length; h++) for (const k of this.cells[list[h]].e) {
          const e = this.edges[k]; if (e.cut) continue;
          const j = e.c0 === list[h] ? e.c1 : e.c0, s = this.cells[j].s;
          if (s === BANK) held = true; else if (s === ICE && mark[j] < 0) { mark[j] = id; list.push(j); }
        }
        out.push({ cells: list, held });
      }
      return out;
    }
    falls(p) { return !p.held || p.cells.length < 10; }
    settle() {
      for (const p of this.parts()) if (this.falls(p)) this.free(p.cells);
      // slivers with little left to hold them let go a moment later
      for (const c of this.cells) {
        if (c.s !== ICE || c.going) continue;
        let per = 0, open = 0, bank = false;
        for (const k of c.e) { const e = this.edges[k]; per += e.len; if (!this.solid(e)) open += e.len; if (this.cells[e.c0].s === BANK || this.cells[e.c1].s === BANK) bank = true; }
        if (open > per * (bank ? 0.44 : 0.66)) { c.going = true; this.pending.push({ t: this.t + 0.12 + this.r() * 0.3, cells: [c.i], crumb: true }); }
      }
      if (!this.ending && this.left < this.total * 0.1) this.breakup();
    }
    free(cells, crumb) {
      cells = cells.filter(i => this.cells[i].s === ICE); if (!cells.length) return;
      let x = 0, y = 0; for (const i of cells) { const c = this.cells[i]; c.s = GONE; x += c.x; y += c.y; }
      const n = cells.length; x /= n; y /= n; this.left -= n;
      
      const f = { cells, n, x, y, ox: x, oy: y, a: 0, t: 0, va: (this.r() - 0.5) * 0.35 / Math.sqrt(n), life: 9 + Math.min(7, n / 7) };
      this.floes.push(f); this.changed = true;
      this.events.push({ k: 'free', n, x, y, crumb: !!crumb, floe: f });
      const set = new Set(cells);
      let w = 0; for (const l of this.lights) if (l.woke === null && set.has(l.cell)) l.woke = this.t + 0.15 + w++ * 0.09;
      if (n >= 14 && this.owned.swell) { this.waves.push({ x, y, r: 0, max: 34 + n * 0.6, hit: new Set() }); this.events.push({ k: 'swell', x, y }); }
    }
    breakup() {
      this.ending = true;
      const rest = this.cells.filter(c => c.s === ICE).sort((a, b) => b.x - a.x);
      rest.forEach((c, i) => this.pending.push({ t: this.t + 0.3 + 1.6 * i / rest.length, cells: [c.i], crumb: true }));
      this.events.push({ k: 'breakup' });
    }

    step(dt) {
      this.t += dt;
      let settle = false;
      while (this.queue.length && this.queue[0].t <= this.t) {
        const q = this.queue.shift();
        if (q.e !== undefined) {
          const e = this.edges[q.e]; if (!this.solid(e)) continue;
          e.cut = true; e.born = q.t; e.to = q.to; e.w = q.w; this.cracked = true;
          this.events.push({ k: 'edge', e: q.e, from: q.from, to: q.to });
        } else {
          settle = true;
          if (q.end === 'ice') {
            this.tips.push({ v: q.tip, dir: q.dir, t: this.t });
          }
        }
      }
      for (let i = this.pending.length - 1; i >= 0; i--) {
        const p = this.pending[i]; if (p.t > this.t) continue;
        this.pending.splice(i, 1); this.free(p.cells, p.crumb); settle = true;
      }
      if (settle) { this.settle(); this.tips = this.tips.filter(t => this.liveTip(t.v)); }
      for (const w of this.waves) {
        w.r += 62 * dt;
        for (const t of this.tips.slice()) { const v = this.verts[t.v]; if (!w.hit.has(t.v) && Math.hypot(v.x - w.x, v.y - w.y) < w.r) { w.hit.add(t.v); this.rerun(t.v, t.dir, 13); } }
      }
      this.waves = this.waves.filter(w => w.r < w.max);
      for (const f of this.floes) {
        f.t += dt; const k = Math.min(1, f.t / 1.4), sp = 9 / (1 + f.n / 45) + 3.5;
        if (f.still) { f.x += 0.12 * dt; f.a += f.va * Math.sin(f.t * 0.4) * dt; f.y += Math.sin(f.t * 0.5 + f.ox) * 0.12 * dt; continue; }
        f.x += sp * k * k * dt; f.y += Math.sin(f.ox * 0.3 + f.t * 0.5) * 0.6 * k * dt; f.a += f.va * k * dt;
      }
      this.floes = this.floes.filter(f => f.t < f.life && f.x < this.W + 40);
      for (const l of this.lights) if (l.woke !== null && !l.up && this.t >= l.woke) { l.up = this.t; this.woken++; this.events.push({ k: 'wake', i: l.i, x: l.x, y: l.y }); }
      if (!this.clearAt && this.left <= 0) { this.clearAt = this.t; this.events.push({ k: 'clear' }); }
      if (this.clearAt && this.t > this.clearAt + CALM) this.load(this.sheet + 1);
    }
    liveTip(i) { const v = this.verts[i]; let cut = 0, whole = 0; for (const k of v.e) { if (this.solid(this.edges[k])) whole++; else cut++; } return cut === 1 && whole > 0; }
    rerun(tip, dir, E) {
      if (!this.liveTip(tip)) return;
      const v = this.verts[tip]; this.tips = this.tips.filter(t => t.v !== tip);
      const tr = this.trace([v.x + dir[0] * 0.3, v.y + dir[1] * 0.3], dir, E);
      tr.pts.unshift([v.x, v.y]);
      this.commit([{ pts: tr.pts, len: tr.len, end: tr.end, dir: tr.dir, delay: 0, w: 0.55 }], 0, 0.3, false);
    }
    drain() { const e = this.events; this.events = []; return e; }
  }

  const api = { Ice, UPGRADES, ICE, GONE, BANK, WATER, H, FIELD, rng };
  if (typeof module !== 'undefined') module.exports = api; else root.IceSim = api;
})(typeof window !== 'undefined' ? window : globalThis);
