(() => {
  const $ = id => document.getElementById(id), glc = $('gl'), over = $('over'), g = over.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, q = new URLSearchParams(location.search);
  const seed = +(q.get('seed') || 7);
  let sim, draw, sound = new IceSound(), look = null, down = false, seen = false, auto = !q.has('manual'), tilt = 0, hit = 0, preview = null, wasFull = false, lastMove = null;

  try { sim = new IceSim.Ice({ seed, aspect: innerWidth / innerHeight }); draw = new IceDraw(glc, sim, calm); } catch (e) { $('hint').textContent = 'This needs WebGL2.'; console.error(e); return; }
  look = [sim.W * 0.62, 47];
  const pan = x => (x / sim.W * 2 - 1) * 0.8;

  const ICONS = {
    blade: '<path d="M9 33L30 12M26 8l8 8-5 5-8-8zM9 33l-3 3"/><path d="M12 39h24" stroke-dasharray="2 4"/>',
    maul: '<path d="M21 21L21 5M21 21L36 14M21 21L35 32M21 21L18 38M21 21L5 31M21 21L7 11"/><circle cx="21" cy="21" r="4"/>',
    split: '<path d="M6 36L19 23M19 23L22 6M19 23L37 19M28 21L36 32M20.500 14L31 7"/>',
    swell: '<circle cx="21" cy="21" r="4"/><path d="M11 15a12 12 0 0 1 20 0M11 27a12 12 0 0 0 20 0M5 11a19 19 0 0 1 32 0M5 31a19 19 0 0 0 32 0"/>',
  };
  const buttons = IceSim.UPGRADES.map(u => {
    const b = document.createElement('button'); b.innerHTML = `<svg viewBox="0 0 42 42">${ICONS[u.id]}</svg><span><b>${u.name}</b><small>${u.line}</small></span>`; b.setAttribute('aria-label', `${u.name}. ${u.line}`); b.setAttribute('aria-pressed', 'false');
    const act = () => { sound.wake(); sim.flip(u.id); b.setAttribute('aria-pressed', sim.owned[u.id]); b.classList.toggle('own', sim.owned[u.id]); flush(); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); act(); }); b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
    $('row').append(b); return b;
  });

  function flush() {
    const ev = sim.drain(); let strikes = 0, forks = 0, freed = 0;
    for (const e of ev) {
      draw.event(e);
      if (e.k === 'press') sound.press(pan(e.x));
      else if (e.k === 'strike') { if (strikes++ < 2) sound.strike(e.len, e.q, pan(e.x)); hit = 1; seen = true; }
      else if (e.k === 'run') { if (forks++ > 0 && forks < 6) sound.fork(e.delay, e.len, pan(e.x1)); }
      else if (e.k === 'tap') { sound.tap(e.big, pan(e.x)); hit = 1; seen = true; }
      else if (e.k === 'free' && !e.quiet) { if (freed++ < 3) sound.free(e.crumb ? 1 : e.n, pan(e.x)); }
      else if (e.k === 'wake') sound.bell(pan(e.x));
      else if (e.k === 'flip') e.on ? sound.buy() : sound.press(0);
      else if (e.k === 'sheet' && e.n) { sound.freeze(); $('row').classList.remove('gone'); }
      else if (e.k === 'swell') sound.swell();
      else if (e.k === 'breakup') sound.breakup();
      else if (e.k === 'clear') { sound.dawn(); $('row').classList.add('gone'); }
    }
    if (seen) $('hint').classList.add('gone');
  }
  const press = (x, y) => { look = [x, y]; draw.lamp.x = x; draw.lamp.y = y; down = true; wasFull = false; hit = 0.5; sim.press(x, y); flush(); };
  const move = (x, y) => {
    if (look && lastMove) { const n = performance.now(), v = Math.hypot(x - look[0], y - look[1]) / Math.max(4, n - lastMove) * 1000; if (down && !wasFull) sound.scrape(v, preview ? preview.q : 0); }
    lastMove = performance.now(); look = [x, y]; if (down) sim.move(x, y);
  };
  const release = (x, y) => { if (!down) return; down = false; preview = null; sound.scrape(0, 0); sim.release(x, y); flush(); };

  glc.addEventListener('pointerdown', e => { if (e.button) return; sound.wake(); try { glc.setPointerCapture(e.pointerId); } catch {} press(...draw.toWorld(e.clientX, e.clientY)); });
  glc.addEventListener('pointermove', e => { const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const c of l.length ? l : [e]) move(...draw.toWorld(c.clientX, c.clientY)); });
  glc.addEventListener('pointerup', e => release(...draw.toWorld(e.clientX, e.clientY)));
  glc.addEventListener('pointercancel', () => { down = false; preview = null; sim.drag = null; sound.scrape(0, 0); });
  glc.addEventListener('contextmenu', e => e.preventDefault());
  $('mute').onclick = () => { sound.wake(); sound.mute(!sound.muted); $('mute').setAttribute('aria-pressed', sound.muted); };

  // ---- the hand: groove, hint of where the crack will run, chisel, numbers -----------------------
  const path = (pts, a, b) => { g.beginPath(); for (let i = a; i < b; i++) { const [x, y] = draw.toScreen(pts[i][0], pts[i][1]); i === a ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); };
  function chisel(x, y, s) {
    const own = sim.owned, L = own.blade ? 1.35 : 1, press = down ? 1 : hit;
    g.save(); g.translate(x, y);
    const body = shadow => {
      g.save(); g.rotate(-0.62 + tilt); if (shadow) { g.translate(5 + 7 * (1 - press), 9 + 9 * (1 - press)); g.fillStyle = g.strokeStyle = 'rgba(0,4,8,.38)'; }
      else g.translate(0, (1 - press) * -2.5);
      const lin = (a, ...c) => { if (shadow) return 'rgba(0,4,8,.38)'; const l = g.createLinearGradient(-a, 0, a, 0); c.forEach((k, i) => l.addColorStop(i / (c.length - 1), k)); return l; };
      const heads = [0];
      for (const h of heads) {
        const w = 1.05 * s, X = h * s;
        g.save(); g.translate(X, 0); g.beginPath(); g.moveTo(-w, 0); g.lineTo(w, 0); g.lineTo(w, 4.6 * s * L); g.lineTo(w * 0.42, 5.8 * s * L); g.lineTo(-w * 0.42, 5.8 * s * L); g.lineTo(-w, 4.6 * s * L); g.closePath();
        g.fillStyle = lin(w, '#e9f4fa', '#93a9b6', '#5e7482', '#a9bfcb'); g.fill();
        if (!shadow) { g.strokeStyle = '#0b1419'; g.lineWidth = 1.6; g.stroke(); g.fillStyle = 'rgba(245,252,255,.9)'; g.beginPath(); g.moveTo(-w, 0); g.lineTo(w, 0); g.lineTo(w * 0.94, 1.0 * s); g.lineTo(-w * 0.94, 1.0 * s); g.closePath(); g.fill(); g.strokeStyle = 'rgba(20,35,45,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-w, 1.02 * s); g.lineTo(w, 1.02 * s); g.stroke(); }
        g.restore();
      }
      g.translate(0, 5.6 * s * L);
      const cw = 0.62 * s; g.fillStyle = lin(cw, '#cfdde5', '#7d929e', '#46565f'); g.fillRect(-cw, 0, cw * 2, 0.8 * s); g.fillRect(-0.4 * s, 0.7 * s, 0.8 * s, 1.1 * s);
      if (own.maul) { g.fillStyle = lin(1.15 * s, '#b9c8d0', '#6c7f8a', '#36434b'); g.beginPath(); g.roundRect(-1.15 * s, 1.0 * s, 2.3 * s, 0.9 * s, 0.25 * s); g.fill(); }
      g.translate(0, 1.7 * s); g.fillStyle = lin(0.85 * s, '#d9a266', '#a86c36', '#5e3718'); g.beginPath(); g.moveTo(-0.6 * s, 0); g.bezierCurveTo(-1.05 * s, 2 * s, -0.95 * s, 4 * s, -0.82 * s, 5.4 * s); g.quadraticCurveTo(0, 6.5 * s, 0.82 * s, 5.4 * s); g.bezierCurveTo(0.95 * s, 4 * s, 1.05 * s, 2 * s, 0.6 * s, 0); g.closePath(); g.fill();
      if (!shadow) { g.strokeStyle = '#1d1009'; g.lineWidth = 1.6; g.stroke(); g.strokeStyle = 'rgba(70,38,14,.55)'; g.lineWidth = 1; for (const o of [-0.35, 0.05, 0.42]) { g.beginPath(); g.moveTo(o * s, 0.5 * s); g.quadraticCurveTo((o + 0.12) * s, 3 * s, o * 0.9 * s, 5.3 * s); g.stroke(); } g.strokeStyle = 'rgba(255,225,180,.5)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-0.55 * s, 0.7 * s); g.quadraticCurveTo(-0.85 * s, 2.6 * s, -0.7 * s, 4.8 * s); g.stroke(); }
      g.restore();
    };
    body(true); body(false); g.restore();
  }
  function overlay(dt) {
    const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d); if (over.width !== w || over.height !== h) { over.width = w; over.height = h; }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); g.lineCap = 'round'; g.lineJoin = 'round';
    const unit = draw.toScreen(1, 0)[0] - draw.toScreen(0, 0)[0];
    if (down && sim.drag && !sim.clearAt) {
      const raw = sim.drag.raw, p = preview = sim.plan(raw), all = p ? [p] : [];
      for (const p of all) {
        g.globalCompositeOperation = 'lighter';
        p.lines.forEach((l, i) => { // the first stretch of each run, fading: aim, not a promise of the whole
          const a = i === 0 ? p.groove.length : 0, n = Math.min(l.pts.length, a + (i ? 16 : 40)); g.lineWidth = i ? 1.2 : 1.8;
          for (let k = a; k + 3 < n; k += 4) { g.strokeStyle = `rgba(150,230,255,${(i ? 0.45 : 0.75) * (1 - (k - a) / (n - a))})`; path(l.pts, k, k + 3); }
        });
        const gr = p.groove, good = p.q, col = `${190 + 65 * good},${235 - 10 * good},${255 - 90 * good}`;
        g.strokeStyle = `rgba(${col},.13)`; g.lineWidth = unit * 1.7; path(gr, 0, gr.length); g.strokeStyle = `rgba(${col},.35)`; g.lineWidth = unit * 0.62; path(gr, 0, gr.length); g.strokeStyle = 'rgba(245,252,255,.95)'; g.lineWidth = Math.max(1.5, unit * 0.2); path(gr, 0, gr.length);
        g.globalCompositeOperation = 'source-over';
        if (gr.full && !wasFull) { wasFull = true; sound.scrape(0, 0); sound.osc(0, 0.05, 0.08, 2400, pan(look[0]), 0.1); }
      }
    }
    hit = Math.max(0, hit - dt * 6);
    if (look && !sim.clearAt) {
      let want = 0; if (down && sim.drag.raw.length > 3) { const r = sim.drag.raw, a = r[Math.max(0, r.length - 8)], b = r[r.length - 1]; want = Math.max(-0.3, Math.min(0.3, -(b[0] - a[0]) * 0.05)); }
      tilt += (want - tilt) * Math.min(1, dt * 14); const [x, y] = draw.toScreen(look[0], look[1]); chisel(x, y, unit * 1.35);
    }
  }
  function hud() { const t = sim.woken + ' / ' + sim.lights.length; if ($('n').textContent !== t) $('n').textContent = t; }
  function step(dt) { for (let left = dt; left > 1e-6; left -= 1 / 60) sim.step(Math.min(left, 1 / 60)); flush(); draw.frame(dt, look); overlay(dt); hud(); }
  let last = performance.now(), times = [];
  const loop = t => { if (auto) { const dt = Math.min(0.05, (t - last) / 1000); times.push(t - last); if (times.length > 240) times.shift(); step(Math.max(0, dt)); } last = t; requestAnimationFrame(loop); };
  window.toy = { step, press, move, release, state: () => ({ t: sim.t, left: sim.left, total: sim.total, sheet: sim.sheet, clear: !!sim.clearAt, on: Object.keys(sim.owned).filter(k => sim.owned[k]), woken: sim.woken, frameMs: times.slice().sort((a, b) => a - b)[times.length >> 1] }), get sim() { return sim; }, get draw() { return draw; }, set auto(v) { auto = v; }, look: (x, y) => { look = [x, y]; } };
  addEventListener('resize', () => draw.resize());
  flush(); requestAnimationFrame(loop);
})();
