// Drawing: turns rule state and events into light. Holds the flakes, the heap and the mallet's motion.
(function (root) {
'use strict';
const Z = root.VShaders, MAXV = 9000, EYE = 5, FLOOR = -1.13, SURFN = 1200;

root.createView = function (canvas, g, opt) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  gl.getExtension('OES_texture_float_linear');
  const calm = !!opt.calm;

  // ---- programs ----
  function prog(vs, fs) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) + '\n' + s.slice(0, 200));
      gl.attachShader(p, o);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  const P = {};
  for (const k of ['HALL', 'SURF', 'DISC', 'SPRITE', 'SHAFT', 'TOOL', 'DOWN', 'UP', 'FINAL', 'BLIT']) P[k] = prog(Z.QUAD, Z[k]);
  P.FLAKE = prog(Z.FLAKE_V, Z.FLAKE_F);

  // ---- textures and targets ----
  function tex(w, h, ifmt, fmt, type, data, filter, wrap, mips) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap || gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap || gl.CLAMP_TO_EDGE); return t;
  }
  function target(w, h, mips) {
    const t = tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, gl.LINEAR, 0, mips), f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h };
  }
  const IDN = 1024, ids = new Uint8Array(IDN * IDN * 4);
  for (let j = 0; j < IDN; j++) for (let i = 0; i < IDN; i++) {
    const x = (i + 0.5) / IDN * 2 - 1, y = (j + 0.5) / IDN * 2 - 1, o = (j * IDN + i) * 4; if (x * x + y * y > 1.02) continue;
    const q = g.plateAt(x, y); ids[o] = q.a & 255; ids[o + 1] = q.b & 255; ids[o + 2] = (q.a >> 8) | ((q.b >> 8) << 4); ids[o + 3] = Math.min(255, q.e / 0.016 * 255);
  }
  const tIds = tex(IDN, IDN, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, ids, gl.NEAREST);
  const plateData = new Uint8Array(64 * 64 * 4), tPlate = tex(64, 64, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, plateData, gl.NEAREST);
  const prof = new Float32Array(256 * 64); g.modes.forEach((m, i) => prof.set(m.prof, i * 256));
  const tProf = tex(256, 64, gl.R16F, gl.RED, gl.FLOAT, prof, gl.LINEAR);
  const surf = target(SURFN, SURFN, true), lantern = target(512, 768);
  let W = 0, H = 0, half = [2, 1.26], hall = null, scene = null, chain = [], scale = 1;

  // ---- buffers ----
  const quad = gl.createVertexArray(); gl.bindVertexArray(quad); const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const fv = []; for (const u of [2, 0]) for (let i = 0; i < 6; i++) fv.push(0, u ? -2 : -1, i, u ? 2 : 1, i + 1, u ? 2 : 1);
  const flakeVao = gl.createVertexArray(); gl.bindVertexArray(flakeVao); const fb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, fb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(fv), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const inst = new Float32Array(MAXV * 8), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
  for (let k = 0; k < 2; k++) { gl.enableVertexAttribArray(1 + k); gl.vertexAttribPointer(1 + k, 4, gl.FLOAT, false, 32, k * 16); gl.vertexAttribDivisor(1 + k, 1); }

  function rect(pr, x0, y0, x1, y1) { gl.uniform4f(pr.u.uRect, x0, y0, x1, y1); gl.uniform2f(pr.u.uHalf, half[0], half[1]); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  function use(pr, tg) { gl.useProgram(pr.p); if (tg !== undefined) { gl.bindFramebuffer(gl.FRAMEBUFFER, tg ? tg.f : null); gl.viewport(0, 0, tg ? tg.w : W, tg ? tg.h : H); } }
  function bind(pr, name, t, unit) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(pr.u[name], unit); }
  const kill = t => { if (t) { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); } };

  // the lantern never changes, so it is marched once, filling its own sprite
  const VBAKE = Z.QUAD.replace('gl_Position=vec4(vP/uHalf,0.,1.)', 'gl_Position=vec4(q,0.,1.)');
  { const pr = prog(VBAKE, Z.LANTERN); use(pr, lantern); gl.uniform4f(pr.u.uRect, -0.21, -0.20, 0.21, 0.43); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }

  function resize() {
    const cw = innerWidth, ch = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2), cap = Math.sqrt(2.6e6 / (cw * ch * dpr * dpr));
    const k = dpr * Math.min(1, cap) * scale; W = Math.max(2, Math.round(cw * k)); H = Math.max(2, Math.round(ch * k)); canvas.width = W; canvas.height = H;
    const a = W / H; half = a > 0.95 ? [a * 1.26, 1.26] : [1.18, 1.18 / a];
    kill(hall); kill(scene); chain.forEach(kill); hall = target(W, H); scene = target(W, H); chain = []; let w = W, h = H;
    for (let i = 0; i < 5; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); chain.push(target(w, h)); }
    gl.disable(gl.BLEND); use(P.HALL, hall); rect(P.HALL, -half[0], -half[1], half[0], half[1]);
  }

  // ---- flakes ----
  const F = { x: new Float32Array(MAXV), y: new Float32Array(MAXV), vx: new Float32Array(MAXV), vy: new Float32Array(MAXV), s: new Float32Array(MAXV), rot: new Float32Array(MAXV), vr: new Float32Array(MAXV),
    t1: new Float32Array(MAXV), t2: new Float32Array(MAXV), v1: new Float32Array(MAXV), v2: new Float32Array(MAXV), lay: new Float32Array(MAXV), seed: new Float32Array(MAXV), z: new Float32Array(MAXV), wait: new Float32Array(MAXV), col: new Int16Array(MAXV), st: new Uint8Array(MAXV), gone: new Uint8Array(MAXV) };
  // st: 0 free, 1 falling, 2 resting, 4 gold grain
  const COLS = 260, SPAN = 1.9, heap = new Float32Array(COLS), order = []; let cursor = 0, landed = 0, reach = 0.12, landedNow = 0;
  const rnd = root.Verdigris.rng(99);
  function spawn(i, lay, move, from, wait) {
    let k = -1; for (let q = 0; q < MAXV; q++) { cursor = (cursor + 1) % MAXV; if (!F.st[cursor]) { k = cursor; break; } } if (k < 0) return;
    const dx = g.px[i] - from[0], dy = g.py[i] - from[1], d = Math.hypot(dx, dy) + 0.05, kick = 0.10 + 0.30 * rnd();
    F.st[k] = 1; F.gone[k] = 0; F.x[k] = g.px[i]; F.y[k] = g.py[i]; F.vx[k] = dx / d * kick + (rnd() - 0.5) * 0.25; F.vy[k] = dy / d * kick * 0.6 + 0.15 + rnd() * 0.35;
    F.s[k] = g.size[i] * (0.45 + 1.0 * rnd() * rnd() + 0.25 * rnd()); F.rot[k] = rnd() * 6.28; F.vr[k] = (rnd() - 0.5) * 7; F.t1[k] = 0; F.t2[k] = 0; F.v1[k] = (rnd() - 0.5) * 15; F.v2[k] = (rnd() - 0.5) * 13;
    F.lay[k] = lay; F.seed[k] = rnd(); F.z[k] = -0.10 + 0.34 * rnd(); F.wait[k] = wait;
  }
  const colOf = x => Math.max(1, Math.min(COLS - 2, Math.round((x / SPAN + 0.5) * (COLS - 1))));
  function land(k) {
    let c = colOf(F.x[k]); for (let n = 0; n < 200; n++) { const l = heap[c - 1], r = heap[c + 1], m = 0.0043; if (heap[c] - l > m && l <= r && c > 2) c--; else if (heap[c] - r > m && c < COLS - 3) c++; else break; }
    const add = F.s[k] * F.s[k] * 0.021; for (let q = -2; q <= 2; q++) heap[Math.max(0, Math.min(COLS - 1, c + q))] += add * 0.80 / 0.0073;
    reach = Math.max(reach, Math.abs(c / (COLS - 1) - 0.5) * SPAN); const depth = F.z[k]; F.x[k] = (c / (COLS - 1) - 0.5) * SPAN + (rnd() - 0.5) * 0.02; F.y[k] = FLOOR - depth * 0.30 * Math.sqrt(Math.max(0.04, 1 - Math.pow(F.x[k] / Math.max(0.2, reach), 2))) + heap[c] * (0.35 + 0.65 * rnd()) ; F.col[k] = c; F.st[k] = 2; F.vx[k] = add;
    F.t1[k] = -0.75 + (rnd() - 0.5) * 1.0; F.t2[k] = (rnd() - 0.5) * 0.9; order.push(k); landed++; landedNow++;
  }
  let goldList = null, gold = 0;
  function toGold() {
    for (let k = 0; k < MAXV; k++) if (F.st[k] === 1 || F.st[k] === 2) { F.st[k] = 4; F.wait[k] = rnd() * 1.6; const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 0.93; F.vx[k] = Math.cos(a) * r; F.vy[k] = Math.sin(a) * r; F.vr[k] = 0; }
    order.length = 0; heap.fill(0); reach = 0.12;
  }
  function stepFlakes(dt) {
    let n = 0; landedNow = 0;
    for (let k = 0; k < MAXV; k++) {
      const st = F.st[k]; if (!st) continue;
      if (st === 1) {
        if (F.wait[k] > 0) F.wait[k] -= dt; else {
          F.vy[k] -= 4.6 * dt; F.vx[k] += -F.x[k] * 4.3 * dt; F.vx[k] *= 1 - 0.5 * dt; F.vy[k] *= 1 - 0.35 * dt; F.x[k] += F.vx[k] * dt; F.y[k] += F.vy[k] * dt; F.rot[k] += F.vr[k] * dt; F.t1[k] += F.v1[k] * dt; F.t2[k] += F.v2[k] * dt;
          if (F.gone[k]) { F.s[k] *= 1 - 0.9 * dt; if (F.y[k] < -1.5) F.st[k] = 0; } else if (F.vy[k] < 0 && F.y[k] < FLOOR - F.z[k] * 0.24 + heap[colOf(F.x[k])]) land(k);
        }
      } else if (st === 4) {
        if (F.wait[k] > 0) F.wait[k] -= dt; else if (F.vr[k] < 1) { F.vr[k] += dt * 0.75; const e = 1 - Math.pow(0.02, dt); F.x[k] += (F.vx[k] - F.x[k]) * e; F.y[k] += (F.vy[k] - F.y[k]) * e; F.t1[k] *= 1 - 2 * dt; F.t2[k] *= 1 - 2 * dt; F.s[k] += (0.0115 - F.s[k]) * e; }
        else if (goldList && shiver > 0.02) {              // grains walk downhill to the still lines
          const r = Math.hypot(F.x[k], F.y[k]) || 0.001, a = Math.atan2(F.y[k], F.x[k]), e0 = g.motion(goldList, r, a), h = 0.012;
          const er = (g.motion(goldList, r + h, a) - e0) / h, ea = (g.motion(goldList, r, a + h / r) - e0) / h, m = Math.hypot(er, ea) + 1e-3, sp = Math.min(m * 0.12, 0.75) * Math.min(1, shiver * 1.5) * Math.min(1, e0 * 1.6), ca = F.x[k] / r, sa = F.y[k] / r;
          const j = Math.min(e0, 1.2) * shiver * 0.22; F.x[k] += dt * (-sp * (er * ca - ea * sa) / m + (rnd() - 0.5) * j); F.y[k] += dt * (-sp * (er * sa + ea * ca) / m + (rnd() - 0.5) * j);
          const q = Math.hypot(F.x[k], F.y[k]); if (q > 0.965) { F.x[k] *= 0.965 / q; F.y[k] *= 0.965 / q; }
          F.t1[k] = Math.sin(clock * 30 + k) * Math.min(1, e0) * shiver;
        }
      }
      const o = n * 8; inst[o] = F.x[k]; inst[o + 1] = F.y[k]; inst[o + 2] = F.s[k]; inst[o + 3] = F.rot[k]; inst[o + 4] = F.t1[k]; inst[o + 5] = F.t2[k]; inst[o + 6] = F.lay[k]; inst[o + 7] = F.seed[k]; n++;
    }
    count = n;
  }
  let count = 0, clock = 0, shiver = 0;

  // ---- motion of things ----
  const ring = new Map();                                  // mode id -> amplitude pair
  const preview = new Uint8Array(g.N), glow = new Float32Array(g.N), fresh = new Float32Array(g.N);
  let pull = 0, swingT = -1, hover = 0, contactX = 0, contactY = 0, ramShow = 0, sway = [0, 0, 0, 0], lampA = 0.02, lampV = 0, hit = [0, 0, -1, 0], wave = 0, done = 0, shake = 0, exposure = 1, info = null, rebound = 0;

  function strikeSeen(e) {
    hit = [e.x, e.y, 0, Math.min(1, 0.45 + e.power * 0.25)]; swingT = 0; contactX = e.x; contactY = e.y; rebound = 1;
    for (const v of ring.values()) { const k = e.good ? 0.75 : 0.25; v.c *= k; v.s *= k; }
    const lift = 0.0052 * Math.min(2.2, e.power) * (e.ram ? 1.6 : 1);
    for (const q of e.list) { const v = ring.get(q.m.id) || { m: q.m, c: 0, s: 0 }; const a = Math.sqrt(q.w) * lift; v.c += q.c * a; v.s += q.s * a; ring.set(q.m.id, v); }
    if (!calm) { const k = e.ram ? 2.2 : 1; sway[2] += -e.x * 0.05 * k; sway[3] += -e.y * 0.05 * k - 0.02; lampV += (0.10 + 0.10 * e.power) * (e.x > 0 ? -1 : 1) * k; shake = Math.min(1, shake + 0.25 * k); }
    shiver = 1; if (g.phase === 'done') goldList = e.list;
  }
  function shedSeen(e) {
    const from = e.type === 'strike' ? [e.x, e.y] : [0, 0]; 
    for (const q of e.shed) { for (let n = 0; n < q.n; n++) { spawn(q.i, q.from - n, q.move, from, Math.hypot(g.px[q.i] - from[0], g.py[q.i] - from[1]) * 0.16 + n * 0.05 + rnd() * 0.05); } }
    for (const i of e.bared) fresh[i] = 1;
  }
  function onEvent(e) {
    if (e.type === 'strike') { strikeSeen(e); shedSeen(e); }
    else if (e.type === 'fall') shedSeen(e);
    else if (e.type === 'grow') { for (let k = 0; k < MAXV; k++) if (F.st[k] === 4) { F.st[k] = 1; F.wait[k] = rnd() * 0.5; F.vx[k] = (rnd() - 0.5) * 0.3; F.vy[k] = 0.1; F.vr[k] = (rnd() - 0.5) * 6; F.v1[k] = (rnd() - 0.5) * 14; F.v2[k] = 0; F.gone[k] = 1; } }
    else if (e.type === 'done') { wave = 0.001; toGold(); goldList = null; shiver = 0; }
  }

  const V3 = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: a => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; } };
  function pose(x, y, back, mirror, ram) {               // where the mallet is when drawn back by `back` radians
    const m = mirror ? -1 : 1, U = V3.norm([-0.50 * m, 0.80, 0.05]), a0 = V3.norm([-0.80 * m, 0.02, -0.62]), A = V3.norm(V3.sub(a0, V3.mul(U, V3.dot(a0, U)))), k = ram ? 1 : 1, L = ram ? 0.0 : 0.56, face = ram ? 0.35 : 0.125;
    const C = [x, y, 0.02], G = V3.sub(V3.sub(C, V3.mul(U, L * k)), V3.mul(A, face * k));
    if (ram) { const q = V3.sub(G, V3.mul(A, back * 0.75)); return { G: q, U, A, W: V3.cross(U, A), L: 0, head: q }; }
    const c = Math.cos(back), s = Math.sin(back), U2 = V3.sub(V3.mul(U, c), V3.mul(A, s)), A2 = V3.add(V3.mul(A, c), V3.mul(U, s));
    const slide = V3.mul(A, -0.10 * Math.min(1, back * 3)); const G2 = V3.add(G, slide);
    return { G: G2, U: U2, A: A2, W: V3.cross(U2, A2), L, head: V3.add(G2, V3.mul(U2, L)) };
  }

  function step(dt, ptr) {
    clock += dt; const T = g.T;
    // mallet: draws back slowly, comes down fast, bounces a little
    const hold = g.down ? g.holdOf(g.t) : 0;
    if (g.pending.length) { const u = 1 - Math.min(1, Math.max(0, (g.pending[0].at - g.t) / T.swing)); hover = (1 - u * u) * (0.30 + pull * 0.62); }
    else {
      const want = g.down ? 0.36 + 0.56 * (1 - Math.pow(1 - hold, 1.7)) : 0.30; pull += ((g.down ? hold : 0) - pull) * Math.min(1, dt * 30);
      if (rebound > 0) { rebound -= dt * 5.5; hover += (0.36 - hover) * Math.min(1, dt * 11); } else hover += (want - hover) * Math.min(1, dt * (g.down ? 26 : 9));
    }
    const ram = g.phase === 'play' && (g.isRam(g.t + T.swing) || (g.own.ram && g.stack >= 3)); ramShow += ((ram ? 1 : 0) - ramShow) * Math.min(1, dt * 14);
    for (let k = 0; k < 2; k++) { const a = -sway[k] * 260 - sway[k + 2] * 5; sway[k + 2] += a * dt; sway[k] += sway[k + 2] * dt; }
    lampV += (-lampA * 9 - lampV * 0.55) * dt; if (!calm) lampA += lampV * dt; lampA = Math.max(-0.2, Math.min(0.2, lampA));
    if (hit[2] >= 0) { hit[2] += dt * 0.9; hit[3] *= 1 - 3.4 * dt; if (hit[2] > 1.4) hit[2] = -1; }
    shake *= Math.exp(-dt * 12); shiver *= Math.exp(-dt * (g.phase === 'done' ? 0.55 : 1));
    for (const [k, v] of ring) { const q = Math.exp(-dt * (0.35 + 0.035 * Math.sqrt(v.m.f) * 2)); v.c *= q; v.s *= q; if (Math.hypot(v.c, v.s) < 1e-5) ring.delete(k); }
    if (g.phase === 'done') { wave += dt * 0.42; done += (1 - done) * Math.min(1, dt * 0.8); exposure += (1.12 - exposure) * dt * 0.5; }
    else { done *= 1 - Math.min(1, dt * 1.3); exposure += (1 - exposure) * dt; }
    // plates
    const show = ptr.on && g.phase === 'play'; if (show) info = g.preview(preview); else preview.fill(0);
    const kUp = 1 - Math.exp(-dt * 26), kFade = Math.exp(-dt * 1.5), lvl = g.down ? 1 : 0.55;
    for (let i = 0; i < g.N; i++) { const want = preview[i] ? Math.min(1, lvl * (0.62 + 0.24 * preview[i])) : 0; glow[i] += (want - glow[i]) * kUp; fresh[i] *= kFade; const o = i * 4; plateData[o] = g.layers[i] + (g.wet[i] ? 8 : 0); plateData[o + 1] = glow[i] * 255; plateData[o + 2] = g.wear[i] * 255; plateData[o + 3] = fresh[i] * 255; }
    stepFlakes(dt);
  }

  function toolUniform(pr, a, b, ar, br) {
    gl.uniform4f(pr.u.uHead, a ? a.head[0] : 0, a ? a.head[1] : 0, a ? a.head[2] : 0, a ? ar : 0); if (a) gl.uniform3f(pr.u.uGrip, ...a.G);
    gl.uniform4f(pr.u.uHead2, b ? b.head[0] : 0, b ? b.head[1] : 0, b ? b.head[2] : 0, b ? br : 0); if (b) gl.uniform3f(pr.u.uGrip2, ...b.G);
  }
  function draw(ptr) {
    if (!W) resize();
    const T = g.T, lampX = Math.sin(lampA) * 0.55, flick = 1 + 0.018 * Math.sin(clock * 9.1) + 0.014 * Math.sin(clock * 23.7), lampI = 1.0 * flick * (1 + 0.18 * done), LY = 0.86;
    gl.bindTexture(gl.TEXTURE_2D, tPlate); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 64, 64, gl.RGBA, gl.UNSIGNED_BYTE, plateData);
    gl.disable(gl.BLEND);
    // face of the disc
    let pr = P.SURF; gl.useProgram(pr.p); gl.bindFramebuffer(gl.FRAMEBUFFER, surf.f); gl.viewport(0, 0, SURFN, SURFN); bind(pr, 'uIds', tIds, 0); bind(pr, 'uPlate', tPlate, 1); bind(pr, 'uProf', tProf, 2);
    const vs = [...ring.values()].sort((p, q) => Math.hypot(q.c, q.s) - Math.hypot(p.c, p.s)).slice(0, 8), mu = new Float32Array(32), mc = new Float32Array(16), since = g.t - g.ringAt, beat = 0.62 + 0.38 * Math.cos(since / T.beat * 6.2832);
    vs.forEach((v, i) => { mu[i * 4] = v.m.id; mu[i * 4 + 1] = v.m.n; mu[i * 4 + 2] = beat * Math.cos(since * (13 + 2.2 * Math.sqrt(v.m.f))); mc[i * 2] = v.c; mc[i * 2 + 1] = v.s; });
    gl.uniform1i(pr.u.uCount, vs.length); gl.uniform4fv(pr.u.uMode, mu); gl.uniform2fv(pr.u.uModeC, mc); gl.uniform1f(pr.u.uTime, clock); gl.uniform1f(pr.u.uTremble, calm || !g.down ? 0 : 0.35 + 0.4 * pull);
    { const k = half; half = [1.04, 1.04]; rect(pr, -1.04, -1.04, 1.04, 1.04); half = k; }
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, surf.t); gl.generateMipmap(gl.TEXTURE_2D);
    // hall
    use(P.BLIT, scene); bind(P.BLIT, 'uTex', hall.t, 0); gl.uniform1f(P.BLIT.u.uGain, flick * (1 + 0.5 * done)); rect(P.BLIT, -half[0], -half[1], half[0], half[1]);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const sx = sway[0] + (calm ? 0 : shake * 0.0035 * Math.sin(clock * 71)), sy = sway[1] + (calm ? 0 : shake * 0.0035 * Math.sin(clock * 83 + 1));
    const showTool = ptr.on && g.phase !== 'finale', pend = g.pending[0], tx = pend ? pend.x : g.x, ty = pend ? pend.y : g.y, isRam = ramShow > 0.5;
    const A = showTool ? pose(tx, ty, hover, false, isRam) : null, B = showTool && g.own.second && !isRam ? pose(-tx, ty, hover, true, false) : null, hr = isRam ? 0.15 : 0.095;
    // disc
    pr = P.DISC; use(pr, scene); bind(pr, 'uSurf', surf.t, 0); gl.uniform2f(pr.u.uSway, sx, sy); gl.uniform1f(pr.u.uTime, clock); gl.uniform1f(pr.u.uGlow, 1); gl.uniform1f(pr.u.uDone, done); gl.uniform1f(pr.u.uWave, g.phase === 'done' ? wave : -1); gl.uniform1f(pr.u.uDraw, pull); gl.uniform1f(pr.u.uPile, order.length ? reach : 0);
    gl.uniform2f(pr.u.uAim, showTool ? tx : 9, showTool ? ty : 9); gl.uniform4f(pr.u.uHit, ...hit); gl.uniform3f(pr.u.uLamp, lampX, LY, 0.52); gl.uniform1f(pr.u.uLampI, lampI); toolUniform(pr, A, B, hr, hr);
    let sw = [0, 0, 0, 0]; if (g.strikes && since > 0 && g.ringing(g.t) && g.phase === 'play') { const ph = (since / T.beat) % 1, near = Math.min(ph, 1 - ph) * T.beat; sw = [Math.max(0.25, 1 - since / (T.beat * 5.2)), 1 - ph, Math.exp(-Math.pow(near / 0.13, 2)), g.stack]; }
    gl.uniform4f(pr.u.uSwell, ...sw); rect(pr, -1.24, -1.24, 1.24, 1.24);
    // flakes
    if (count) { pr = P.FLAKE; use(pr, scene); gl.disable(gl.BLEND); gl.uniform2f(pr.u.uHalf, half[0], half[1]); gl.uniform1f(pr.u.uGold, Math.min(1, done * 1.6)); gl.uniform3f(pr.u.uLamp, lampX, LY, 0.62); gl.uniform1f(pr.u.uLampI, lampI); toolUniform(pr, null, null, 0, 0);
      gl.bindVertexArray(flakeVao); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, count * 8); gl.drawArraysInstanced(gl.TRIANGLES, 0, fv.length / 2, count); gl.enable(gl.BLEND); }
    // lantern
    pr = P.SPRITE; use(pr, scene); bind(pr, 'uTex', lantern.t, 0); gl.uniform4f(pr.u.uBox, -0.21, 0.76, 0.21, 1.39); gl.uniform3f(pr.u.uTurn, 0, 1.45, lampA); gl.uniform1f(pr.u.uGain, flick); rect(pr, -0.4, 0.7, 0.4, half[1]);
    // light in the air
    gl.blendFunc(gl.ONE, gl.ONE); pr = P.SHAFT; use(pr, scene); gl.uniform3f(pr.u.uLamp, lampX, 0.93, 0.5); gl.uniform1f(pr.u.uLampI, lampI); gl.uniform1f(pr.u.uTime, clock); gl.uniform1f(pr.u.uMotes, 1); rect(pr, -half[0], -half[1], half[0], half[1]);
    // mallets
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); pr = P.TOOL; use(pr, scene); gl.uniform3f(pr.u.uLamp, lampX, LY, 0.52); gl.uniform1f(pr.u.uLampI, lampI); gl.uniform1f(pr.u.uScale, 1); gl.uniform1f(pr.u.uFade, 1); const kind = isRam ? 3 : g.own.iron ? 2 : g.own.wood ? 1 : 0; gl.uniform1f(pr.u.uKind, kind);
    [A, B].forEach((q, i) => { if (!q) return; gl.uniform3f(pr.u.uG, ...q.G); gl.uniform3f(pr.u.uU, ...q.U); gl.uniform3f(pr.u.uA, ...q.A); gl.uniform3f(pr.u.uW, ...q.W); gl.uniform1f(pr.u.uLen, q.L); const f = EYE / (EYE - q.head[2]), hx = q.head[0] * f, hy = q.head[1] * f, f2 = EYE / (EYE - q.G[2]), gx = q.G[0] * f2, gy = q.G[1] * f2, m = isRam ? 0.62 : 0.24; rect(pr, Math.min(hx, gx) - m, Math.min(hy, gy) - m, Math.max(hx, gx) + m, Math.max(hy, gy) + m); });
    gl.disable(gl.BLEND);
    // bloom and finish
    let src = scene; chain.forEach((c, i) => { use(P.DOWN, c); bind(P.DOWN, 'uTex', src.t, 0); gl.uniform2f(P.DOWN.u.uPx, 1 / src.w, 1 / src.h); gl.uniform1f(P.DOWN.u.uCut, i ? 0 : 0.85); rect(P.DOWN, -half[0], -half[1], half[0], half[1]); src = c; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = chain.length - 1; i > 0; i--) { use(P.UP, chain[i - 1]); bind(P.UP, 'uTex', chain[i].t, 0); gl.uniform2f(P.UP.u.uPx, 1 / chain[i].w, 1 / chain[i].h); gl.uniform1f(P.UP.u.uAmt, 0.75); rect(P.UP, -half[0], -half[1], half[0], half[1]); }
    gl.disable(gl.BLEND); use(P.FINAL, null); bind(P.FINAL, 'uTex', scene.t, 0); bind(P.FINAL, 'uBloom', chain[0].t, 1); gl.uniform1f(P.FINAL.u.uTime, calm ? 0 : clock); gl.uniform1f(P.FINAL.u.uExp, exposure); rect(P.FINAL, -half[0], -half[1], half[0], half[1]);
  }
  return { step, draw, resize, onEvent, toWorld: (cx, cy) => [(cx / innerWidth * 2 - 1) * half[0], (1 - cy / innerHeight * 2) * half[1]], setScale: k => { scale = k; resize(); }, get scale() { return scale; }, get landedNow() { return landedNow; }, get resting() { return order.length; }, get info() { return info; }, get flakes() { return count; } };
};
})(globalThis);
