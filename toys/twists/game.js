{
  const { Sim, PROFILES, FIX, BEAM, BLOW, CUTS, PANES, TAU, WET, SWAY, LEAN, DART } = window.Cullet, S = window.Sound, $ = id => document.getElementById(id);
  const TINT = [[1, .20, .22], [1, .62, .16], [.22, .92, .50], [.30, .48, 1], [.86, .93, 1]], SPRAY = [.62, .80, .92], FIRE = [1, .50, .14], calm = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = $('c'), D = window.makeDraw(canvas), N = $('n').getContext('2d'); if (!D) $('start').textContent = 'This needs WebGL 2 with float textures.';

  let t = 0, dpr = 1, mode = 'play', titled = true, meltT = 0, heat = 0, dawn = 0, shop = 0, glow = .5, soft = 1, shown = 0, lift = 0, sink = 0, rise = 1, R = [0, 0, 1], showT = 0, fresh = 0;
  let shake = 0, punch = 0, stop = 0, slow = 0, slowed = false, swing = 9, waves = [], bits = [], glints = [], settled = [], pops = [], trail = [], drag = null, seated = 0, crowd = 0, lit = new Float32Array(PANES), setAt = [], gap = .45, fly = [-1, 0, 0, 1], dirty = true, boxes = null, lastSay = '', blow = [0, 0];
  let rings = [], cups = [], drops = [], lvl = 0, creakT = 1; const OFFS = [-1.7, -.6, .5, 1.6];
  const hand = { x: 800, y: 300, px: 800, py: 300, vx: 0, vy: 0, down: false, fire: false, taps: [], seen: false, cool: 0, hx: 800 }, pan = x => Math.max(-.75, Math.min(.75, x / sim.W * 2 - 1)), low = y => y >= sim.reach;
  const say = s => { if (s !== lastSay) { lastSay = s; if (s) $('say').textContent = s; $('say').classList.toggle('on', !!s); } };

  // ---- what flies off. Fast splinters, then a finer dust that hangs and catches the light
  const spray = (x, y, c, k, sp, vx = 0, vy = 0) => { for (let i = 0; i < k && bits.length < 1500; i++) { const a = Math.random() * TAU, v = sp * (.12 + Math.random() ** 1.7 * 1.5), w = Math.random() < .4; bits.push({ x, y, vx: Math.cos(a) * v + vx, vy: Math.sin(a) * v - 60 + vy, g: 800, d: 1.3, t: 0, l: .30 + Math.random() * .7, r: .8 + Math.random() ** 3 * 3.6, c: w ? [1, 1, 1] : c, ph: Math.random() * TAU, sp: 8 + Math.random() * 26 }); } };
  const dust = (x, y, c, k, sp, vx, vy) => { for (let i = 0; i < k && bits.length < 1300; i++) { const a = Math.random() * TAU, v = sp * Math.random() ** .6; bits.push({ x: x + Math.cos(a) * 16, y: y + Math.sin(a) * 20, vx: Math.cos(a) * v + vx, vy: Math.sin(a) * v + vy, g: 46, d: 4.2, t: 0, l: .8 + Math.random() * 1.5, r: .7 + Math.random() * 1.1, c: c.map(q => .45 + q * .55), ph: Math.random() * TAU, sp: 3 + Math.random() * 9, fine: true }); } };
  const ember = (x, y, vx, vy) => { if (!calm.matches && bits.length < 1400) bits.push({ x, y, vx, vy, g: 260, d: 1.6, t: 0, l: .35 + Math.random() * .8, r: .9 + Math.random() * 1.1, c: FIRE, ph: Math.random() * TAU, sp: 5, hot: true }); };
  // ---- water. Rings run out over the plane; a plunge throws up a cup, drops, and then a thin column from the hollow it left
  const ring = (x, a, foam = 0, r = 12, v = 520) => { rings.push({ x, a, foam, r, v, t: 0 }); if (rings.length > 12) rings.splice(rings.reduce((b, q, i) => q.a * Math.exp(-q.t * 1.5) < rings[b].a * Math.exp(-rings[b].t * 1.5) ? i : b, 0), 1); };
  const drop = (x, y, vx, vy, r) => { if (drops.length < 170) drops.push({ x, y, vx, vy, r, t: 0, ph: Math.random() * TAU, n: 5 + Math.floor(Math.random() * 3) }); };
  const splash = (p, x, y, v) => {
    const big = p.sh.big, k = Math.min(1.25, v / 1500), R = p.sh.wide * (big ? 1.2 : 1.2), up = (big ? 1090 : 740) * (.45 + .55 * k), side = Math.max(-260, Math.min(260, p.vx * .35)); if (v < 330) { ring(x, .35 * k + .1); S.bob(pan(x)); return; }
    S.splash(big, v, pan(x)); cups.push({ x, R, up, side, big, t: 0, sd: Math.random() * 9, jet: false }); if (cups.length > 9) cups.shift();
    ring(x, (big ? 1.5 : .8) * k, (big ? 1 : .7) * k, R); if (big) ring(x, .9 * k, 0, R * .3, 330);
    const n = (big ? 34 : 15) * k; for (let i = 0; i < n; i++) { const a = (Math.random() * 2 - 1), q = .45 + Math.random() * .85; drop(x + a * R, y - 6, a * (big ? 430 : 300) * (.5 + Math.random()) * k + side, -up * q * (1.12 - Math.abs(a) * .35), 2.6 + Math.random() ** 2 * (big ? 12 : 7)); }
    const m = (big ? 120 : 44) * k; for (let i = 0; i < m && bits.length < 1400; i++) { const a = Math.random() * 2 - 1, q = .2 + Math.random() * 1.15; bits.push({ x: x + a * R, y: y - 4, vx: a * (big ? 620 : 430) * Math.random() * k + side, vy: -up * q, g: 1500, d: .9, t: 0, l: .5 + Math.random() * .7, r: 1 + Math.random() ** 2 * 3, c: SPRAY, ph: Math.random() * TAU, sp: 9, wet: true }); }
    shake = Math.min(8, shake + (big ? 6 : 1.5) * k); if (big) { punch = Math.min(1, punch + .45 * k); stop = Math.max(stop, .030); if (!calm.matches) wave(x, y, 9 * k, 700); }
  };
  const wave = (x, y, a, sp) => { waves.push({ x, y, a, sp, t: 0 }); if (waves.length > 4) waves.shift(); };
  const sim = new Sim(1600, 900, {
    part(x, y, n) { S.snap(n, pan(x)); glints.push({ x, y, r: 34, c: [1, .7, .35], t: 0, l: .14 }); for (let i = 0; i < 9; i++) ember(x, y, (Math.random() - .5) * 260 + hand.vx * .12, (Math.random() - .6) * 220 + hand.vy * .12); if (titled) { titled = false; $('start').classList.remove('on'); } },
    strike(x, y, n, ax, ay) { swing = 0; blow = [ax, ay]; if (n) { S.hit(pan(x), false); shake = Math.min(7, shake + 1.2); stop = Math.max(stop, .02); } else S.swish(); },
    crack(p, x, y, go) { S.crack(pan(p.x), p.sh.big); spray(x, y, TINT[p.hue], go ? 5 : 9, 230); if (go) glints.push({ x, y, r: (p.sh.big ? 120 : 64) * (.7 + Math.min(.6, p.blow.dv / 1500)), c: [1, .97, .9], t: 0, l: p.sh.big ? .16 : .11 }); },
    shatter(p, b, worth) {
      const big = p.sh.big, hard = Math.min(1.5, .6 + b.dv / 1100); crowd += big ? 2.5 : 1; const thin = 1 / (1 + Math.max(0, crowd - 2) * .45), c = TINT[p.hue], still = calm.matches;
      if (p.mirror) S.mirror(pan(p.x)); else S.smash(p.sh.m, sim.chain, pan(p.x), b.dv);
      shake = Math.min(9, shake + (big ? 6 : 1.4) * hard); punch = Math.min(1, punch + (big ? .55 : .08)); if (big) stop = Math.max(stop, .035);
      if (sim.chain === 5 && !slowed) { slowed = true; slow = .42; } // once in a chain, when it has become a big one
      const vx = p.vx * .5, vy = p.vy * .4; spray(p.x, p.y, c, (big ? 95 : 34) * thin * hard, (big ? 760 : 520) * hard, vx, vy); spray(b.x, b.y, [1, 1, 1], (big ? 30 : 10) * thin, 700, vx, vy); dust(p.x, p.y, c, (big ? 150 : 42) * thin * hard, (big ? 420 : 230) * hard, vx * .7, vy * .5);
      if (!still) wave(p.x, p.y, (big ? 17 : 5) * hard, 950); glints.push({ x: p.x, y: p.y, r: big ? 170 : 74, c: c.map(q => q * .5 + .12), t: 0, l: .16, soft: true });
      pops.push({ x: p.x, y: p.y - 10, n: worth, t: 0, dull: b.by === 'hammer', k: Math.min(1, (sim.chain - 1) / 8) + (big ? .5 : 0) });
    },
    knock(v, x, y, a, b) { S.knock(v, pan(x), b.type || (b.sh ? 'glass' : 'heap')); if (b.type === 'anvil') for (let i = 0; i < 7; i++) ember(x, y, (Math.random() - .5) * 420, -Math.random() * 260); },
    land(p, x, y, v) { const k = Math.min(1, v / 1900); S.thump(k, pan(x)); shake = Math.min(7, shake + 3.2 * k); dust(x, y, [.5, .42, .36], 16 * k, 150, 0, -50); for (let i = 0; i < 12 * k; i++) { const c = TINT[Math.floor(Math.random() * 4)]; bits.push({ x: x + (Math.random() - .5) * 90, y: y - 4, vx: (Math.random() - .5) * 420, vy: -120 - Math.random() * 330 * k, g: 1500, d: .6, t: 0, l: .3 + Math.random() * .35, r: 1.6 + Math.random() * 3.4, c, ph: Math.random() * TAU, sp: 12 }); } },
    draw(h, len) { S.draw(len, pan(h.x)); }, loose(h) { S.loose(pan(h.x)); shake = Math.min(7, shake + 1); }, stuck(a) { S.stuck(pan(a.x)); dust(a.x, a.y, [.5, .4, .34], 9, 90, -a.d * 70, 0); },
    pierce(a, p) { spray(a.x, a.y, [1, 1, 1], 9, 420, a.d * 500, 0); }, fling(h, p) { S.fling(pan(h.x)); shake = Math.min(7, shake + (p.sh.big ? 2.5 : 1)); },
    splash(p, x, y, v) { splash(p, x, y, v); }, skip(s, on) { S.plip(pan(s.x), on ? 1.5 : .8); if (Math.random() < (on ? .55 : .25)) ring(s.x, on ? .16 : .10, 0, 3, 260); for (let i = 0; i < (on ? 3 : 1) && bits.length < 1300; i++) bits.push({ x: s.x, y: s.y, vx: s.vx * .35 + (Math.random() - .5) * 90, vy: -90 - Math.random() * 190, g: 1500, d: .8, t: 0, l: .3 + Math.random() * .25, r: 1 + Math.random() * 1.6, c: SPRAY, ph: Math.random() * TAU, sp: 9, wet: true }); },
    bounce(m, dx, dy, n) { S.bounce(n, pan(m.x)); glints.push({ x: m.x, y: m.y, r: 46, c: [1, .85, .6], t: 0, l: .14 }); for (let i = 0; i < 16; i++) ember(m.x, m.y, dx * 380 * Math.random() + (Math.random() - .5) * 200, dy * 380 * Math.random() + (Math.random() - .5) * 200); },
    clank(x, y, dx, dy) { S.clank(pan(x)); glints.push({ x, y, r: 46, c: [1, .7, .35], t: 0, l: .14 }); for (let i = 0; i < 22; i++) ember(x, y, -dx * 260 * Math.random() + (Math.random() - .5) * 420, -dy * 260 * Math.random() + (Math.random() - .7) * 300); },
    turn(d) { if (mode === 'play') S.groan(d * .5); },
    settle(s) { settled.push(s); if (!sim.soft) S.land(pan(s.x)); }, done() { mode = 'melt'; meltT = 0; S.melt(); say(`${sim.broke} of ${sim.hung} broken`); },
  }, (Math.random() * 2 ** 32) >>> 0);

  function fit() {
    const cw = innerWidth, ch = innerHeight, a = cw / ch, H = Math.round(Math.sqrt(3.4e6 / a)), W = Math.round(H * a);
    dpr = Math.min(devicePixelRatio || 1, 2, 1760 / Math.max(cw, ch)); R = D.size(cw, ch, dpr, W, H); const n = $('n'); n.width = Math.round(cw * dpr); n.height = Math.round(ch * dpr); sim.resize(W, H); sim.hang(); mode = mode === 'end' ? 'end' : 'play'; settled = []; fillBed(); dirty = true; boxes = null;
  }
  // a switch thrown: the room is hung again by the new rules
  function rehang() { if (mode !== 'play') return; release(); sim.hang(); settled = []; rings = []; cups = []; drops = []; lift = -720; sink = 0; titled = false; $('start').classList.remove('on'); fillBed(); }
  // the old stock under the new: laid from the surface down, so nearer pieces overlap farther ones
  function fillBed() {
    D.soil(sim.soft); D.clearHeap(); sim.bed(); const n = sim.heap.length, list = [];
    for (let i = 0; i < n; i++) { const h = sim.heap[i]; for (let k = 0; k < h / 11 + 1; k++) list.push([i * sim.cw + (Math.random() - .5) * 14, Math.random() * h]); }
    list.sort((a, b) => b[1] - a[1]); let run = 0;
    for (const [x, up] of list) { const r = 7 + Math.random() ** 2 * 20, m = 3 + Math.floor(Math.random() * 3), a0 = Math.random() * TAU, v = []; for (let i = 0; i < m; i++) { const a = a0 + (i + (Math.random() - .5) * .7) / m * TAU, q = r * (.6 + Math.random() * .7); v.push([Math.cos(a) * q, Math.sin(a) * q * .8]); } run = Math.random() < .5 ? run : Math.floor(Math.random() * 4); D.chip(v, [0, 0], 'bottle', x, sim.H - up + 2, 0, Math.random() * TAU, (Math.random() - .5) * 2, 1, run, 2, Math.random() * 99); }
    D.layHeap();
  }

  // ---- the hand. High up it carries fire; low down, the hammer
  const spot = i => { const l = sim.fix.filter(f => f.at === null), k = l.indexOf(sim.fix[i]); return [sim.W / 2 + (k - (l.length - 1) / 2) * 230, sim.H - 74]; };
  const where = i => { const f = sim.fix[i]; if (f.at === null) return spot(i); const s = sim.sockets[f.at]; return [s.on === 'wall' ? Math.abs(s.x - 60) : s.x, s.y - (s.on === 'floor' ? 26 : 0)]; };
  const over = (x, y) => { if (mode !== 'play' || sim.phase !== 'place') return -1; let b = -1, d = 62; sim.fix.forEach((f, i) => { const p = where(i), h = f.type === 'hammer', q = Math.min(Math.hypot(p[0] - x, p[1] - y), h && f.at !== null ? Math.hypot(p[0] + 88 - x, p[1] + 45 - y) : 99); if (q < d) { d = q; b = i; } }); return b; };
  const kindOf = type => FIX[type].on || 'air', socketAt = (x, y, type) => { let b = null, d = kindOf(type) === 'air' ? 95 : 170; sim.sockets.forEach((s, i) => { if (s.on !== kindOf(type)) return; const q = Math.hypot(s.x - x, s.y - y); if (q < d) { d = q; b = i; } }); return b; };
  function press(x, y) {
    S.wake(); hand.x = hand.px = x; hand.y = hand.py = y; hand.seen = true; hand.vx = hand.vy = 0; if (mode === 'show') gap = Math.min(gap, .12); if (mode !== 'play') return; const i = over(x, y);
    if (i >= 0) { drag = { i, x, y, x0: x, y0: y }; S.pick(); } else if (low(y)) { hand.down = true; if (hand.taps.length < 4) hand.taps.push({ x, y }); } else { hand.fire = true; trail = [{ x, y, t: 0, l: 0 }]; sim.begin(); if (!sim.canCut) S.no(); }
  }
  function moveTo(x, y) {
    const l = Math.hypot(x - hand.x, y - hand.y); if (hand.fire && mode === 'play') { if (sim.canCut && sim.stroke && sim.stroke.left > 0) { sim.slice(hand.x, hand.y, x, y); const q = trail[trail.length - 1]; trail.push({ x, y, t: 0, l: (q ? q.l : 0) + l }); if (trail.length > 90) trail.shift(); if (Math.random() < l / 26) ember(x, y, (Math.random() - .5) * 90, -Math.random() * 90); } }
    hand.x = x; hand.y = y; hand.seen = true; if (drag) { drag.x = x; drag.y = y; }
  }
  function release() { hand.down = false; hand.fire = false; sim.stroke = null; if (drag) { const f = sim.fix[drag.i], at = Math.hypot(drag.x - drag.x0, drag.y - drag.y0) < 40 ? f.at : socketAt(drag.x, drag.y, f.type); if (sim.move(drag.i, at)) { if (at !== null) { S.seat(); seated = 1; } else S.pick(); } drag = null; } }
  // in a storm the picture rolls a little; the pointer goes where the eye sees it
  const roll = () => !sim.storm || calm.matches || mode !== 'play' ? 0 : sim.lean * .062, near_ = () => sim.storm && !calm.matches ? .965 : 1;
  const at = e => { const f = roll(), c = Math.cos(f), s = Math.sin(f), k = near_(), x = (e.clientX / innerWidth - .5) * sim.W * k, y = (e.clientY / innerHeight - .5) * sim.H * k; return [sim.W / 2 + x * c + y * s, sim.H / 2 - x * s + y * c]; };
  canvas.addEventListener('pointerdown', e => { try { canvas.setPointerCapture(e.pointerId); } catch { } press(...at(e)); });
  canvas.addEventListener('pointermove', e => { const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of l.length ? l : [e]) moveTo(...at(q)); });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, release); canvas.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('resize', fit);
  $('mute').onclick = () => { S.wake(); S.mute(!S.muted); $('mute').textContent = S.muted ? 'Sound off' : 'Sound on'; };
  for (const k of ['soft', 'mirrors', 'storm']) $(k).onclick = () => { sim.want[k] = !sim.want[k]; $(k).setAttribute('aria-pressed', sim.want[k]); S.wake(); S.seat(); rehang(); };
  $('long').onclick = () => { sim.long = !sim.long; $('long').setAttribute('aria-pressed', sim.long); S.wake(); S.seat(); };

  // ---- time
  let last = performance.now(), fps = 60, rail = 0;
  const ease = (a, b, s, dt) => a + (b - a) * (1 - Math.exp(-dt * s)), ORDER = [...Array(12).keys()].flatMap(i => [(i + 7) % 12, 12 + (i + 7) % 12]).concat(24);
  function advance(dt) {
    t += dt; swing += dt; seated = Math.max(0, seated - dt * 3); let k = dt; if (stop > 0) { stop -= dt; k = 0; } else if (slow > 0) { slow -= dt; k = dt * .30; }
    crowd *= Math.exp(-dt * 3.5); if (sim.breakAge > 1) slowed = false;
    const sp = Math.hypot(hand.x - hand.px, hand.y - hand.py) / dt; hand.vx = ease(hand.vx, (hand.x - hand.px) / dt, 25, dt); hand.vy = ease(hand.vy, (hand.y - hand.py) / dt, 25, dt); hand.px = hand.x; hand.py = hand.y; const live = hand.fire && mode === 'play' && sim.canCut && sim.stroke && sim.stroke.left > 0; S.flame(live ? 200 + sp : 0);
    hand.cool -= dt; if (mode === 'play') { const gap = 1 / BLOW, q = hand.taps[0]; if (q && hand.cool <= gap - .08) { hand.taps.shift(); sim.strike(q.x, q.y, hand.vx, hand.vy); hand.cool = gap; } else if (hand.down && hand.cool <= 0) { const y = Math.max(hand.y, sim.reach + 8); if (hand.cool < -.10 || sim.near(hand.x, y).length) { sim.strike(hand.x, y, hand.vx, hand.vy); hand.cool = gap; } } } else hand.taps = [];
    if (k) {
      if (mode !== 'show') sim.step(k);
      for (const b of bits) { b.t += k; b.vy += b.g * k; if (sim.storm) b.vx += sim.ax * .6 * k; const d = Math.exp(-k * b.d); b.vx *= d; b.vy *= d; if (b.fine) b.vx += Math.sin(t * 2 + b.ph) * 10 * k; b.x += b.vx * k; b.y += b.vy * k; } const wl = sim.soft ? sim.H * WET : 1e9; bits = bits.filter(b => b.t < b.l && !(b.vy > 0 && b.y > wl + (b.ph - 2) * 6 && b.y < wl + 60));
      for (const q of drops) { q.t += k; q.vy += 1700 * k; q.vx += sim.ax * .6 * k; q.x += q.vx * k; q.y += q.vy * k; if (q.vy > 0 && q.y > sim.surf(q.x)) { q.dead = true; if (q.r > 5) { ring(q.x, .012 * q.r, 0, 3, 240); S.plip(pan(q.x), .8); sim.dent(q.x, 14, q.r * 4); } } } drops = drops.filter(q => !q.dead && q.t < 3);
      for (const r of rings) { r.t += k; r.r += r.v * Math.exp(-r.t * .7) * k; } rings = rings.filter(r => r.t < 3);
      for (const c of cups) { c.t += k; const at = c.big ? .34 : .25; if (!c.jet && c.t > at) { c.jet = true; ring(c.x, c.big ? .7 : .35, 0, 6, 400); for (let i = 0; i < (c.big ? 9 : 4); i++) drop(c.x + (Math.random() - .5) * 12, sim.surf(c.x) - 10, (Math.random() - .5) * 90 + c.side * .3, -c.up * (.8 + Math.random() * .45), 3 + Math.random() * (c.big ? 9 : 5)); } } cups = cups.filter(c => c.t < 1.5);
      if (sim.soft && mode === 'play') for (const p of sim.pieces) if (p.sub > .1) { const up = p.vy < -26; if (p.rose && !up && p.vy > -5) { p.rose = false; ring(p.x, p.sh.big ? .30 : .17, 0, p.sh.wide * .7, 300); } else if (up) p.rose = true; } 
      if (sim.storm && mode === 'play') { creakT -= k * (.25 + Math.abs(Math.cos(sim.stormT * TAU / SWAY)) * 1.6); if (creakT < 0 && sim.ropes.length) { const r = sim.ropes[Math.floor(Math.random() * sim.ropes.length)], p = r.c[0]; creakT = .35 + Math.random() * .6; S.creak(pan(p.x), p.sh.big ? .16 : .09); } }
      // each burning end: the fire runs along the rope, and drops a little of itself
      for (const T of sim.tails) if (T.hot && T.t < 1.7 && Math.random() < k * 9) { const q = T.pts[Math.max(0, T.pts.length - 1 - Math.floor(T.t * 4 * Math.random()))]; ember(q.x, q.y, q.vx * .3 + (Math.random() - .5) * 40, q.vy * .3); }
    }
    for (const q of trail) q.t += dt; if (!live && trail.length) for (const q of trail) q.t += dt * .8; trail = trail.filter(q => q.t < .34); for (const g of glints) g.t += k || dt * .3; glints = glints.filter(g => g.t < g.l); for (const p of pops) p.t += dt; pops = pops.filter(p => p.t < 1.1);
    shake *= Math.exp(-dt * 12); punch *= Math.exp(-dt * 9); for (const w of waves) w.t += dt; waves = waves.filter(w => w.t < .7);
    if (mode === 'melt') { meltT += dt / 1.5; heat = Math.sin(Math.min(1, meltT) * Math.PI); lift = -760 * Math.min(1, meltT) ** 2; sink = 420 * Math.min(1, meltT) ** 2; if (meltT >= 1) { sim.pieces = []; sim.ropes = []; sim.tails = []; sim.shards = []; sim.mirrors = []; sim.grilles = []; sim.darts = []; drops = []; cups = []; rings = []; settled = []; D.clearHeap(); rise = 0; mode = 'show'; showT = 0; } }
    else heat = ease(heat, 0, 3, dt);
    if (mode === 'show') { // the broken glass sets itself in the window
      showT += dt; const want = sim.panes, left = want - setAt.length, last = setAt[setAt.length - 1]; if (showT > .35 && left > 0 && (!setAt.length || t - last >= gap)) { if (!setAt.length || t - last > 1) gap = Math.min(.45, 2.4 / left); setAt.push(t); S.slide(gap); }
      if (left <= 0 && showT > .8 && (!setAt.length || t - last > gap + .8)) shown = sim.bank;
      if (shown >= sim.bank) { if (sim.whole) { mode = 'end'; S.dawn(); say(`${sim.stats.broken} pieces, ${sim.stats.shards.toLocaleString()} shards, best chain ${sim.stats.best}`); } else if (showT > 1.5) { sim.next(); mode = 'play'; lift = -720; sink = 0; fillBed(); fresh = 1; say(''); } }
    }
    if (mode === 'play') { lift = Math.abs(lift) < .3 ? 0 : ease(lift, 0, 6, dt); rise = Math.min(1, rise + dt * 1.6); say(!titled && sim.phase === 'place' && sim.fix.some(f => f.at === null) && !drag ? 'Drag them into place' : ''); }
    const sh = mode === 'show' || mode === 'end' || (mode === 'melt' && meltT > .5); rail = ease(rail || sim.reach, sim.reach, 9, dt); hand.hx = ease(hand.hx, hand.x, low(hand.y) ? 60 : 9, dt);
    dawn = ease(dawn, mode === 'end' ? 1 : 0, .7, dt); shop = ease(shop, sh ? 1 : 0, 4, dt); soft = ease(soft, sh ? 0 : .32, 5, dt); glow = .20 + shop * .67 + dawn * .45;
    // a pane slides over its opening, drops in with a click, and then the daylight finds it
    const mid = (i, k) => i === 24 ? [0, 0] : [Math.sin(i % 12 * Math.PI / 6) * k, -Math.cos(i % 12 * Math.PI / 6) * k]; if (!dirty) boxes = []; if (fly[0] >= 0) { dirty = true; boxes && boxes.push([...mid(fly[0], fly[0] < 12 ? .46 : .84), .75]); } fly[0] = -1; for (let n = 0; n < setAt.length; n++) { const i = ORDER[n], u = t - setAt[n]; if (lit[i] >= 1) continue; if (u < gap) { const k = u / gap, e = 1 - (1 - Math.min(1, k / .72)) ** 3, drop = Math.max(0, (k - .72) / .28) ** 2, an = i % 12 * Math.PI / 6, far = i === 24 ? .3 : .34; fly = [i, Math.sin(an) * far * (1 - e), -Math.cos(an) * far * (1 - e) - (i === 24 ? far * (1 - e) : 0), 1 + .10 * (1 - drop)]; } else { if (!lit[i]) S.set(n); lit[i] = Math.min(1, Math.max(.001, (u - gap - .05) / .60)); } dirty = true; boxes && boxes.push([...mid(i, i < 12 ? .46 : .84), u < gap ? .75 : .36]); }
    S.frame(dt); S.wind(sim.storm && mode === 'play' ? .35 + .65 * Math.abs(sim.lean) / LEAN : 0); lvl = ease(lvl, sim.soft && mode === 'play' ? 1 : 0, 4, dt); for (const g of sim.grilles) g.hit = Math.max(0, g.hit - dt * 2.5); for (const m of sim.mirrors) m.hit = Math.max(0, m.hit - dt * 3);
  }

  // ---- drawing
  const ROPE = [.40, .30, .19], IRON = [.11, .10, .10], WOOD = [.34, .19, .09], CHAR = [.045, .035, .03], mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const down = p => (mode === 'melt' && p.free ? sink : lift), flick = () => calm.matches ? 3 : t % 500;
  function ropes() {
    for (const r of sim.ropes) {
      const P = sim.path(r), big = (r.a[0] || r.c[0]).sh.big || r.c[0].sh.big, w = big ? 3 : 1.7, n = P.length, o = lift; if (r.a[0] && r.a[2] !== r.a[0].sh.knot) { const b = r.a[0], e = sim.end([b, 0, b.sh.top + 12]); D.bar(e[0], e[1] + o, P[0][0], P[0][1] + o, w, ROPE, 1); }
      if (n === 2 && r.slack > 1.5) { const [a, b] = P, L = Math.hypot(b[0] - a[0], b[1] - a[1]), s = Math.sqrt(3 * r.slack * L / 8), f = k => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + s * 4 * k * (1 - k) + o]; for (let i = 0; i < 12; i++) D.bar(...f(i / 12), ...f((i + 1) / 12), w, ROPE, 1); continue; }
      for (let i = 1; i < n; i++) { const dy = n === 4 ? -14 : 0, a = P[i - 1], b = P[i], ya = i > 1 ? dy : 0, yb = i < n - 1 ? dy : 0, sx = n === 4 ? Math.sign(P[1][0] - P[2][0]) * 14 : 0, xa = n === 4 && i === 1 ? 0 : 0; D.bar(a[0] + xa, a[1] + (i === 2 ? ya : 0) + o, b[0], b[1] + (i === 2 ? yb : 0) + o, w, ROPE, 1); }
    }
    for (const T of sim.tails) {
      const P = T.pts, m = P.length - 1, o = T.end[0] ? (T.end[0].dead ? (mode === 'melt' ? sink : 0) : down(T.end[0])) : lift, w = T.end[0] && T.end[0].sh.big ? 3 : 1.8, burnt = T.hot ? Math.min(4.5, T.t * 3.6) : 0;
      for (let i = 1; i <= m; i++) { const c = Math.max(0, Math.min(1, i - (m - burnt) + .5)); D.bar(P[i - 1].x, P[i - 1].y + o, P[i].x, P[i].y + o, w * (1 - c * .35), mix(ROPE, CHAR, c), 1); }
    }
    for (const [x, y] of sim.wheels) { D.bar(x, 30 + lift, x, y + lift, 4, IRON); D.disc(12, x, y + lift, 15, 0); }
  }
  // small flames on every cut end. `far` paints only their light, into what the glass looks through
  function burning(far) {
    for (const T of sim.tails) if (T.hot && T.t < 2) {
      const P = T.pts, m = P.length - 1, life = Math.max(0, 1 - T.t / 1.75), front = Math.min(4.5, T.t * 3.6), o = T.end[0] && T.end[0].dead ? 0 : T.end[0] ? down(T.end[0]) : lift, at = u => { const q = Math.max(0, Math.min(m - .001, m - u)), i = Math.floor(q), f = q - i; return [P[i].x + (P[i + 1].x - P[i].x) * f, P[i].y + (P[i + 1].y - P[i].y) * f + o]; };
      const [ex, ey] = at(front * .6); D.glow(ex, ey, far ? 95 : 48, FIRE, (far ? .55 : .30) * life); if (far) continue;
      for (let i = 0; i < 4; i++) { const u = front * i / 3, [x, y] = at(u), s = (5 + 9 * Math.min(1, T.t * 9)) * Math.sqrt(life) * (i === 3 ? 1 : .62 + .2 * Math.sin(i * 7 + T.seg)); if (life > .02) D.flame(x, y + 4, s, i * 1.7 + x * .001, -sim.lean); }
      const [cx, cy] = at(0); D.glow(cx, cy, 9, [1, .35, .08], .9 * Math.max(0, 1 - T.t / 2)); // the end smoulders out last
    }
  }
  // fire on its own way, after a mirror
  function darts(far) {
    for (const d of sim.darts) for (let i = 1; i < d.pts.length; i++) {
      const [ax, ay, la] = d.pts[i - 1], [bx, by, lb] = d.pts[i], n = Math.max(1, Math.ceil((lb - la) / 38)), old = l => Math.min(1, ((d.len - l) / DART + (d.over ? d.t : 0)) / .36), P = u => [ax + (bx - ax) * u, ay + (by - ay) * u];
      for (let j = 0; j < n; j++) { const u = j / n, v = (j + 1) / n, l0 = la + (lb - la) * u, l1 = la + (lb - la) * v, k0 = old(l0), k1 = old(l1); if (k1 >= 1) continue; D.ribbon(...P(u), ...P(v), (far ? 28 : 15) * (1 - k0 * .55), (far ? 28 : 15) * (1 - k1 * .55), l0, l1, k0, k1, flick(), far ? .8 : 1); if (j % 3 === 0) D.glow(...P(v), far ? 170 : 66, FIRE, (far ? .20 : .08) * (1 - k1)); }
      if (i === d.pts.length - 1 && !d.over) D.glow(bx, by, far ? 190 : 46, [1, .72, .36], far ? .3 : .55);
    }
  }
  // where a bounce would go, before it is made
  function preview() {
    if (!sim.mirrors.length || mode !== 'play' || !hand.seen || drag || low(hand.y) || sim.cuts < 1 && !(hand.fire && sim.canCut) || hand.fire && !(sim.stroke && sim.stroke.left > 0)) return; let m = null, near = 460;
    for (const q of sim.mirrors) { const l = Math.hypot(q.x - hand.x, q.y - hand.y); if (l < near && l > 14 && sim.barred(hand.x, hand.y, q.x, q.y) === null) { near = l; m = q; } } if (!m) return;
    const [fx, fy] = hand.fire && sim.stroke.pts.length ? sim.from(sim.stroke, hand.x, hand.y) : [hand.x, hand.y], L = sim.route(fx, fy, m), a = Math.min(1, (460 - near) / 120); let far = 0;
    const l0 = Math.hypot(m.x - hand.x, m.y - hand.y); for (let l = 34; l < l0 - 12; l += 26) D.crumb(hand.x + (m.x - hand.x) * l / l0, hand.y + (m.y - hand.y) * l / l0, 2.2, [1, .55, .2], .45 * a, 0);
    for (let i = 2; i < L.pts.length; i++) { const [ax, ay] = L.pts[i - 1], [bx, by] = L.pts[i], l = Math.hypot(bx - ax, by - ay); for (let d = (24 - far % 24) % 24; d < l; d += 24) { const k = a * (1 - (far + d) / 1500); D.crumb(ax + (bx - ax) * d / l, ay + (by - ay) * d / l, 3.4, [1, .66, .28], 1.15 * k, 0); } far += l; }
    for (const c of L.cut) { D.glow(c.x, c.y, 30, [1, .62, .25], .75 * a); } D.glow(m.x, m.y, 74, [1, .75, .42], .30 * a);
  }
  // gratings stand in front of a rope: held fire can't pass, but what a mirror throws goes along the wall behind them
  const BARS = [.20, .185, .18];
  function grates() {
    for (const g of sim.grilles) { const o = lift, y0 = g.y0 - 8 + o, y1 = g.y1 + o, c = mix(BARS, [1, .45, .15], g.hit * .6); D.quad((g.x0 + g.x1) / 2 + 5, (y0 + y1) / 2 + 8, 66, (y1 - y0) / 2 + 22, [0, 0, 0], .5, 11);
      for (let i = 1; i < 5; i++) { const x = g.x0 + (g.x1 - g.x0) * i / 5; D.bar(x, y0, x, y1, 3.4, c); } for (let y = y1 - 34; y > y0 + 14; y -= 34) D.bar(g.x0, y, g.x1, y, 3, c); for (const x of [g.x0, g.x1]) D.bar(x, y0, x, y1 + 5, 5.5, c); D.bar(g.x0 - 5, y1, g.x1 + 5, y1, 6, c); for (const x of [g.x0, g.x1]) D.disc(7, x, y1, 10, 0); }
  }
  function mirrors() { for (const m of sim.mirrors) { const c = Math.cos(m.a) * 46, s = Math.sin(m.a) * 46; for (const v of [-1, 1]) D.bar(m.x0 + v * Math.abs(c) * .9, BEAM + lift, m.x + v * Math.abs(c), m.y + v * s * Math.sign(c || 1) + lift, 1.4, [.16, .14, .12]); D.quad(m.x + 6, m.y + 12 + lift, 74, 40, [0, 0, 0], .4, 11); } for (const m of sim.mirrors) D.mirror(m.x, m.y + lift, m.a, m.hit); }
  // lamps that lean with the room: the storm's clock
  function lamps(far) {
    if (!sim.storm) return; for (const u of [.055, .225, .775, .945]) { const L = 118, a = -sim.lean * 1.12, x0 = sim.W * u, y0 = BEAM - 6 + lift, P = (l, v = 0) => [x0 - Math.sin(a) * l + Math.cos(a) * v, y0 + Math.cos(a) * l + Math.sin(a) * v], c = P(L + 30); if (far) { D.glow(...c, 230, FIRE, .34); continue; }
      D.bar(...P(0), ...P(L), 1.8, [.30, .26, .20]); D.bar(...P(L, -13), ...P(L, 13), 4, [.52, .35, .13]); D.bar(...P(L - 7, -6), ...P(L - 7, 6), 3.5, [.52, .35, .13]); for (const v of [-13, 13]) D.bar(...P(L, v), ...P(L + 48, v * 1.15), 1.6, [.42, .28, .11]); D.bar(...P(L + 49, -17), ...P(L + 49, 17), 4.5, [.52, .35, .13]); D.flame(...P(L + 45), 15, u * 9, a * 1.5); D.glow(...c, 60, FIRE, .5); }
  }
  function ribbon(far) {
    const n = trail.length; if (n > 1) for (let i = 1; i < n; i++) { const a = trail[i - 1], b = trail[i], ka = a.t / .34, kb = b.t / .34, w = k => (far ? 26 : 13) * (1 - k * .55); D.ribbon(a.x, a.y - a.t * 40, b.x, b.y - b.t * 40, w(ka), w(kb), a.l, b.l, ka, kb, flick(), far ? .8 : 1); if (i % 3 === 0) D.glow(b.x, b.y, far ? 150 : 60, FIRE, (far ? .16 : .06) * (1 - kb)); }
  }
  const lit6 = () => sim.phase === 'done' || mode !== 'play' && mode !== 'melt' ? (mode === 'play' ? sim.cuts : 0) : sim.cuts, pilot = i => sim.W / 2 + (i - (CUTS - 1) / 2) * 46;
  // the beam that marks how high the hammer goes carries the six pilot flames
  function beam() {
    const y = rail, x0 = sim.W * .147, x1 = sim.W * .853, a = 1 - shop; if (a < .02) return; const gone = (1 - a) * 40;
    D.bar(x0, y + 9 + gone, x1, y + 9 + gone, 3 * a, IRON); D.bar(x0, y + gone, x1, y + gone, 6.5 * a, IRON); for (const x of [x0, sim.W * .32, sim.W * .68, x1]) D.disc(7, x, y + 3 + gone, 12 * a, 0);
    for (let i = 0; i < CUTS; i++) D.bar(pilot(i), y - 5 + gone, pilot(i), y - 13 + gone, 5 * a, [.62, .40, .13]);
  }
  function pilots(far) { if (shop > .5) return; for (let i = 0; i < lit6(); i++) { const x = pilot(i), y = rail - 12; if (far) D.glow(x, y - 10, 70, FIRE, .20); else { D.flame(x, y + 3, 15 + (calm.matches ? 0 : Math.sin(t * 9 + i * 2) * .8), i * .7, -sim.lean * 1.4); D.glow(x, y - 9, 34, FIRE, .22); } } }
  const STEEL = [.42, .42, .44], shaft = (x, y, d, len = 92) => { const e = x - d * len; D.bar(e, y, x - d * 16, y, 2.6, [.62, .45, .26], 2); D.spike(x - d * 8, y, 6.5, 13, d * Math.PI / 2); for (const v of [-1, 1]) for (const u of [0, 9]) D.bar(e + d * (u + 11), y, e + d * u - d * 4, y + v * 8, 1.7, [.55, .10, .08]); };
  function fixture(type, x, y, a, hit, k = 1, h = null) {
    if (type === 'spikes') { D.bar(x - 104, y + 3, x + 104, y + 3, 8, IRON); for (let i = 0; i < 9; i++) D.spike(x - 90 + i * 22.5, y - 20, 9, 25, 0, hit * .4); for (let i = 0; i < 10; i++) D.spike(x - 101 + i * 22.5, y - 14, 10, 23, 0, hit); }
    else if (type === 'trampoline') {
      const s = h ? h.since : 9, hx = h && s < 2 ? Math.max(-.8, Math.min(.8, (h.hx - x) / 84)) : 0, A = calm.matches ? 0 : 36 * Math.exp(-s * 5) * Math.cos(s * 27), Y = u => y - 50 + 5 * (1 - u * u) + A * (u < hx ? (u + 1) / (hx + 1) : (1 - u) / (1 - hx));
      for (const v of [-1, 1]) { D.bar(x + v * 104, y + 12, x + v * 104, y - 56, 5.5, IRON); D.bar(x + v * 104, y - 22, x + v * 70, y + 10, 3.5, IRON); D.disc(7, x + v * 104, y - 54, 9, 0); for (let i = 0; i < 5; i++) D.bar(x + v * (100 - i * 3.4), y - 53 + (i % 2 ? 5 : -5), x + v * (100 - (i + 1) * 3.4), y - 53 + (i % 2 ? -5 : 5), 1.5, STEEL); }
      for (let i = 0; i < 14; i++) { const u = i / 7 - 1, w = u + 1 / 7; D.bar(x + u * 84, Y(u), x + w * 84, Y(w), 5, i % 2 ? [.50, .13, .09] : [.60, .48, .30], 1); }
    }
    else if (type === 'crossbow') {
      const d = h ? h.dir : x > sim.W / 2 ? -1 : 1, X = x - (h ? 0 : d * 60), p = h ? h.pull : 0, kick = h && !calm.matches ? 9 * Math.exp(-h.since * 9) : 0, B = X - d * kick, nock = B + d * (84 - p * 58), tx = B + d * (88 - p * 24), shake_ = h && h.since < .5 ? 5 * Math.exp(-h.since * 9) * Math.sin(h.since * 90) : 0;
      D.bar(X + d * 7, y - 36, X + d * 7, y + 36, 8, IRON); D.bar(X + d * 8, y + 28, B + d * 62, y + 7, 4, IRON); D.bar(B + d * 6, y + 5, B + d * 128, y + 5, 7.5, WOOD, 2); D.bar(B + d * 92, y + 5, B + d * 104, y + 5, 11, IRON);
      for (const v of [-1, 1]) { const Q = [[B + d * 100, y + v * 4], [B + d * 104, y + v * 26], [B + d * (100 - p * 9), y + v * 46], [tx, y + v * (66 - p * 9)]]; for (let i = 1; i < 4; i++) D.bar(...Q[i - 1], ...Q[i], 5.4 - i * .9, STEEL); D.bar(tx, y + v * (66 - p * 9), nock + d * shake_, y, 1.5, [.70, .60, .44]); }
      if (!h || h.since > .7 || h.t < 1 && h.since > 5) { shaft(nock + d * 96, y - 2, d); if (p > 0) D.glow(nock + d * 90, y - 2, 20 + 26 * p, [1, .75, .4], .5 * p); }
    }
    else if (type === 'peg') { D.disc(11, x + 5, y + 9, 30, 0, .55); D.disc(8, x, y, 20 * k, hit); }
    else if (type === 'anvil') { D.quad(x + 6, y + 14, 78, 38, [0, 0, 0], .5, 11); D.anvil(x, y, k, hit); }
    else { const L = FIX.hammer.arm, s = Math.sin(a), c = Math.cos(a), hx = x - s * L, hy = y + c * L; D.disc(11, hx + 6, hy + 10, 58, 0, .45); D.bar(x, y, hx, hy, 6.5, WOOD, 2); D.disc(7, x, y, 13, 0); D.head(hx, hy, 38, 21, a); }
  }
  function wall() {
    const a = 1 - shop; if (a < .02) return; const over_ = drag ? socketAt(drag.x, drag.y, sim.fix[drag.i].type) : null, want = drag && kindOf(sim.fix[drag.i].type);
    for (const y of [sim.sockets[0].y, sim.sockets[5].y]) D.bar(sim.W * .06, y, sim.W * .94, y, 4 * a, [.075, .065, .062]);
    sim.sockets.forEach((s, i) => { if (s.on !== 'air' && sim.phase !== 'place') return; const x = s.on === 'wall' ? Math.abs(s.x - 24) : s.x, y = s.y - (s.on === 'floor' ? 12 : 0), hot = want === s.on; if (hot) D.glow(x, y, i === over_ ? 130 : 70, [1, .7, .35], i === over_ ? .5 : .22); D.disc(7, x, y, (s.on === 'air' ? 15 : 19) * a, hot ? (i === over_ ? 1 : .45) : 0); });
    sim.fix.forEach((f, i) => { if (f.at === null || drag && drag.i === i) return; const s = sim.sockets[f.at], h = sim.things.find(q => q.at === f.at); if (a > .5) fixture(f.type, s.x, h && s.on === 'floor' ? h.y : s.y, h ? h.a : 0, h ? h.hit : 0, 1, h); });
  }
  function tray() {
    if (mode !== 'play' || sim.phase !== 'place') return; const l = sim.fix.map((f, i) => i).filter(i => sim.fix[i].at === null && !(drag && drag.i === i)); const n = sim.fix.filter(f => f.at === null).length, y = sim.H - 40 + (1 - rise) * 160;
    if (n) { const w = n * 115 + 10; D.quad(sim.W / 2, y + 4, w + 40, 60, [0, 0, 0], .75, 11); D.bar(sim.W / 2 - w, y, sim.W / 2 + w, y, 8, WOOD, 2); for (const i of l) { const p = spot(i), type = sim.fix[i].type; D.glow(p[0], p[1] + 5, 120, [1, .7, .35], .16 + (calm.matches ? .05 : .07 * Math.sin(t * 3.5))); fixture(type, p[0], p[1] + (type === 'hammer' ? -76 : type === 'peg' ? 6 : type === 'spikes' ? 20 : type === 'trampoline' ? 24 : -2) + (1 - rise) * 160, 0, 0); } }
    if (drag) fixture(sim.fix[drag.i].type, drag.x, drag.y, 0, .3);
  }
  function hang() {
    for (const p of sim.pieces) {
      const S_ = p.sh, a = p.a, s = S_.s, o = down(p), co = Math.cos(a), si = Math.sin(a), ball = p.kind === 'float', N_ = (u, v) => [p.x + u * co - v * si, p.y + u * si + v * co + o], w = ball ? 6 : PROFILES[S_.parts[0].k].at(S_.top / s + 12) * s, ny = S_.top + (ball ? 2 : 13), K = p.limp ? [p.limp.x, p.limp.y + o] : N_(0, S_.knot), r = S_.big ? 2.2 : 1.3;
      if (p.limp) for (const u of [-w - 1, w + 1]) { const q = N_(u, ny), mx = (q[0] + K[0]) / 2 + (u < 0 ? -5 : 5), my = (q[1] + K[1]) / 2 + 4; D.bar(...q, mx, my, r, ROPE, 1); D.bar(mx, my, ...K, r, ROPE, 1); } else { D.bar(...K, ...N_(-w - 1, ny), r, ROPE, 1); D.bar(...K, ...N_(w + 1, ny), r, ROPE, 1); }
      D.quad(K[0], K[1], S_.big ? 6 : 3.6, S_.big ? 7 : 4.4, [1, 1, 1], 1, 2, 4);
    }
  }
  function collars() { for (const p of sim.pieces) { if (p.kind === 'float') continue; const s = p.sh.s, P = PROFILES[p.sh.parts[0].k], o = down(p), y = (P.top + (p.sh.big ? 19 : 12.5)) * s, w = P.at(y / s) * s + 1, co = Math.cos(p.a), si = Math.sin(p.a), T = p.sh.big ? 2.6 : 1.6; for (const e of [0, T * 1.7]) D.bar(p.x - w * co - (y + e) * si, p.y - w * si + (y + e) * co + o, p.x + w * co - (y + e) * si, p.y + w * si + (y + e) * co + o, T, ROPE, 1); if (p.kind === 'brick') { const u = P.top * s, v = P.foot * s; D.bar(p.x - u * si, p.y + u * co + o, p.x - v * si, p.y + v * co + o, T, ROPE, 1); } } }
  function sledge() {
    // carried small beside the pointer, so it hides nothing. The blow lands full size on the frame of the press; everything after is recoil.
    const s = swing, up = 1 - Math.min(1, Math.max(0, (s - .12) / .13)), big = up * up * (3 - 2 * up), k = .42 + .58 * big, back = Math.min(1, s / .13), rest = 1 - (1 - back) ** 3, wob = Math.exp(-s * 13) * Math.sin(s * 46) * .10, a = -.62 + rest * .30 + wob, hw = 34, hh = 19;
    const hy = Math.max(hand.y, sim.reach), x = hand.x + 3 + (blow[0] + rest * 24 - hand.x - 3) * big, y = hy + 3 + (blow[1] - rest * 5 - hy - 3) * big, co = Math.cos(a), si = Math.sin(a), L = 265;
    const P = (u, v) => [x + ((u + hw) * co - v * si) * k, y + ((u + hw) * si + v * co) * k]; D.bar(...P(0, -hh - 7), ...P(4, L), 7.4 * k, WOOD, 2); D.bar(...P(3, L * .66), ...P(4, L), 8.6 * k, [.13, .07, .05], 1); D.head(...P(0, 0), hw, hh, a, k);
  }
  function numbers() {
    const n = $('n'), k = n.width / sim.W; N.setTransform(1, 0, 0, 1, 0, 0); N.clearRect(0, 0, n.width, n.height); if (sim.storm) { const z = 1 / near_(), f = roll(), c = Math.cos(f) * z, s = Math.sin(f) * z, X = n.width / 2, Y = n.height / 2; N.setTransform(c, s, -s, c, X - c * X + s * Y, Y - s * X - c * Y); } N.textAlign = 'center'; N.lineJoin = 'round';
    for (const p of pops) { const f = p.t / 1.1, s = (p.dull ? 21 : 27 + p.k * 24) * (calm.matches ? 1 : 1 + .35 * Math.exp(-p.t * 16)); N.globalAlpha = Math.min(1, (1 - f) * 2.4); N.font = `700 ${s * k}px "Iowan Old Style",Palatino,Georgia,serif`; const x = p.x * k, y = (p.y - 34 * (1 - (1 - f) ** 2)) * k; N.lineWidth = 5 * k; N.strokeStyle = '#0a0605cc'; N.strokeText(p.n, x, y); N.fillStyle = p.dull ? '#b9ab98' : '#ffe2a8'; N.fillText(p.n, x, y); } N.globalAlpha = 1;
  }
  function render() {
    const st = { t, heat, glow, dawn, shop, soft, flick: flick() };
    if (settled.length) {
      for (const s of settled) { const th = Math.max(-1, Math.min(1, ((s.th + 1.57) % 3.14) - 1.57)); D.chip(s.v, s.m, s.k, s.x, s.y, s.rot, s.ph, th, s.s, s.hue, 1, s.seed + s.x); if (Math.random() < .4) { const r = 2 + Math.random() * 5; D.chip([[-r, -r * .5], [r * .8, -r * .7], [r * .2, r]], [0, 0], 'bottle', s.x + (Math.random() - .5) * 26, s.y + Math.random() * 6, Math.random() * TAU, 0, Math.random() - .5, 1, s.hue, 2, Math.random() * 99); } }
      settled = []; D.layHeap();
    }
    if (dirty) { D.window(lit, fly, t, boxes); dirty = false; boxes = []; }
    const fire = mode === 'play' && hand.seen && !drag && !low(hand.y), can = sim.cuts > 0 || hand.fire && sim.canCut, held = hand.fire;
    D.begin(st, () => { pilots(true); lamps(true); burning(true); ribbon(true); darts(true); if (fire && can) D.glow(hand.x, hand.y - 8, 130, FIRE, .34); });
    beam(); pilots(false); wall(); lamps(false); ropes(); mirrors(); darts(false); grates(); hang(); ribbon(false); D.props(st.flick);
    for (const p of sim.pieces) {
      const a = p.a, co = Math.cos(a), si = Math.sin(a), o = down(p), at = (u, v) => [p.x + u * co - v * si, p.y + u * si + v * co + o], go = p.doom ? 1 : 0;
      if (p.cells) { const g = 1.012 + p.hurt * .02 + go * .035; for (const c of p.cells) { const q = at(c.m[0] * c.s * g, c.m[1] * c.s * g); D.chip(c.v, c.m, c.k, q[0], q[1], a + (p.hurt * .10 + go * .12) * c.tl, c.ph, c.tl * .35, c.s, c.hue, 0, p.seed + c.ph, p.hurt + go * .9); } }
      else for (const c of p.sh.parts) D.body(c.k, p.x, p.y + o, a, c.s, p.hue, p.seed, p.hurt);
    }
    for (const s of sim.shards) if (s.wet) D.chip(s.v, s.m, s.k, s.x, s.y, s.rot, s.ph, s.th, s.s, s.hue, 1, s.seed);
    D.glass(st, false); collars(); const pond = lvl > .01 && sim.soft; if (pond) { D.props(st.flick); if (mode !== 'show' && mode !== 'end') D.heap(sim.heap, mode === 'melt' ? meltT : -(1 - rise), t, heat); D.pond(sim.h, sim.H * WET, sim.lean, calm.matches ? t * .5 : t, lvl, rings.map(r => { const k = Math.exp(-r.t * 1.5) * Math.min(1, r.t * 18 + .2); return [r.x, r.r, r.a * k, r.foam * Math.max(0, 1 - r.t / 2.2)]; })); }
    burning(false); for (const a of sim.arrows) { if (!a.stuck) { D.bar(a.x - a.d * 330, a.y, a.x - a.d * 90, a.y, 1.6, [.5, .45, .4]); shaft(a.x, a.y, a.d); } else shaft(a.x, a.y + (calm.matches ? 0 : Math.sin(a.t * 80) * 3 * Math.exp(-a.t * 9)), a.d); } D.props(st.flick);
    if (!pond && mode !== 'show' && mode !== 'end') D.heap(sim.heap, mode === 'melt' ? meltT : -(1 - rise), t, heat);
    for (const s of sim.shards) if (!s.vz && !s.wet) D.chip(s.v, s.m, s.k, s.x, s.y, s.rot, s.ph, s.th, s.s, s.hue, 1, s.seed);
    for (const q of drops) { const v = Math.hypot(q.vx, q.vy), st_ = Math.min(1.9, 1 + v / 900), a = Math.atan2(q.vy, q.vx), P = []; for (let i = 0; i < 9; i++) { const u = i / 9 * TAU, w = 1 + .16 * Math.sin(u * 2 + q.ph + q.t * 14); P.push([Math.cos(u) * q.r * st_ * w, Math.sin(u) * q.r / Math.sqrt(st_) * w]); } D.chip(P, [0, 0], 'brick', q.x, q.y, a, 0, 0, 1, 5, 1, q.ph); }
    D.glass(st, true, cups.length > 0);
    { const L = []; for (const c of cups) { const y = sim.surf(c.x), g = 1500, h = c.up * c.t - g * .5 * c.t * c.t, T = 2 * c.up / g, x = c.x + c.side * c.t * .5; if (h > 4 && c.t < T) L.push({ c: [x, y, c.R * (.72 + 1.15 * Math.sqrt(c.t)), h * (c.big ? 1.05 : 1.1)], k: [c.t / T, c.sd, 0, -sim.lean] });
      const s = c.t - (c.big ? .34 : .25), V = c.up * .98, hj = V * s - g * .5 * s * s; if (s > 0 && hj > 8) L.push({ c: [x, y, c.big ? 13 : 7.5, hj], k: [s * g / 2 / V, c.sd, 1, -sim.lean] }); } D.cups(L); }
    for (const b of bits) { const k = 1 - b.t / b.l, tw = Math.max(0, Math.sin(b.ph + b.t * b.sp)); if (b.hot) { D.crumb(b.x, b.y, b.r * 1.3, [1, .30 + .35 * k, .06 + .12 * k], 2.4 * k, b.ph); continue; } const f = b.fine ? (.16 + 2.4 * tw ** 10) * Math.min(1, k * 1.6) : (.22 + 2.6 * tw ** 6) * Math.min(1, k * 2); D.crumb(b.x, b.y, b.r * (b.fine ? 1 : .5 + .5 * k), b.c.map(v => v * .8 + .12), f, b.ph + b.t * b.sp * .4); }
    for (const g of glints) { const k = 1 - g.t / g.l; if (g.soft) D.glow(g.x, g.y, g.r, g.c, k * k * .9); else D.disc(13, g.x, g.y, g.r * (.6 + .4 * k), 0, k * k * 1.7, g.c); }
    // what the flame is about to cross takes the light first
    if (held && can && sim.stroke) { const v = Math.hypot(hand.vx, hand.vy), n = Math.min(110, sim.stroke.left); if (v > 60 && n > 0) for (const h of sim.across(hand.x, hand.y, hand.x + hand.vx / v * n, hand.y + hand.vy / v * n)) D.glow(h.x, h.y, 26, [1, .62, .25], .55); }
    preview();
    if (mode === 'play' && hand.seen && !drag && over(hand.x, hand.y) < 0) { if (low(hand.y) || hand.down || swing < .25) sledge(); if (fire && !hand.down) { if (can) { D.glow(hand.x, hand.y - 6, 40, FIRE, .4); D.flame(hand.x, hand.y + 9, held ? 19 : 15, .3); } else D.glow(hand.x, hand.y, 10, [.7, .3, .12], .8); } }
    tray(); D.props(st.flick);
    // thrown at the eye, out of focus, over everything
    let near = 0; for (const s of sim.shards) if (s.vz && near++ < 40) D.chip(s.v, s.m, s.k, s.x, s.y, s.rot, s.ph, s.th, s.s * s.z, s.hue, s.z > 1.35 ? 2 : 1, s.seed); D.glass(st, true);
    const s = calm.matches ? 0 : shake, wv = new Float32Array(16); waves.forEach((w, i) => { const k = 1 - w.t / .7; wv.set([w.x, w.y, w.t * w.sp, w.a * k * k], i * 4); });
    D.end({ t, shade: 0, tilt: roll(), zoom: near_() - (calm.matches ? 0 : punch * .014) - (s ? .008 : 0), sx: (Math.random() - .5) * s, sy: (Math.random() - .5) * s, wave: wv }); numbers();
    const c = drag ? 'held' : over(hand.x, hand.y) >= 0 ? 'grab' : ''; if (canvas.className !== c) canvas.className = c;
  }
  // P: what a frame costs on this machine
  let meter = null; const med = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(1) : '-'; }, keep = (a, v) => { a.push(v); if (a.length > 180) a.shift(); };
  addEventListener('keydown', e => { if (e.key.toLowerCase() !== 'p' || e.repeat) return; meter = meter ? null : { gap: [], js: [], gpu: [], timer: D.timer(), next: 0 }; $('meter').hidden = !meter; });
  function frame(now) {
    const M = meter, from = M && performance.now(); if (M) { keep(M.gap, now - last); M.timer && M.timer.start(); }
    tickFrame(now);
    if (M) { M.timer && M.timer.stop(v => keep(M.gpu, v)); keep(M.js, performance.now() - from); if (now > M.next) { M.next = now + 500; $('meter').textContent = `frame ${med(M.gap, .5)} ms, 95th ${med(M.gap, .95)}\nscript ${med(M.js, .5)} ms, 95th ${med(M.js, .95)}\n${M.timer ? `GPU ${med(M.gpu, .5)} ms, 95th ${med(M.gpu, .95)}` : 'no GPU timer'}\n${canvas.width} x ${canvas.height}`; } }
  }
  function tickFrame(now) {
    const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; if (dt > 0) fps += (1 / dt - fps) * .05; sim.flat = calm.matches;
    if (!window.toy.hold && dt) { const k = Math.max(1, Math.ceil(dt / (1 / 60) - .01)); for (let i = 0; i < k; i++) advance(dt / k); render(); } requestAnimationFrame(frame);
  }
  window.toy = { step: advance, press, move: moveTo, release, set(k, on) { if (sim.want[k] !== on) $(k).click(); }, state: () => ({ mode, phase: sim.phase, bank: sim.bank, cuts: sim.cuts, shift: sim.shift, broke: sim.broke, hung: sim.hung, shards: sim.shards.length, bits: bits.length, fps }), sim, hand, render, draw: D, hold: false };
  if (D) { fit(); requestAnimationFrame(frame); }
}
