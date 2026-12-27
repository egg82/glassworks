// Plays shifts headless and measures them: node bot.js [shifts per case]
require('./sim.js');
const { Sim, REACH, BLOW, FIX, touch } = globalThis.Cullet, DT = 1 / 60, N = +process.argv[2] || 40;
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const q = (a, p) => a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : NaN, mean = a => a.reduce((x, y) => x + y, 0) / a.length;
// a stroke through a point of some rope, at any angle: what a hand that isn't thinking does
const any = (s, r) => { const R = s.ropes[Math.floor(r() * s.ropes.length)], p = s.path(R), i = 1 + Math.floor(r() * (p.length - 1)), f = .1 + r() * .8, x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, y = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f, a = r() * 6.283, b = r() * 60; return [x - Math.cos(a) * b, y - Math.sin(a) * b, x + Math.cos(a) * REACH * .98, y + Math.sin(a) * REACH * .98]; };
// careful: think through `k` strokes, take the one that breaks most glass by itself
const best = k => (s, r) => { let top = null, w = -1; for (let i = 0; i < k; i++) { const L = any(s, r), c = s.copy(), h = c.haul; c.cut(...L); for (let t = 0; t < 2.4; t += 1 / 60) c.step(1 / 60); if (c.haul - h > w) { w = c.haul - h; top = L; } } return top; };
// by eye: no trying out, only a look at what hangs under what
const eye = (s, r) => { let top = null, w = -1; for (let i = 0; i < 16; i++) { const L = any(s, r), c = s.copy(), free = new Set(c.pieces.filter(p => p.free).map(p => p.id)); c.cut(...L); let v = 0; for (const p of c.pieces) { if (p.free && !free.has(p.id)) { v += .5; for (const h of c.things) if (Math.abs(h.x - p.x) < 70 && h.y > p.y) v += (h.type === 'anvil' ? 3 : 1.5) * p.sh.worth / 3; for (const o of c.pieces) if (o !== p && Math.abs(o.x - p.x) < 55 && o.y > p.y) v += 2; } else if (p.sh.big && !p.free && s.ropes.filter(q => q.c[0] && q.c[0].id === p.id && !q.via).length === 2 && c.ropes.filter(q => q.c[0] === p).length === 1) v += 6; } if (v > w) { w = v; top = L; } } return top; };
const FLAWS = { stuck: 0, stuckEx: [], deep: [], jit: [], late: 0, tries: [], blast: 0 };
function shift(s, r, choose, { hammer = false, gap = null } = {}) {
  const hand = { x: s.W / 2, y: s.H * .7, cool: 0, think: 0, goal: null }; let since = 0, first = true, T = 0;
  FLAWS.tries.push(s.tries);
  while (s.phase !== 'done' && T < 90) {
    T += DT; since += DT; const quiet = !s.pieces.some(p => p.doom || (p.free ? Math.hypot(p.vx, p.vy) > 45 : 0)) && !s.shards.length;
    if (s.canCut && s.ropes.length && (first || (gap ? since > gap : since > 1 && quiet || since > 4.5))) { s.cut(...choose(s, r)); since = 0; first = false; }
    if (hammer) { // sees, moves at 1300 px/s, taps as fast as the hammer goes
      hand.cool -= DT; hand.think -= DT; if (hand.think <= 0) { hand.think = .2; hand.goal = s.pieces.filter(p => !p.doom && p.y + p.sh.foot > s.reach + 10).sort((a, b) => Math.hypot(a.x - hand.x, a.y - hand.y) - Math.hypot(b.x - hand.x, b.y - hand.y))[0]; }
      const g = hand.goal; if (g && !g.dead) { const dx = g.x - hand.x, dy = Math.max(s.reach + 5, g.y) - hand.y, d = Math.hypot(dx, dy) || 1, m = Math.min(d, 1300 * DT); hand.x += dx / d * m; hand.y += dy / d * m; if (d < 60 && hand.cool <= 0) { s.strike(hand.x, hand.y); hand.cool = 1 / BLOW; } }
    }
    s.step(DT);
    // flaws: bodies inside each other for good, too fast, or trembling
    for (const p of s.pieces) { if (!isFinite(p.x + p.y + p.a) || Math.hypot(p.vx, p.vy) > 4000 || p.y < -200 || p.x < -60 || p.x > s.W + 60) FLAWS.blast++; }
  }
  if (T >= 90) FLAWS.late++;
  for (let i = 0; i < s.pieces.length; i++) { const p = s.pieces[i]; for (let j = i + 1; j < s.pieces.length; j++) for (const a of p.w8) for (const b of s.pieces[j].w8) { const t = touch(a, b); if (t) FLAWS.deep.push(Math.max(...t.p.map(v => v[2]))); } for (const h of s.things) if (h.type !== 'hammer') for (const a of p.w8) for (const b of h.w8) { const t = touch(a, b); if (t) FLAWS.deep.push(Math.max(...t.p.map(v => v[2]))); }
    if (p.free) { const low = Math.max(...p.w8.map(w => w.v ? Math.max(...w.v.map(v => v[1])) : w.y + w.r)), air = s.H - s.top(p.x) - low; if (air > 25 && !s.pieces.some(o => o !== p && o.w8.some(a => p.w8.some(b => { a = a.v ? a : { ...a, r: a.r + 3 }; return touch(a, b.v ? b : { ...b, r: b.r + 3 }); })))) { FLAWS.stuck++; const roped = s.ropes.some(r => r.a[0] === p || r.c[0] === p); FLAWS.stuckEx.push(`${p.kind}${roped ? ' roped' : ''} ${p.x.toFixed(0)},${p.y.toFixed(0)} air ${air.toFixed(0)}`); } } }
  const tr = s.pieces.filter(p => p.free).map(p => ({ p, x: p.x, y: p.y, a: p.a, m: 0 })); if (tr.length) { s.phase = 'rest'; for (let i = 0; i < 60; i++) { s.step(DT); for (const t of tr) { t.m += Math.abs(t.p.x - t.x) + Math.abs(t.p.y - t.y); t.x = t.p.x; t.y = t.p.y; } } for (const t of tr) FLAWS.jit.push(t.m); s.phase = 'done'; }
  return T;
}
const LAY = { none: [], two: [['peg', 2], ['peg', 6]], full: [['anvil', 5], ['anvil', 7], ['anvil', 9], ['hammer', 1], ['hammer', 3], ['peg', 0], ['peg', 2], ['peg', 4], ['peg', 6], ['peg', 8]], flipped: [['anvil', 0], ['anvil', 2], ['anvil', 4], ['hammer', 6], ['hammer', 8], ['peg', 5], ['peg', 7], ['peg', 9], ['peg', 1], ['peg', 3]] };
function run(name, choose, lay, o = {}, n = N) {
  const haul = [], last = [], per = [], by = { glass: 0, fix: 0, floor: 0, hammer: 0 }; let hung = 0, broke = 0, T = 0;
  for (let i = 0; i < n; i++) { const s = new Sim(o.W || 1600, o.H || 900, {}, 1000 + i * 77); s.dressed = false; s.fix = (LAY[lay] || lay).map(([type, at]) => ({ type, at })); s.build(); T += shift(s, rng(5 + i), choose, o); haul.push(s.haul); hung += s.hung; broke += s.broke; for (const k in by) by[k] += s.by[k]; for (const g of s.log) { per.push(g.worth); if (g.last !== null) last.push(g.last); } }
  const sum = broke || 1; console.log(`${name.padEnd(30)} glass ${mean(haul).toFixed(1).padStart(5)}  broke ${(broke / hung * 100).toFixed(0)}%  shift ${(T / n).toFixed(1)}s  last break median ${q(last, .5).toFixed(2)} p90 ${q(last, .9).toFixed(2)} worst ${q(last, 1).toFixed(2)}  cuts that broke ${(last.length / per.length * 100).toFixed(0)}%  by chain ${((by.glass + by.floor) / sum * 100).toFixed(0)} (floor ${(by.floor / sum * 100).toFixed(0)}) fix ${(by.fix / sum * 100).toFixed(0)} hammer ${(by.hammer / sum * 100).toFixed(0)}`); return mean(haul);
}
// question 3: the same glass and the same strokes, only the fixtures stand elsewhere
function moved(kit, rigs, ways) { const out = []; for (let i = 0; i < rigs; i++) { const h = []; for (let k = 0; k < ways; k++) { const r = rng(900 + i * 50 + k), at = [...Array(10).keys()].sort(() => r() - .5), s = new Sim(1600, 900, {}, 1000 + i * 77); s.dressed = false; s.fix = kit.map((type, j) => ({ type, at: at[j] })); s.build(); shift(s, rng(5 + i), eye); h.push(s.haul); } out.push(h); } console.log(`moving ${kit.length} fixtures over ${rigs} rigs, ${ways} placings each: worst ${mean(out.map(h => Math.min(...h))).toFixed(1)}, average ${mean(out.map(mean)).toFixed(1)}, best ${mean(out.map(h => Math.max(...h))).toFixed(1)}`); }
// a whole game: fixtures go where the coming glass hangs thickest
function game(choose, o, seed) {
  const s = new Sim(1600, 900, {}, seed); s.dressed = false; const line = []; let T = 0; const r = rng(seed);
  while (!s.whole && s.shift < 30) { if (o.place) { const free = new Set(s.sockets.keys()), load = i => s.pieces.reduce((a, p) => a + (Math.abs(p.x - s.sockets[i].x) < 60 ? p.sh.worth : 0), 0); for (const f of s.fix) f.at = null; for (const f of [...s.fix].sort((a, b) => 'ahp'.indexOf(a.type[0]) - 'ahp'.indexOf(b.type[0]))) { const b = [...free].filter(i => s.sockets[i].on === (FIX[f.type].on || 'air')).sort((x, y) => load(y) - load(x))[0]; if (b === undefined) continue; free.delete(b); f.at = b; } s.build(); } T += shift(s, r, choose, o) + 5; line.push({ haul: s.haul, by: { ...s.by }, broke: s.broke, hung: s.hung }); s.next(); }
  return { n: line.length, T, line };
}
module.exports = { eye, moved, game, run, shift, any, best, rng, LAY, FLAWS, q, mean };
if (require.main === module) {
  for (const lay of ['two', 'full']) { run('random cut, ' + lay, any, lay); run('by eye, ' + lay, eye, lay); run('careful cut, ' + lay, best(16), lay); run('random + hammer, ' + lay, any, lay, { hammer: true, gap: 1.2 }); run('by eye + hammer, ' + lay, eye, lay, { hammer: true }); run('careful + hammer, ' + lay, best(16), lay, { hammer: true }); }
  run('random cut, none', any, 'none'); run('by eye, none', eye, 'none');
  moved(['peg', 'peg', 'anvil', 'hammer', 'peg'], 12, 10);
  for (const [name, c, o] of [['by eye + hammer', eye, { hammer: true, place: true }], ['random + hammer', any, { hammer: true, gap: 1.2 }], ['careful, no hammer', best(16), { place: true }]]) { const g = [1, 2, 3, 4].map(k => game(c, o, k * 31)); const sh = l => { const b = l.broke || 1; return `chain ${((l.by.glass + l.by.floor) / b * 100).toFixed(0)}% fix ${(l.by.fix / b * 100).toFixed(0)}% hammer ${(l.by.hammer / b * 100).toFixed(0)}%`; }, sum = f => g.map(f).reduce((a, l) => ({ broke: a.broke + l.broke, by: Object.fromEntries(Object.keys(a.by).map(k => [k, a.by[k] + l.by[k]])) })); console.log(`game, ${name}: shifts ${g.map(x => x.n)}, minutes ${g.map(x => (x.T / 60).toFixed(1))}, first shift ${sh(sum(x => x.line[0]))}, last ${sh(sum(x => x.line[x.n - 1]))}, hauls ${g[0].line.map(l => l.haul)}`); }
  const F = FLAWS; console.log(`flaws over ${F.tries.length} shifts: left in the air ${F.stuck} [${F.stuckEx.slice(0, 6).join('; ')}], blown up ${F.blast}, never ended ${F.late}, overlap at rest max ${q(F.deep, 1)?.toFixed(1)} p95 ${q(F.deep, .95)?.toFixed(1)} px, drift at rest over 1 s p50 ${q(F.jit, .5)?.toFixed(2)} p95 ${q(F.jit, .95)?.toFixed(2)} max ${q(F.jit, 1)?.toFixed(1)} px (${F.jit.length} pieces), rig tries mean ${mean(F.tries).toFixed(1)} max ${q(F.tries, 1)}`);
}
