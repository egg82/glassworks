{
  const { Sim, PANES, PROFILES, NAMES, ARMS, byId, TAU } = window.Cullet, S = window.Sound, $ = id => document.getElementById(id);
  const TINT = [[1, .20, .22], [1, .62, .16], [.22, .92, .50], [.30, .48, 1]], calm = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = $('c'), D = window.makeDraw(canvas); if (!D) $('start').textContent = 'This needs WebGL 2 with float textures.';
  // where each upgrade sits: the centre, then clockwise from the top
  const SEAT = ['grip', 'heavy', 'jars', 'ball', 'edges', 'chand', 'ripple', 'reson', 'face'];

  let t = 0, dpr = 1, mode = 'title', meltT = 0, heat = 0, dawn = 0, shop = 0, shade = 0, glow = .5, soft = 1, secs = 0, shown = 0, R = [0, 0, 1];
  let shake = 0, punch = 0, stop = 0, slow = 0, swing = 9, waves = [], bits = [], settled = [], wreck = null, blow = { x: 0, y: 0 }, hover = null, pick = 'grip', lit = new Float32Array(9), can = new Float32Array(9), dirty = true;
  const hand = { x: 800, y: 380, down: false, taps: [], seen: false }, pan = x => Math.max(-.75, Math.min(.75, x / sim.W * 2 - 1));
  // glass dust and splinters thrown by a blow
  const spray = (x, y, c, k, sp, up = 60) => { for (let i = 0; i < k && bits.length < 900; i++) { const a = Math.random() * TAU, v = sp * (.15 + Math.random() ** 1.6 * 1.2), w = Math.random() < .35; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, t: 0, l: .35 + Math.random() * .75, r: .9 + Math.random() ** 3 * 3.2, c: w ? [1, 1, 1] : c, ph: Math.random() * TAU, sp: 8 + Math.random() * 26 }); } };
  const wave = (x, y, a, sp) => { waves.push({ x, y, a, sp, t: 0 }); if (waves.length > 4) waves.shift(); };
  const sim = new Sim(1600, 900, {
    strike(x, y, r, n, big) { swing = 0; blow = { x, y, n }; if (n) { S.hit(pan(x), sim.power > 1); shake = Math.min(7, shake + .8); } else S.swish(); if (big) { wave(x, y, 15, 1150); bits.push({ ring: true, x, y, r, t: 0, l: .42 }); } },
    crack(p, how) { if (how !== 'shard' || Math.random() < .3) S.crack(pan(p.x), p.sh.r > 60); const h = how === 'hammer' ? blow : p; spray(h.x, h.y, TINT[p.hue], how === 'shard' ? 1 : 8, 240); },
    shatter(p, x, y, how) {
      const big = p.sh.r > 60, huge = p.kind === 'chandelier'; S.smash(p.sh.r, sim.combo, pan(p.x));
      shake = Math.min(11, shake + (huge ? 11 : big ? 6 : 1.6)); punch = Math.min(1, punch + (huge ? 1 : big ? .6 : .10));
      stop = Math.max(stop, huge ? .11 : big ? .065 : how === 'hammer' ? .018 : 0); if (huge) slow = .55; else if (big) slow = Math.max(slow, .13);
      spray(p.x, p.y, TINT[p.hue], huge ? 200 : big ? 90 : 26, huge ? 720 : big ? 560 : 380); if (big || how === 'hammer') wave(p.x, p.y, huge ? 26 : big ? 17 : 6, huge ? 1300 : 900);
      if (huge) wreck = { x: p.x, y: p.y, vy: 0, a: 0, va: .5 };
    },
    ring() { S.ring(); }, ball() { S.ball(); }, bell() { S.bell(); },
    settle(s) { settled.push(s); S.land(pan(s.x)); }, done() { mode = 'melt'; meltT = 0; S.melt(); },
  });

  function fit() {
    const cw = innerWidth, ch = innerHeight, a = cw / ch, H = Math.round(Math.sqrt(1.44e6 / a)), W = Math.round(H * a);
    dpr = Math.min(devicePixelRatio || 1, 2, 2560 / Math.max(cw, ch)); R = D.size(cw, ch, dpr, W, H); sim.resize(W, H); dirty = true;
    if (mode === 'title') dress(); else if (mode === 'play') { sim.start(); fillBed(); }
  }
  // the old stock under the new: laid from the surface down, so nearer pieces overlap farther ones
  function fillBed() {
    D.clearHeap(); sim.bed(); const n = sim.heap.length, list = [];
    for (let i = 0; i < n; i++) { const h = sim.heap[i]; for (let k = 0; k < h / 11 + 1; k++) list.push([i * sim.cw + (Math.random() - .5) * 14, Math.random() * h]); }
    list.sort((a, b) => b[1] - a[1]); let run = 0;
    for (const [x, up] of list) { const r = 7 + Math.random() ** 2 * 20, m = 3 + Math.floor(Math.random() * 3), a0 = Math.random() * TAU, v = []; for (let i = 0; i < m; i++) { const a = a0 + (i + (Math.random() - .5) * .7) / m * TAU, q = r * (.6 + Math.random() * .7); v.push([Math.cos(a) * q, Math.sin(a) * q * .8]); } run = Math.random() < .5 ? run : Math.floor(Math.random() * 4); D.chip(v, [0, 0], 'bottle', x, sim.H - up + 2, 0, Math.random() * TAU, (Math.random() - .5) * 2, 1, run, 2, Math.random() * 99); }
    D.layHeap();
  }

  // ---- flow
  const cash = () => { const s = Math.round(shown).toLocaleString(); if ($('cash').dataset.v !== s) { $('cash').dataset.v = s; $('cash').innerHTML = `${s}<small>glass</small>`; } };
  function play() { S.wake(); mode = 'play'; settled = []; bits = []; wreck = null; sim.start(); fillBed(); hand.down = false; hand.taps = []; $('shop').classList.remove('on'); $('start').classList.add('off'); canvas.className = ''; }
  function open_() { mode = 'shop'; sim.shards = []; sim.ball = null; settled = []; D.clearHeap(); pick = (PANES.find(p => sim.canBuy(p)) || PANES.find(p => !sim.has(p.id) && sim.canSee(p)) || PANES[0]).id; panel(); $('shop').classList.add('on'); canvas.className = 'shop'; dirty = true; }
  function panel() {
    const p = byId[pick], own = sim.has(pick), c = sim.price; $('name').textContent = p.name; $('text').textContent = p.text;
    $('bar').style.visibility = own ? 'hidden' : ''; $('bar').firstChild.style.width = Math.min(100, sim.bank / c * 100) + '%';
    $('cost').textContent = own ? 'Set' : sim.canBuy(p) ? `Set for ${c.toLocaleString()} glass` : sim.canSee(p) ? `${sim.bank.toLocaleString()} of ${c.toLocaleString()} glass` : 'Centre first';
  }
  function buy(id) {
    if (sim.has(id)) return; if (!sim.buy(id)) { S.no(); return; }
    S.set(sim.own.size); dirty = true; if (!calm.matches) shake = 3; const q = seatAt(SEAT.indexOf(id)); spray(q[0], q[1], [1, .9, .7], 40, 260, 40);
    if (sim.whole) {
      mode = 'end'; sim.own.delete('jars'); // a few pieces come back down either side of it
      for (const s of sim.slots) { s.busy = null; if (Math.abs(s.x - R[0]) > R[2] * 1.32 && Math.random() < .7) sim.hang(s); } sim.own.add('jars');
      $('shop').classList.remove('on'); canvas.className = 'shop'; S.dawn(); $('end').textContent = `${sim.stats.broken.toLocaleString()} pieces, ${sim.stats.shards.toLocaleString()} shards, ${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`; $('end').classList.add('on'); }
    else { const k = PANES.find(p => sim.canBuy(p)); if (k) pick = k.id; panel(); if (!k) $('name').textContent = byId[pick = id].name, panel(); }
  }
  const seatAt = i => i ? [R[0] + Math.sin((i - 1) / 8 * TAU) * R[2] * .62, R[1] - Math.cos((i - 1) / 8 * TAU) * R[2] * .62] : [R[0], R[1]];
  const paneAt = (x, y) => { const dx = x - R[0], dy = y - R[1], d = Math.hypot(dx, dy) / R[2]; return d > 1 ? null : d < .2 ? SEAT[0] : SEAT[1 + (Math.round(Math.atan2(dx, -dy) / TAU * 8) + 8) % 8]; };
  $('next').onclick = play; $('mute').onclick = () => { S.wake(); S.mute(!S.muted); $('mute').textContent = S.muted ? 'Sound off' : 'Sound on'; };
  function press(x, y) { S.wake(); hand.x = x; hand.y = y; hand.seen = true; if (mode === 'title') play(); if (mode === 'play') { hand.down = true; if (hand.taps.length < 4) hand.taps.push({ x, y }); } else if (mode === 'shop') { const id = paneAt(x, y); if (id) { pick = id; panel(); buy(id); } } }
  const release = () => { hand.down = false; }, at = e => [e.clientX / innerWidth * sim.W, e.clientY / innerHeight * sim.H - (e.pointerType === 'touch' && mode === 'play' ? 30 : 0)];
  canvas.addEventListener('pointerdown', e => { try { canvas.setPointerCapture(e.pointerId); } catch { } press(...at(e)); });
  canvas.addEventListener('pointermove', e => { [hand.x, hand.y] = at(e); hand.seen = true; if (mode === 'shop') { const id = paneAt(hand.x, hand.y); canvas.className = id && !sim.has(id) ? 'hot' : 'shop'; if (id && id !== hover) { pick = id; panel(); S.pick(); } hover = id; } });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, release); canvas.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('resize', fit);

  // ---- time
  let last = performance.now(), fps = 60;
  function advance(dt) {
    t += dt; if (mode !== 'title' && mode !== 'end') secs += dt; swing += dt; let k = dt;
    if (stop > 0) { stop -= dt; k = 0; } else if (slow > 0) { slow -= dt; k = dt * .32; }
    if (k) {
      if (mode !== 'shop' && mode !== 'end' || sim.pieces.length) sim.step(k, hand);
      for (const b of bits) { b.t += k; if (!b.ring) { b.vy += 760 * k; b.vx *= 1 - k * 1.2; b.x += b.vx * k; b.y += b.vy * k; } } bits = bits.filter(b => b.t < b.l);
      if (wreck) { wreck.vy += 1300 * k; wreck.y += wreck.vy * k; wreck.a += wreck.va * k; if (wreck.y > sim.H + 260) wreck = null; }
    }
    shake *= Math.exp(-dt * 12); punch *= Math.exp(-dt * 9); for (const w of waves) w.t += dt; waves = waves.filter(w => w.t < .7);
    if (mode === 'melt') { meltT += dt / 1.7; heat = Math.sin(Math.min(1, meltT) * Math.PI); for (const p of sim.pieces) { p.home = -260; } if (meltT >= 1) { sim.pieces = []; open_(); } } else heat += (0 - heat) * Math.min(1, dt * 3);
    const ease = (a, b, s) => a + (b - a) * Math.min(1, dt * s), sh = mode === 'shop' || mode === 'end' || (mode === 'melt' && meltT > .5);
    dawn = ease(dawn, mode === 'end' ? 1 : 0, .7); shop = ease(shop, sh ? 1 : 0, 4); soft = ease(soft, sh ? 0 : 1, 5); glow = .38 + shop * .52 + dawn * .62; shown = Math.abs(sim.bank - shown) < 1 ? sim.bank : ease(shown, sim.bank, 9);
    SEAT.forEach((id, i) => { const L = mode === 'title' ? 1 : sim.has(id) ? 1 : 0, C = mode === 'shop' && sim.canBuy(byId[id]) ? (id === pick ? 1.25 : .62 + .2 * Math.sin(t * 3.2)) : 0; if (Math.abs(L - lit[i]) > .002) { lit[i] = ease(lit[i], L, mode === 'title' ? 99 : 3.2); dirty = true; } else lit[i] = L; if (Math.abs(C - can[i]) > .01) { can[i] = ease(can[i], C, 10); dirty = true; } });
    S.frame(dt);
  }

  // ---- drawing
  const ROPE = [.40, .30, .19], IRON = [.12, .11, .11], BRASS = [.62, .40, .13], WOOD = [.34, .19, .09], bez = (a, b, c, k) => (1 - k) ** 2 * a + 2 * (1 - k) * k * b + k * k * c;
  function brass(x, y, a, whole) { // the chandelier's frame, with or without its glass
    const co = Math.cos(a), si = Math.sin(a), P = (u, v) => [x + u * co - v * si, y + u * si + v * co], bar = (p, q, r, c = BRASS) => D.bar(...P(...p), ...P(...q), r, c);
    bar([0, -118], [0, 76], 3.2); for (const X of ARMS) { const Y = Math.abs(X) > 100 ? 2 : 22; let p = [0, 34]; for (let i = 1; i <= 12; i++) { const k = i / 12, q = [bez(0, X * .62, X, k), bez(34, Y + 74, Y + 14, k)]; bar(p, q, 3.4 - k); p = q; } bar([X, Y + 14], [X, Y - 6], 2.6); bar([X, Y - 6], [X, Y - 34], 5, [.95, .88, .72]); if (whole) { const f = P(X, Y - 33); D.flame(f[0], f[1], 13, X * .01); D.glow(f[0], f[1] - 12, 95, [1, .55, .2], .30); } }
    for (const d of [-1, 1]) { let p = [0, -100]; for (let i = 1; i <= 10; i++) { const k = i / 10, q = [d * k * 126, -100 + 92 * k + 37 * Math.sin(k * Math.PI)]; bar(p, q, .9); p = q; } }
  }
  function hang() {
    for (const p of sim.pieces) {
      const a = p.swing * .35, top = p.kind === 'chandelier' ? -112 : PROFILES[p.sh.parts[0].k].top, x = p.x, y = p.y, tx = x - Math.sin(a) * top, ty = y + Math.cos(a) * top, rx = x - p.swing * 60, thick = p.sh.r > 60;
      if (p.kind === 'chandelier') { for (let i = 0; i < 26; i++) { const Y = ty - 6 - i * 13; if (Y < 30) break; D.ring(x, Y, 5, 2, [0, 0, 0], 0); D.bar(x - (i % 2 ? 3.4 : 0), Y - 7, x - (i % 2 ? 3.4 : 0), Y + 7, 1.7, BRASS); if (i % 2) D.bar(x + 3.4, Y - 7, x + 3.4, Y + 7, 1.7, BRASS); } brass(x, y, a, true); continue; }
      const w = p.sh.parts[0].k === 'float' ? 6 : PROFILES[p.sh.parts[0].k].at(top + 12), ny = p.sh.parts[0].k === 'float' ? 2 : 13, lift = thick ? 46 : 24;
      const N = (u, v) => [tx + u * Math.cos(a) - v * Math.sin(a), ty + u * Math.sin(a) + v * Math.cos(a)], K = [tx + Math.sin(a) * lift, ty - lift];
      D.bar(rx, 20, K[0], K[1], thick ? 3 : 1.7, ROPE, 1); D.bar(K[0], K[1], ...N(-w - 1, ny), thick ? 2.2 : 1.3, ROPE, 1); D.bar(K[0], K[1], ...N(w + 1, ny), thick ? 2.2 : 1.3, ROPE, 1); D.quad(K[0], K[1], thick ? 6 : 3.6, thick ? 7 : 4.4, [1, 1, 1], 1, 2, 4);
    }
  }
  function collars() { for (const p of sim.pieces) { if (p.kind === 'chandelier') continue; const k = p.sh.parts[0].k; if (k === 'float') continue; const P = PROFILES[k], a = p.swing * .35, y = P.top + (p.sh.r > 60 ? 19 : 12.5), w = P.at(y) + 1, co = Math.cos(a), si = Math.sin(a), T = p.sh.r > 60 ? 2.6 : 1.6; for (const o of [0, T * 1.7]) D.bar(p.x - w * co - (y + o) * si, p.y - w * si + (y + o) * co, p.x + w * co - (y + o) * si, p.y + w * si + (y + o) * co, T, ROPE, 1); } }
  function hammer() {
    // the blow lands on the frame of the press; everything after is recoil
    const s = swing, back = Math.min(1, s / .13), rest = 1 - (1 - back) ** 3, wob = Math.exp(-s * 13) * Math.sin(s * 46) * .12, a = -.66 + rest * .50 + wob, k = sim.power > 1 ? 1.42 : 1, wide = sim.has('face') ? 1.32 : 1;
    const off = 6 + rest * 26, x = hand.x + off * .9, y = hand.y + off * -.25, hw = 34 * k, hh = 19 * k * wide, co = Math.cos(a), si = Math.sin(a), L = 205 + 30 * k;
    // the head's face points left at the glass, the handle runs down to the right
    const P = (u, v) => [x + (u + hw) * co - v * si, y + (u + hw) * si + v * co];
    D.bar(...P(0, -hh - 7), ...P(8, L), 7.4 * Math.sqrt(k), WOOD, 2); D.bar(...P(5, L * .72), ...P(8, L), 8.6 * Math.sqrt(k), [.13, .07, .05], 1); D.head(...P(0, 0), hw, hh, a);
  }
  function render() {
    const st = { t, heat, glow, dawn, shop, soft };
    if (settled.length) {
      for (const s of settled) { const th = Math.max(-1, Math.min(1, ((s.th + 1.57) % 3.14) - 1.57)); D.chip(s.v, s.m, s.k, s.x, s.y, s.rot, s.ph, th, s.s, s.hue, 1, s.seed + s.x); if (Math.random() < .5) { const r = 2 + Math.random() * 5; D.chip([[-r, -r * .5], [r * .8, -r * .7], [r * .2, r]], [0, 0], 'bottle', s.x + (Math.random() - .5) * 26, s.y + Math.random() * 6, Math.random() * TAU, 0, Math.random() - .5, 1, s.hue, 2, Math.random() * 99); } }
      settled = []; D.layHeap();
    }
    if (dirty) { D.window(lit, can, t); dirty = false; }
    D.begin(st); hang(); D.props();
    for (const p of sim.pieces) {
      const a = p.swing * .35, co = Math.cos(a), si = Math.sin(a), at = (u, v) => [p.x + u * co - v * si, p.y + u * si + v * co];
      if (p.cells) { const g = 1 + (1 - Math.max(0, p.hp) / p.sh.hp) * .035 + p.hurt * .03; for (const c of p.cells) { const q = at(c.ox + c.m[0] * c.s * g, c.oy + c.m[1] * c.s * g); D.chip(c.v, c.m, c.k, q[0], q[1], a + p.hurt * c.tl * .10, c.ph, c.tl * .35, c.s, c.hue, 0, p.seed + c.ph, p.hurt); } }
      else for (const c of p.sh.parts) { const q = at(c.x, c.y); D.body(c.k, q[0], q[1], a, c.s, c.hue === undefined ? p.hue : c.hue, p.seed + c.x, p.hurt); }
    }
    D.glass(st, false); collars(); if (wreck) brass(wreck.x, wreck.y, wreck.a, false);
    if (sim.ball) { const b = sim.ball, x0 = sim.W / 2, y0 = -60, L = Math.hypot(b.x - x0, b.y - y0), n = Math.floor(L / 17); for (let i = 0; i < n; i++) { const k = i / n, k2 = (i + 1.25) / n, f = i % 2; D.bar(x0 + (b.x - x0) * k, y0 + (b.y - y0) * k, x0 + (b.x - x0) * k2, y0 + (b.y - y0) * k2, f ? 5.5 : 3, [.07, .06, .06], 2); } D.ball(b.x, b.y, 62); }
    D.props();
    if (mode === 'title' || mode === 'play' || mode === 'melt') D.heap(sim.heap, mode === 'melt' ? meltT : 0, t, heat);
    const live = mode === 'title' ? [] : sim.shards; for (const s of live) if (!s.vz) D.chip(s.v, s.m, s.k, s.x, s.y, s.rot, s.ph, s.th, s.s, s.hue, 1, s.seed); for (const s of live) if (s.vz) D.chip(s.v, s.m, s.k, s.x, s.y, s.rot, s.ph, s.th, s.s * s.z, s.hue, 1, s.seed);
    D.glass(st, true);
    for (const b of bits) { const k = 1 - b.t / b.l; if (b.ring) { D.ring(b.x, b.y, b.r * (1.02 - k ** 3 * .7), 16 * k + 3, [1, .92, .8], k * .5); continue; } const f = .22 + 2.6 * Math.max(0, Math.sin(b.ph + b.t * b.sp)) ** 6; D.crumb(b.x, b.y, b.r * (.5 + .5 * k), b.c.map(v => v * .8 + .12), f * Math.min(1, k * 2), b.ph + b.t * b.sp * .4); }
    if (hand.seen && mode === 'play') { D.ring(hand.x, hand.y, sim.reach, 1.7, [1, .93, .82], .34); hammer(); }
    D.props();
    const still = calm.matches, s = still ? 0 : shake, wv = new Float32Array(16); waves.forEach((w, i) => { const k = 1 - w.t / .7; wv.set([w.x, w.y, w.t * w.sp, still ? 0 : w.a * k * k], i * 4); });
    D.end({ t, shade: 0, zoom: 1 - (still ? 0 : punch * .016) - (s ? .008 : 0), sx: (Math.random() - .5) * s, sy: (Math.random() - .5) * s, wave: wv });
    cash(); const c = mode === 'play' && sim.phase === 'shift' ? Math.max(0, sim.left).toFixed(1) : ''; if ($('clock').textContent !== c) $('clock').textContent = c;
  }
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; if (dt > 0) fps += (1 / dt - fps) * .05;
    if (!window.toy.hold) { const k = Math.max(1, Math.ceil(dt / (1 / 60) - .01)); for (let i = 0; i < k; i++) advance(dt / k); render(); } requestAnimationFrame(frame);
  }
  // the first screen already hangs full
  function dress() { sim.pieces = []; sim.own.add('jars'); for (const s of sim.slots) s.busy = null; [...sim.slots].sort(() => Math.random() - .5).slice(0, sim.hooks).forEach(s => { const p = sim.hang(s); p.y = p.home; }); sim.own.delete('jars'); fillBed(); }
  window.toy = { step: advance, press, release, state: () => ({ mode, bank: sim.bank, left: sim.left, own: [...sim.own], shards: sim.shards.length, fps, secs }), sim, buy, play, hand, render, draw: D, hold: false, open: open_ };
  if (D) { fit(); lit.fill(1); cash(); requestAnimationFrame(frame); }
}
