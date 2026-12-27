// node bot.js  Plays the rules as several kinds of player and prints how each does.
const { Ice, rng, ICE } = require('./sim.js');

// A person sees a few good lines, not all of them, and misses by a unit or so.
function aimed(s, r, looks, miss) {
  let best = null, bv = -1;
  const L = s.bladeLen;
  for (let k = 0; k < looks; k++) {
    let x, y, a;
    const open = r() < 0.75;
    for (let g = 0; g < 60; g++) {
      let v;
      if (open && s.tips.length && r() < 0.5) v = s.verts[s.tips[Math.floor(r() * s.tips.length)].v];
      else { v = s.verts[Math.floor(r() * s.verts.length)]; if (open && !s.openVert(v)) continue; }
      const c = s.cellAt(v.x, v.y); if (!open && (!c || c.s !== ICE)) continue;
      const o = s.at(v.x, v.y), F = s.field; if (F[o] < 0.45) continue;
      x = v.x; y = v.y; a = Math.atan2(F[o + 2], F[o + 1]) + (r() < 0.5 ? Math.PI : 0); break;
    }
    if (k % 2) { // or join two breaks: cut a corner off
      const o = s.verts.filter(v => s.openVert(v)); a = undefined;
      for (let g = 0; g < 40 && o.length > 1; g++) { const p = o[Math.floor(r() * o.length)], z = o[Math.floor(r() * o.length)], d = Math.hypot(p.x - z.x, p.y - z.y); if (d < 9 || d > L + 9) continue; x = p.x; y = p.y; a = Math.atan2(z.y - y, z.x - x); break; }
    }
    if (a === undefined) continue;
    const raw = [[x, y], [x + Math.cos(a) * L, y + Math.sin(a) * L]], p = s.plan(raw); if (!p) continue;
    const cut = []; for (const l of p.lines) for (const q of s.fit(l.pts)) { const e = s.edges[q.e]; if (s.solid(e)) { e.cut = true; cut.push(e); } }
    let gain = 0; for (const c of s.parts()) if (s.falls(c)) gain += c.cells.length * 4;
    for (const e of cut) e.cut = false;
    const v = gain + cut.length * 1.5; if (v > bv) { bv = v; best = raw; }
  }
  return best && best.map(p => [p[0] + (r() - 0.5) * 2 * miss, p[1] + (r() - 0.5) * 2 * miss]);
}
function anyIce(s, r) { const c = s.cells.filter(c => c.s === ICE); return c[Math.floor(r() * c.length)]; }
function tapAt(s, r) { const c = anyIce(s, r); return [[c.x, c.y]]; }
const PLAYERS = {
  aim: (s, r) => aimed(s, r, 8, 1.2) || tapAt(s, r),
  glance: (s, r) => aimed(s, r, 2, 2) || tapAt(s, r),
  scribble: (s, r) => { const c = anyIce(s, r), a = r() * 6.283, L = s.bladeLen; return [[c.x, c.y], [c.x + Math.cos(a) * L, c.y + Math.sin(a) * L]]; },
  tapper: tapAt,
};


// How much ice one action frees, by kind of player, averaged over clearing one sheet.
function play(kind, seed, on, pace) {
  const s = new Ice({ seed }), r = rng(seed * 31 + 5); for (const id of on) s.flip(id);
  let next = 0.5, n = 0, hit = 0, big = 0, fresh = false;
  while (!s.clearAt && s.t < 900) {
    if (s.t >= next && !s.ending && s.left) { const g = PLAYERS[kind](s, r); n++; s.press(...g[0]); for (const p of g.slice(1)) s.move(...p); s.release(); fresh = true; next = s.t + pace; }
    s.step(1 / 60); for (const e of s.drain()) if (e.k === 'free' && !e.crumb) { if (fresh) hit++; fresh = false; big = Math.max(big, e.n); }
  }
  return { t: s.t, n, per: s.total / n, hit: hit / n, big };
}
if (require.main === module) for (const on of [[], ['blade', 'maul', 'split', 'swell']]) for (const kind of Object.keys(PLAYERS)) {
  const o = [7, 8, 9, 10, 11].map(seed => play(kind, seed, on, 1)), m = k => o.reduce((a, b) => a + b[k], 0) / o.length;
  console.log(on.length ? 'all on ' : 'all off', kind.padEnd(9), 'cells/action', m('per').toFixed(1), 'actions', m('n').toFixed(0), 'seconds', m('t').toFixed(0), 'freeing', (m('hit') * 100).toFixed(0) + '%', 'biggest', Math.max(...o.map(x => x.big)));
}
