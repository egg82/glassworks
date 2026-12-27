// Draws the rules' state. Reads the sim, never changes it.
window.IceDraw = class {
  constructor(canvas, sim, calm) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available');
    gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
    this.canvas = canvas; this.sim = sim; this.calm = calm; this.now = 0;
    this.r = IceSim.rng(99);
    this.view = { x: sim.W / 2, y: sim.H / 2, zoom: 1 };
    this.kick = { x: 0, y: 0, vx: 0, vy: 0 };
    this.dots = []; this.floes = new Map(); this.hair = []; this.awake = []; this.grow = 1; this.aur = 0.9; this.lampK = 1;
    this.lamp = { x: sim.W * 0.6, y: 50 };
    const S = IceShaders, P = (v, f) => this.prog(v, f);
    this.p = {
      water: P(S.full, S.water), ice: P(S.iceV, S.iceF), flat: P(S.iceV, S.flatF), wall: P(S.wallV, S.wallF), crack: P(S.crackV, S.crackF),
      plane: P(S.planeV, S.planeF), line: P(S.lineV, S.lineF), dot: P(S.dotV, S.dotF), boat: P(S.boatV, S.boatF), down: P(S.full, S.down), up: P(S.full, S.up), post: P(S.full, S.post),
    };
    this.vao0 = gl.createVertexArray();
    this.sheet = this.mesh(); this.crackB = this.inst([4, 4]); this.dotB = this.inst([4, 4, 2]);
    this.dotA = new Float32Array(10 * 3000);
    this.boatTex = this.canvasTex(this.paintBoat(), true);
    this.resize();
  }
  prog(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h) + s.split('\n').slice(0, 30).join('\n'));
      gl.attachShader(p, h);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  vbo(layout, div) {
    const gl = this.gl, vao = gl.createVertexArray(), b = gl.createBuffer(); let o = 0; const st = layout.reduce((a, c) => a + c, 0) * 4;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    layout.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, o); if (div) gl.vertexAttribDivisor(i, 1); o += n * 4; });
    gl.bindVertexArray(null); return { vao, b, n: 0, st: st / 4 };
  }
  inst(l) { return this.vbo(l, true); }
  mesh() { return { top: this.vbo([2, 1]), wall: this.vbo([2, 3]), line: this.vbo([4, 4], true) }; }
  fill(v, data, n) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, v.b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); v.n = n ?? data.length / v.st; }
  drop(m) { for (const k of ['top', 'wall', 'line']) { this.gl.deleteBuffer(m[k].b); this.gl.deleteVertexArray(m[k].vao); } }
  canvasTex(c, mip) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
    this.texp(gl.LINEAR, mip); return t;
  }
  texp(f, mip) {
    const gl = this.gl; for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : f); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  }
  target(w, h) {
    const gl = this.gl, t = gl.createTexture(), f = gl.createFramebuffer(); w = Math.max(2, w | 0); h = Math.max(2, h | 0);
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); this.texp(gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h };
  }
  resize() {
    const gl = this.gl, c = this.canvas, dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(2, Math.round(c.clientWidth * dpr)), h = Math.max(2, Math.round(c.clientHeight * dpr));
    if (w === c.width && h === c.height && this.ms) return;
    c.width = w; c.height = h;
    if (this.ms) { for (const t of [this.scene, this.light, ...this.mips]) { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); } gl.deleteFramebuffer(this.ms); gl.deleteRenderbuffer(this.rb); }
    this.scene = this.target(w, h); this.light = this.target(w / 6, h / 6);
    this.mips = [2, 4, 8, 16, 32].map(k => this.target(w / k, h / k));
    this.ms = gl.createFramebuffer(); this.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA16F, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.rb);
  }
  half() { const c = this.canvas, k = Math.min(c.width / this.sim.W, c.height / this.sim.H) * this.view.zoom; return [c.width / 2 / k, c.height / 2 / k]; }
  toWorld(px, py) { const c = this.canvas, [a, b] = this.half(); return [this.view.x + (px / c.clientWidth * 2 - 1) * a, this.view.y + (py / c.clientHeight * 2 - 1) * b]; }
  toScreen(x, y) { const c = this.canvas, [a, b] = this.half(); return [((x - this.view.x) / a + 1) / 2 * c.clientWidth, ((y - this.view.y) / b + 1) / 2 * c.clientHeight]; }

  // ---- painted once per reach -----------------------------------------------
  bake() {
    const s = this.sim, k = Math.min(16, Math.max(10, this.canvas.height / 100 * 1.15)), c = document.createElement('canvas'); c.width = Math.round(s.W * k); c.height = Math.round(s.H * k);
    const g = c.getContext('2d'), r = IceSim.rng(s.seed * 17 + s.sheet * 101 + 3); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.scale(k, k); g.lineCap = 'round'; g.lineJoin = 'round';
    g.globalCompositeOperation = 'lighter';
    const ink = a => `rgba(150,190,210,${a})`;
    for (let i = 0; i < 90; i++) { // broad cloudy strokes
      const x = r() * s.W, y = r() * s.H, R = 5 + r() * 16, q = g.createRadialGradient(0, 0, 0, 0, 0, R); q.addColorStop(0, ink(0.10 + r() * 0.1)); q.addColorStop(1, ink(0));
      g.save(); g.translate(x, y); g.rotate(-0.6 + r() * 0.5); g.scale(1, 0.22 + r() * 0.3); g.fillStyle = q; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.restore();
    }
    for (let i = 0; i < 46; i++) { // flat planes inside the glass
      const x = r() * s.W, y = r() * s.H, R = 7 + r() * 17, n = 4 + (r() * 3 | 0), a0 = r() * 6.3, q = g.createLinearGradient(x, y - R * 0.7, x + (r() - 0.5) * R, y + R * 0.7); q.addColorStop(0, ink(0.10 + r() * 0.16)); q.addColorStop(0.7, ink(0.02)); q.addColorStop(1, ink(0));
      g.fillStyle = q; g.beginPath(); for (let j = 0; j < n; j++) { const a = a0 + (j + r() * 0.6) / n * 6.28, d = R * (0.6 + r() * 0.5); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8); } g.closePath(); g.fill();
    }
    for (let i = 0; i < 150; i++) { // fine scratches
      const x = r() * s.W, y = r() * s.H, a = -0.7 + (r() < 0.6 ? r() * 0.4 : r() * 3), l = 3 + r() * r() * 26;
      g.strokeStyle = ink(0.08 + r() * 0.16); g.lineWidth = 0.05 + r() * 0.08; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + r() - 0.5, y + Math.sin(a) * l * 0.5 + r() - 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    const old = (x, y, a, w, len, depth) => { // a healed fracture and its plane going down into the ice
      const pts = [[x, y]]; let wn = w; const side = r() < 0.5 ? 1 : -0.7;
      for (let l = 0; l < len;) { const st = 2.2 + r() * 5; a += (r() - 0.5) * 0.62; x += Math.cos(a) * st; y += Math.sin(a) * st; l += st; pts.push([x, y]);
        if (depth < 2 && r() < 0.34) old(x, y, a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.6), w * 0.6, len * (0.25 + r() * 0.3), depth + 1); }
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1], t = 1 - i / pts.length, D = (1.6 + r() * 3.6) * w * (0.4 + 0.6 * t), nx = side * 0.5 * D, ny = D;
        const mx = (ax + bx) / 2, my = (ay + by) / 2, dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), px = -dy / L, py = dx / L, off = nx * px + ny * py;
        const q = g.createLinearGradient(mx, my, mx + px * off, my + py * off), al = (0.16 + r() * 0.26) * (0.4 + 0.6 * t);
        q.addColorStop(0, ink(al * 1.35)); q.addColorStop(0.35, ink(al * 0.6)); q.addColorStop(1, ink(0)); g.fillStyle = q;
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(bx + nx, by + ny * (0.8 + r() * 0.4)); g.lineTo(ax + nx, ay + ny); g.closePath(); g.fill();
        wn = w * (0.35 + 0.65 * t); g.strokeStyle = ink(0.38 + 0.3 * t * w); g.lineWidth = 0.09 + wn * 0.13; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
        if (r() < 0.6) for (let m = 0; m < 9; m++) { const u = r(), o = (r() - 0.5) * 3; g.fillStyle = ink(0.25 + r() * 0.4); g.beginPath(); g.arc(ax + dx * u + px * o, ay + dy * u + py * o, 0.04 + r() * r() * 0.16, 0, 7); g.fill(); }
      }
    };
    for (let i = 0; i < Math.round(s.W / 11); i++) old(r() * s.W, r() * s.H, r() * 6.3, 0.55 + r() * 0.65, 22 + r() * 46, 0);
    for (let i = 0; i < 34; i++) { // stacks of trapped bubbles
      const x = r() * s.W, y = r() * s.H, n = 3 + r() * 9;
      for (let j = 0; j < n; j++) { const R = (0.12 + r() * 0.42) * (1 - j / n * 0.6), X = x + (r() - 0.5) * 3, Y = y + (r() - 0.5) * 3; g.strokeStyle = ink(0.28 + r() * 0.3); g.lineWidth = 0.07; g.beginPath(); g.ellipse(X, Y, R, R * 0.8, 0, 0, 7); g.stroke(); g.fillStyle = ink(0.12); g.fill(); }
    }
    const gl = this.gl; if (this.bakeTex) gl.deleteTexture(this.bakeTex); this.bakeTex = this.canvasTex(c, true);
    if (this.tintTex) gl.deleteTexture(this.tintTex); this.tintTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tintTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, s.fw, s.fh, 0, gl.RGBA, gl.FLOAT, s.tint); this.texp(gl.LINEAR);
  }
  paintBoat() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), r = IceSim.rng(5);
    g.translate(512, 256); g.lineJoin = 'round';
    const hull = (k, sq) => { g.beginPath(); g.moveTo(-440 * k, -128 * sq); g.bezierCurveTo(-180 * k, -218 * sq, 200 * k, -190 * sq, 462 * k, 0); g.bezierCurveTo(200 * k, 190 * sq, -180 * k, 218 * sq, -440 * k, 128 * sq); g.closePath(); };
    g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 34; g.shadowOffsetY = 18; hull(1, 1); g.fillStyle = '#6d5a43'; g.fill(); g.shadowColor = 'transparent';
    let q = g.createLinearGradient(0, -200, 0, 200); q.addColorStop(0, '#a88f6c'); q.addColorStop(0.5, '#7c6850'); q.addColorStop(1, '#4b3e31'); g.fillStyle = q; g.fill(); g.strokeStyle = '#1c1713'; g.lineWidth = 6; g.stroke();
    hull(0.945, 0.86); g.fillStyle = '#2a231d'; g.fill(); g.save(); g.clip();
    q = g.createLinearGradient(0, -170, 0, 170); q.addColorStop(0, '#1a1613'); q.addColorStop(0.4, '#4a3d30'); q.addColorStop(1, '#6b5842'); g.fillStyle = q; g.fillRect(-460, -200, 920, 400);
    for (let i = -6; i <= 6; i++) { // floor planks follow the hull
      const y = i * 27; g.strokeStyle = 'rgba(12,9,7,.75)'; g.lineWidth = 4; g.beginPath(); g.moveTo(-440, y * 0.9); g.bezierCurveTo(-150, y * 1.2, 150, y * 1.1, 450, y * 0.1); g.stroke();
      g.strokeStyle = 'rgba(190,165,125,.16)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-440, y * 0.9 + 4); g.bezierCurveTo(-150, y * 1.2 + 4, 150, y * 1.1 + 4, 450, y * 0.1 + 3); g.stroke();
    }
    for (let i = 0; i < 260; i++) { g.strokeStyle = r() < 0.5 ? 'rgba(0,0,0,.16)' : 'rgba(210,190,150,.09)'; g.lineWidth = 1 + r() * 2; const x = -430 + r() * 820, y = -165 + r() * 330, l = 20 + r() * 90; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (r() - 0.5) * 6); g.stroke(); }
    for (const x of [-330, -130, 80, 270]) { g.strokeStyle = 'rgba(20,15,11,.8)'; g.lineWidth = 11; g.beginPath(); g.moveTo(x, -200); g.quadraticCurveTo(x + 24, 0, x, 200); g.stroke(); g.strokeStyle = 'rgba(170,145,110,.35)'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 6, -200); g.quadraticCurveTo(x + 18, 0, x - 6, 200); g.stroke(); }
    g.restore();
    for (const [x, w, h] of [[-250, 82, 172], [-20, 86, 176], [205, 70, 132]]) { // seats
      g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x - w / 2 + 10, -h + 14, w, h * 2);
      q = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); q.addColorStop(0, '#b39a76'); q.addColorStop(0.5, '#8d7757'); q.addColorStop(1, '#66543f'); g.fillStyle = q; g.fillRect(x - w / 2, -h, w, h * 2);
      g.strokeStyle = 'rgba(25,18,13,.85)'; g.lineWidth = 4; g.strokeRect(x - w / 2, -h, w, h * 2); g.lineWidth = 3; g.beginPath(); g.moveTo(x, -h); g.lineTo(x + 3, h); g.stroke();
      for (let i = 0; i < 16; i++) { g.strokeStyle = 'rgba(30,22,15,.22)'; g.lineWidth = 1.5; const X = x - w / 2 + r() * w; g.beginPath(); g.moveTo(X, -h + r() * h); g.lineTo(X + (r() - 0.5) * 5, r() * h); g.stroke(); }
    }
    hull(0.97, 0.93); g.strokeStyle = 'rgba(214,190,148,.55)'; g.lineWidth = 7; g.stroke(); hull(0.945, 0.86); g.strokeStyle = 'rgba(15,11,8,.8)'; g.lineWidth = 5; g.stroke();
    g.fillStyle = '#7d6a50'; g.fillRect(-452, -132, 26, 264); g.strokeStyle = '#1c1713'; g.lineWidth = 4; g.strokeRect(-452, -132, 26, 264);
    return c;
  }

  // ---- geometry ---------------------------------------------------------------
  // cells: indices that make one solid piece; open(e): is this side of the piece exposed?
  build(m, cells, open) {
    const s = this.sim, V = s.verts, rim = new Map(), top = [], wall = [], line = [];
    for (const i of cells) for (const k of s.cells[i].e) { const e = s.edges[k], o = open(e); if (!o) continue; for (const v of [e.a, e.b]) rim.set(v, Math.max(rim.get(v) || 0, o)); }
    for (let p = 0; p < 3; p++) { const more = new Map(); for (const i of cells) { const c = s.cells[i]; let m = 0; for (const v of c.v) m = Math.max(m, rim.get(v) || 0); if (m > 0.1) for (const v of c.v) if ((rim.get(v) || 0) < m * 0.62) more.set(v, Math.max(more.get(v) || 0, m * 0.62)); } for (const [v, x] of more) rim.set(v, x); }
    for (const i of cells) {
      const c = s.cells[i], n = c.v.length; let cx = 0, cy = 0, cr = 0; for (const v of c.v) { cx += V[v].x; cy += V[v].y; cr += rim.get(v) || 0; } cx /= n; cy /= n; cr = cr / n * 0.55;
      for (let j = 0; j < n; j++) { const a = V[c.v[j]], b = V[c.v[(j + 1) % n]]; top.push(cx, cy, cr, a.x, a.y, rim.get(a.i) || 0, b.x, b.y, rim.get(b.i) || 0); }
      for (const k of c.e) {
        const e = s.edges[k]; if (open(e) < 1) continue;
        const a = V[e.a], b = V[e.b]; let nx = b.y - a.y, ny = a.x - b.x; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
        if (nx * ((a.x + b.x) / 2 - cx) + ny * ((a.y + b.y) / 2 - cy) < 0) { nx = -nx; ny = -ny; }
        line.push(a.x, a.y, b.x, b.y, ny > 0.1 ? 0.55 : 0.24 + 0.25 * Math.max(0, -nx), 0, 0, 0);
        if (ny > 0.02) { const sh = 0.35 + 0.45 * ny - 0.38 * nx + 0.16 * Math.sin(k * 7.3), z = (k * 0.618) % 1; for (const [p, d] of [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]]) wall.push(p.x, p.y, d, sh, z); }
      }
    }
    this.fill(m.top, new Float32Array(top)); this.fill(m.wall, new Float32Array(wall)); this.fill(m.line, new Float32Array(line)); return m;
  }
  rebuildSheet() {
    const s = this.sim, I = IceSim, cells = s.cells.filter(c => c.s === I.ICE).map(c => c.i);
    this.build(this.sheet, cells, e => { const a = s.cells[e.c0].s, b = s.cells[e.c1].s; if (a === I.GONE || b === I.GONE || a === I.WATER || b === I.WATER) return 1; return e.cut ? 0.35 : 0; });
  }
  rebuildCracks() {
    const s = this.sim, I = IceSim, d = [];
    for (const e of s.edges) if (e.cut) {
      const a = s.cells[e.c0].s, b = s.cells[e.c1].s; if (a !== I.ICE && b !== I.ICE) continue;
      const f = s.verts[e.to === e.a ? e.b : e.a], t = s.verts[e.to]; d.push(f.x, f.y, t.x, t.y, e.w, e.born, e.w * 0.93, a === b ? 0 : 1);
    }
    this.hair = this.hair.filter(h => { const c = s.cells[h.c]; return c.s === I.ICE; });
    for (const h of this.hair) d.push(...h.d);
    this.fill(this.crackB, new Float32Array(d));
  }
  growHair(e) { // fine side cracks that go nowhere
    const s = this.sim, r = this.r, E = s.edges[e.e], w = E.w; if (r() > 0.16 + w * 0.5) return;
    const p = s.verts[e.to], f = s.verts[e.from]; let a = Math.atan2(p.y - f.y, p.x - f.x) + (r() < 0.5 ? -1 : 1) * (0.45 + r() * 0.75), x = p.x, y = p.y, t = E.born, ww = 0.10 + w * 0.2;
    const go = (x, y, a, t, ww, n) => { for (let i = 0; i < n; i++) {
      const l = 1.1 + r() * 2.4, X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l, c = s.cellAt((x + X) / 2, (y + Y) / 2); if (!c || c.s !== IceSim.ICE) return; t += 0.014;
      this.hair.push({ c: c.i, d: [x, y, X, Y, ww, t, ww * 0.75, 1] }); x = X; y = Y; ww *= 0.75; a += (r() - 0.5) * 0.9;
      if (r() < 0.25) go(x, y, a + (r() < 0.5 ? -0.8 : 0.8), t, ww * 0.8, 2);
    } };
    go(x, y, a, t, ww, 2 + Math.floor(r() * 3 + w * 3));
  }

  // ---- events --------------------------------------------------------------------
  dot(o) { if (this.dots.length < 1700) this.dots.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, s: 0.3, a: 0, va: 0, k: 0, t: 0, life: 0.6, c: [0.75, 0.9, 1], o: 1, drag: 3, g: 0, y2: 0 }, o)); }
  chips(x, y, n, sp, dir) {
    const r = this.r; for (let i = 0; i < n; i++) { const a = dir === undefined ? r() * 6.3 : dir + (r() - 0.5) * 2.4, v = sp * (0.25 + r()); this.dot({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: 0.12 + r() * r() * 0.5, a: r() * 6, va: (r() - 0.5) * 14, life: 0.3 + r() * 0.55, c: [0.62, 0.85, 0.95], drag: 4.5 }); }
  }
  push(x, y) { if (!this.calm) { this.kick.vx += x; this.kick.vy += y; } }
  event(e) {
    const s = this.sim, r = this.r;
    switch (e.k) {
      case 'sheet': this.bake(); this.hair = []; this.boatFree = null; for (const d of this.floes.values()) this.drop(d.m); this.floes.clear(); if (e.n) { this.grow = 0; this.rest = this.awake; this.awake = []; this.rest.forEach((a, i) => { const l = s.lights[i % s.lights.length]; a.fx = a.x; a.fy = a.y; a.tx = l.x; a.ty = l.y; a.t = 0; }); } break;
      case 'edge': { const v = s.verts[e.to], f = s.verts[e.from], w = s.edges[e.e].w; this.growHair(e); if (r() < 0.25 + w * 0.6) this.chips(v.x, v.y, 1 + (w * 2.2 | 0), 16 + w * 18, Math.atan2(v.y - f.y, v.x - f.x)); this.dot({ x: v.x, y: v.y, k: 1, s: 2 + w * 2, life: 0.14, c: [0.6, 0.9, 1], o: 0.08 + w * 0.12 }); break; }
      case 'strike': this.chips(e.x, e.y, 10, 26); this.push((r() - 0.5) * 3 * (0.3 + e.q), 2.5 * (0.3 + e.q)); break;
      case 'tap': this.chips(e.x, e.y, e.big ? 26 : 12, e.big ? 34 : 22); this.dot({ x: e.x, y: e.y, k: 1, s: e.big ? 9 : 5, life: 0.16, c: [0.7, 0.95, 1], o: 0.45 }); this.push(0, e.big ? 3.5 : 1.6); break;
      case 'snow': case 'splash': for (let i = 0; i < 9; i++) { const a = r() * 6.3; this.dot({ x: e.x, y: e.y, vx: Math.cos(a) * 9, vy: Math.sin(a) * 9, s: 0.2 + r() * 0.25, life: 0.35, c: e.k === 'snow' ? [0.5, 0.62, 0.72] : [0.2, 0.42, 0.5], o: 0.8 }); } if (e.k === 'splash') this.dot({ x: e.x, y: e.y, k: 2, s: 1, grow: 6, life: 0.7, c: [0.2, 0.5, 0.6], o: 0.16, y2: 6 }); break;
      case 'free': {
        const set = new Set(e.floe.cells); const m = this.build(this.mesh(), e.floe.cells, d => (set.has(d.c0) !== set.has(d.c1)) ? 1 : d.cut ? 0.35 : 0); this.floes.set(e.floe, { m, thick: 1.5 + Math.min(1.4, Math.sqrt(e.n) * 0.13) });
        if (e.quiet) break; const R = Math.sqrt(e.n) * 2.1; if (!e.crumb) this.dot({ x: e.x, y: e.y + 1, k: 2, s: R * 0.8, grow: 9 + R, life: 1.1, c: [0.16, 0.42, 0.5], o: 0.10, y2: 5 });
        if (e.n >= 14) this.push((r() - 0.5) * 3, 3 + Math.min(5, e.n / 25)); break;
      }
      case 'wake': {
        const l = s.lights[e.i], n = this.awake.length;
        this.awake.push({ x: e.x, y: e.y, fx: e.x, fy: e.y, tx: e.x + (r() - 0.5) * 8, ty: Math.max(8, Math.min(84, e.y + (r() - 0.5) * 8)), t: 0, hue: l.hue, p: r() * 6.3, b: (r() - 0.5) * 8, i: n });
        this.dot({ x: e.x, y: e.y, k: 2, s: 1, grow: 13, life: 0.8, c: [1, 0.62, 0.25], o: 0.45, y2: 7 }); break;
      }
      case 'swell': this.dot({ x: e.x, y: e.y, k: 2, s: 2, grow: 62, life: 0.95, c: [0.25, 0.75, 0.85], o: 0.75, y2: 16, flat: 1 }); break;
      case 'breakup': this.push(0, 6); break;
    }
  }
  tone(h) { return h < 0.72 ? [1, 0.60 + h * 0.16, 0.20 + h * 0.12] : [1, 0.45, 0.22]; }

  // ---- frame -----------------------------------------------------------------------
  frame(dt, look) {
    const gl = this.gl, s = this.sim, r = this.r; this.now += dt; this.resize();
    const fin = s.clearAt ? s.t - s.clearAt : 0, frac = 1 - s.left / s.total;
    this.aur += ((s.clearAt ? 1.2 + Math.min(1.5, fin * 0.4) : 0.9 + 0.3 * frac) - this.aur) * Math.min(1, dt * 1.5);
    this.grow = Math.min(1, this.grow + dt / 2.6);
    const k = this.kick; k.vx += (-k.x * 420 - k.vx * 20) * dt; k.vy += (-k.y * 420 - k.vy * 20) * dt; k.x += k.vx * dt; k.y += k.vy * dt;
    if (look) { this.lamp.x += (look[0] - this.lamp.x) * Math.min(1, dt * 18); this.lamp.y += (look[1] - this.lamp.y) * Math.min(1, dt * 18); }
    this.lampK += ((s.clearAt ? 0 : 1) - this.lampK) * Math.min(1, dt * 2);
    if (s.changed) { this.rebuildSheet(); s.changed = false; s.cracked = true; }
    if (s.cracked) { this.rebuildCracks(); s.cracked = false; }
    for (const [f, d] of this.floes) if (!s.floes.includes(f)) { this.drop(d.m); this.floes.delete(f); }

    const [hx, hy] = this.half(), W = this.canvas.width, H = this.canvas.height;
    const V = [this.view.x + k.x, this.view.y + k.y, hx, hy];
    let cur; const use = p => { cur = p.u; gl.useProgram(p.p); gl.uniform4fv(cur.uView, V); if (cur.uWorld) gl.uniform2f(cur.uWorld, s.W, s.H); if (cur.uT) gl.uniform1f(cur.uT, this.now); if (cur.uGrow) gl.uniform1f(cur.uGrow, this.grow); if (cur.uAurora) gl.uniform1f(cur.uAurora, this.aur); if (cur.uNow) gl.uniform1f(cur.uNow, s.t); if (cur.uShift) gl.uniform2f(cur.uShift, 0, 0); };
    const tex = (n, t, u) => { if (cur[n] === undefined) return; gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(cur[n], u); };
    const quad = () => { gl.bindVertexArray(this.vao0); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const insts = b => { if (!b.n) return; gl.bindVertexArray(b.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b.n); };
    const pose = (x, y, ox, oy, a, z) => { gl.uniform4f(cur.uPose, x, y, ox, oy); gl.uniform4f(cur.uRot, Math.cos(a), Math.sin(a), z, 0); };

    // points
    let n = 0; const A = this.dotA, put = (x, y, sz, a, c, o, kind, q) => { if (n >= 3000) return; const i = n++ * 10; A[i] = x; A[i + 1] = y; A[i + 2] = sz; A[i + 3] = a; A[i + 4] = c[0]; A[i + 5] = c[1]; A[i + 6] = c[2]; A[i + 7] = o; A[i + 8] = kind; A[i + 9] = q; };
    const T = this.now;
    for (const l of s.lights) if (!l.up) { const b = 0.42 + 0.16 * Math.sin(T * (0.7 + l.hue) + l.hue * 40), near = Math.exp(-((l.x - this.lamp.x) ** 2 + (l.y - this.lamp.y) ** 2) / 260) * 0.35; put(l.x + Math.sin(T * 0.4 + l.hue * 20) * 0.3, l.y, 5.2, 0, this.tone(l.hue), this.grow * this.grow * (b + near) * (0.75 + 0.35 * (1 - l.depth)), 3, 0); }
    const sleepN = n;
    for (const a of this.awake) {
      a.t += dt; const u = Math.min(1, a.t / 2.1), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2, lift = Math.sin(u * Math.PI);
      let x = a.fx + (a.tx - a.fx) * e + a.b * lift, y = a.fy + (a.ty - a.fy) * e - lift * 5, big = 1 + lift * 1.1;
      if (s.clearAt) { // everything lifts and turns slowly together over the open river
        const g = Math.max(0, Math.min(1, (fin - 0.6 - a.i * 0.05) / 3.6)), h = g * g * (3 - 2 * g), N = this.awake.length, q = (a.i + 0.5) / N, R = Math.sqrt(q), th = a.i * 2.39996 + fin * 0.2 * (1.5 - R);
        const X = s.W * 0.5 + Math.cos(th) * R * s.W * 0.36, Y = 44 + Math.sin(th) * R * 31; x += (X - x) * h; y += (Y - y) * h; big += Math.sin(g * Math.PI) * 0.8 + h * 0.25;
      }
      a.x = x + Math.sin(T * 0.8 + a.p) * 0.35; a.y = y + Math.cos(T * 0.65 + a.p) * 0.35;
      const c = this.tone(a.hue), f = 0.8 + 0.2 * Math.sin(T * 2 + a.p * 3);
      put(a.x, a.y + 6.5, 4, 0, c, 0.26 * f * u, 4, a.p);
      put(a.x, a.y, 3.6 * big, 0, c, f * (0.62 + 0.5 * lift), 3, 0);
    }
    if (this.rest) { let on = false; for (const a of this.rest) { a.t += dt; const u = Math.min(1, a.t / 2.4), e = u * u * (3 - 2 * u); if (u < 1) on = true; a.x = a.fx + (a.tx - a.fx) * e; a.y = a.fy + (a.ty - a.fy) * e - Math.sin(u * Math.PI) * 4; put(a.x, a.y, 4.4 - 0.6 * u, 0, this.tone(a.hue), 0.8 * (1 - u * u * 0.6) * (u < 1 ? 1 : 0), 3, 0); } if (!on) this.rest = null; }
    const lampN = n;
    for (let i = this.dots.length - 1; i >= 0; i--) {
      const d = this.dots[i]; d.t += dt; if (d.t >= d.life) { this.dots[i] = this.dots[this.dots.length - 1]; this.dots.pop(); continue; }
      const q = Math.exp(-d.drag * dt); d.vx *= q; d.vy *= q; d.x += d.vx * dt; d.y += d.vy * dt; d.a += d.va * dt; const u = d.t / d.life;
      put(d.x, d.y, d.s + (d.grow || 0) * (d.flat ? d.t : 1 - (1 - u) * (1 - u)), d.a, d.c, d.o * (d.k === 1 ? (1 - u) * (1 - u) : 1 - u * u), d.k, d.y2);
    }
    for (const t of s.tips) { const v = s.verts[t.v]; put(v.x, v.y, 1.5 + 0.35 * Math.sin(T * 5 + v.x), 0, [0.55, 0.95, 1], 0.55, 1, 0); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dotB.b); gl.bufferData(gl.ARRAY_BUFFER, A.subarray(0, n * 10), gl.DYNAMIC_DRAW);

    // light falling on things
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.light.f); gl.viewport(0, 0, this.light.w, this.light.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); use(this.p.crack); gl.uniform1f(cur.uHalo, 15); insts(this.crackB);
    gl.blendEquation(gl.FUNC_ADD); this.glowPass(use, sleepN, lampN, () => cur);

    // the scene
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND);
    use(this.p.water); tex('uLight', this.light.t, 0); quad();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const b = s.boat, bc = s.cellAt(b.x, b.y);
    if (bc && bc.s === IceSim.GONE) { b.free = b.free || s.t; const q = s.t - b.free; this.boatFree = { x: b.x + Math.max(0, q - 2) * 1.1, y: b.y + Math.sin(q * 0.9) * 0.25, a: b.a + Math.sin(q * 0.6) * 0.02, x0: 0, t: s.t }; }
    if (this.boatFree) { use(this.p.boat); gl.uniform4f(cur.uBoatAt, this.boatFree.x, this.boatFree.y, this.boatFree.a, 1); tex('uBoat', this.boatTex, 3); tex('uLight', this.light.t, 0); gl.uniform2f(cur.uRes, W, H); gl.bindVertexArray(this.vao0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }

    const piece = (m, x, y, ox, oy, a, z, shift, thick, floe, age, fade) => {
      const set = () => { pose(x, y, ox, oy, a, z); gl.uniform2f(cur.uShift, shift, 0); };
      use(this.p.flat); set(); gl.bindVertexArray(m.top.vao);
      for (const [sx, sy, o] of [[0.3, thick + 0.5, 0.34], [0.9, thick + 1.5, 0.28]]) { gl.uniform2f(cur.uShift, shift + sx, sy); gl.uniform4f(cur.uFlat, 0, 0.002, 0.004, o * fade); gl.drawArrays(gl.TRIANGLES, 0, m.top.n); }
      use(this.p.wall); set(); gl.uniform1f(cur.uThick, thick); gl.uniform1f(cur.uFade, fade); tex('uLight', this.light.t, 0); gl.bindVertexArray(m.wall.vao); gl.drawArrays(gl.TRIANGLES, 0, m.wall.n);
      use(this.p.ice); set(); tex('uLight', this.light.t, 0); tex('uBake', this.bakeTex, 1); tex('uTint', this.tintTex, 2); tex('uBoat', this.boatTex, 3);
      gl.uniform4f(cur.uBoatAt, b.x, b.y, b.a, 1); gl.uniform3f(cur.uFloe, floe, age, fade); gl.uniform4f(cur.uLamp, this.lamp.x, this.lamp.y, this.lampK, 0); gl.bindVertexArray(m.top.vao); gl.drawArrays(gl.TRIANGLES, 0, m.top.n);
      use(this.p.line); set(); gl.uniform1f(cur.uFade, fade); insts(m.line);
    };
    for (const [f, d] of this.floes) {
      const bob = f.t < 0.9 ? Math.sin(f.t * 7) * Math.exp(-f.t * 4.5) * 0.05 : 0, fade = Math.min(1, (f.life - f.t) / 2.5);
      piece(d.m, f.x, f.y + (1 - fade) * 1.5, f.ox, f.oy, f.a, (f.size || 1) - 0.02 * Math.min(1, f.t * 3) - bob * 0.5 - (1 - fade) * 0.05, 0, d.thick * (0.5 + 0.5 * fade) * Math.min(1, 0.45 + f.t * 2.5), 1, f.t, fade);
    }
    if (this.sheet.top.n) piece(this.sheet, 0, 0, 0, 0, 0, 1, 0, 2.1, 0, 0, 1);
    use(this.p.plane); insts(this.crackB);
    gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); use(this.p.crack); gl.uniform1f(cur.uHalo, 0); insts(this.crackB); gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    use(this.p.dot); this.dotB.n = n; insts(this.dotB);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.scene.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.BLEND);
    let src = this.scene; use(this.p.down);
    this.mips.forEach((m, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.viewport(0, 0, m.w, m.h); tex('uTex', src.t, 0); gl.uniform2f(cur.uStep, 1 / src.w, 1 / src.h); gl.uniform1f(cur.uCut, i ? 0 : 0.55); quad(); src = m; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); use(this.p.up);
    for (let i = this.mips.length - 1; i > 0; i--) { const m = this.mips[i], o = this.mips[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); gl.viewport(0, 0, o.w, o.h); tex('uTex', m.t, 0); gl.uniform2f(cur.uStep, 1 / m.w, 1 / m.h); quad(); }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); use(this.p.post); tex('uTex', this.scene.t, 0); tex('uBloom', this.mips[0].t, 1); quad();
  }
  glowPass(use, sleepN, lampN, cur) { // warm pools round each light, drawn wide into the light buffer
    const gl = this.gl, A = this.dotA; if (!lampN) return;
    const B = this.glowA || (this.glowA = new Float32Array(3000 * 10)); let m = 0;
    for (let i = 0; i < lampN; i++) { const o = i * 10; if (A[o + 8] !== 3) continue; const q = m++ * 10; for (let j = 0; j < 10; j++) B[q + j] = A[o + j]; B[q + 2] = i < sleepN ? 10 : 15; B[q + 7] *= i < sleepN ? 0.75 : 0.95; B[q + 8] = 1; }
    if (!this.glowB) this.glowB = this.inst([4, 4, 2]);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.glowB.b); gl.bufferData(gl.ARRAY_BUFFER, B.subarray(0, m * 10), gl.DYNAMIC_DRAW); this.glowB.n = m;
    use(this.p.dot); gl.bindVertexArray(this.glowB.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m);
  }
};
