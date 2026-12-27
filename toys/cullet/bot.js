// Plays the toy headless with a middling player, to see how long it takes: node bot.js [runs]
require('./sim.js');
const { Sim, PANES } = globalThis.Cullet;
for (let r = 0; r < (+process.argv[2] || 4); r++) {
  const s = new Sim(1600, 900); let t = 0, peak = 0; const line = [];
  while (!s.whole && s.stats.shifts < 60) {
    s.start(); const hand = { x: 800, y: 300, down: true, taps: [] }; let think = 0, goal = null;
    while (s.phase !== 'done') {
      if ((think -= 1 / 60) <= 0) { think = .28; goal = s.pieces.filter(p => p.y > 0).sort((a, b) => Math.hypot(a.x - hand.x, a.y - hand.y) - Math.hypot(b.x - hand.x, b.y - hand.y))[0]; }
      if (goal) { const dx = goal.x - hand.x, dy = goal.y - hand.y, d = Math.hypot(dx, dy) || 1, m = Math.min(d, 1100 / 60); hand.x += dx / d * m; hand.y += dy / d * m; }
      s.step(1 / 60, hand); t += 1 / 60; peak = Math.max(peak, s.shards.length);
    }
    t += 1.6 + 5; const got = [];
    for (;;) { const p = PANES.find(p => s.canBuy(p)); if (!p) break; s.buy(p.id); got.push(p.id); }
    line.push(`${s.haul}[${got}]`);
  }
  console.log(`${(t / 60).toFixed(1)} min, ${s.stats.shifts} shifts, broken ${s.stats.broken}, peak flying ${peak}: ${line.join(' ')}`);
}
