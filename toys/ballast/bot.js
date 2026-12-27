// node bot.js [seed] [pace] : plays with a human-ish hand (pace 1 = brisk, 1.4 = relaxed). Prints finish time and hand cost.
const { create, UPGRADES } = require('./sim.js');
const seed = +(process.argv[2] || 7), pace = +(process.argv[3] || 1), brief = process.argv[4] === 'brief';
let t0 = process.hrtime.bigint(); const S = create({ seed }); const boot = Number(process.hrtime.bigint() - t0) / 1e6;
const dt = 1 / 60; let worst = 0, stepMs = 0, steps = 0; const log = [];
function step() {
  const a = process.hrtime.bigint(); S.step(dt); const ms = Number(process.hrtime.bigint() - a) / 1e6; worst = Math.max(worst, ms); stepMs += ms; steps++;
  for (const e of S.events) if (['taut', 'snap', 'toggle', 'wave', 'end', 'done'].includes(e.type)) log.push(`${S.t.toFixed(0)}s ${e.type} ${e.id ?? e.i ?? e.w ?? ''} (throws ${S.throws}, gone ${S.thrown})`);
  S.events.length = 0;
}
const top0 = Math.max(...S.bodies.map(b => b.y + b.r)), n0 = S.bodies.length;
for (let i = 0; i < 180; i++) step();     // looks around for three seconds
if (!brief) console.log(`boot ${boot.toFixed(0)}ms  heap ${n0} items, top ${top0.toFixed(1)}, lost while idle ${S.thrown}, awake after 3s ${S.bodies.filter(b => !b.asleep).length}`);
let hx = 0, hy = 5;
const glide = (x, y, s) => { const n = Math.max(2, Math.round(s * pace / dt)), ax = hx, ay = hy; for (let i = 1; i <= n; i++) { const f = i / n, e = f * f * (3 - 2 * f); hx = ax + (x - ax) * e; hy = ay + (y - ay) * e; S.move(hx, hy); step(); } };
const flick = (x, y, s) => { const n = Math.max(2, Math.round(s * pace / dt)), ax = hx, ay = hy; for (let i = 1; i <= n; i++) { const e = (i / n) ** 1.6; hx = ax + (x - ax) * e; hy = ay + (y - ay) * e; S.move(hx, hy); step(); } };
const wait = s => { for (let i = 0; i < s * pace / dt; i++) step(); };
let q = seed * 7919 + 1; const rnd = () => (q = (q * 9301 + 49297) % 233280) / 233280;
let tries = 0;
while (!S.done && S.t < 900) {
  if (S.ending) { step(); continue; }
for (const u of UPGRADES) if (!S.own[u.id] && S.ready(u.id)) { S.toggle(u.id); wait(.8); }
  const c = S.chains.find(c => c.state === 'taut');
  if (c) { const p = S.ringPos(c); glide(p.x, p.y, .6); S.press(hx, hy); let s = 1; while (c.state === 'taut' && S.hand.down) { glide(hx + s * 1.1, hy - s * .5, .22); wait(.24); s = -s; } S.release(hx, hy); wait(.8); continue; }
  if (S.queue.length > 6 || !S.bodies.length) { wait(.2); continue; }
  if (S.own.stomp && rnd() < .2 && S.bodies.length > 6) { glide(2 * rnd() - 1, -2, .3); S.press(hx, hy); step(); S.release(hx, hy); wait(.5); continue; }
  const pick = S.bodies.filter(b => b.y < 9.5); if (!pick.length) { wait(.1); continue; }   // topmost or outermost, as people do
  const b = pick.sort((p, q) => (q.y + Math.abs(q.x) * .55) - (p.y + Math.abs(p.x) * .55))[Math.min(pick.length - 1, (rnd() * 3) | 0)];
  glide(b.x, b.y, .3 + .15 * rnd()); if (S.press(hx, hy) !== 'body') { S.release(hx, hy); wait(.1); continue; }
  tries++; const lead = S.grabs[0].b, heavy = Math.min(1, Math.pow(lead.kg / 900, .4)), dir = Math.sign(lead.x) || 1;
  glide(hx - dir * .2, hy + .5 + heavy * .8, .14 + .3 * heavy); flick(hx + dir * 3.2, hy + 1, .13 + .2 * heavy); S.release(hx, hy); wait(.2);
}
if (!brief) console.log(log.join('\n'));
console.log(`seed ${seed} pace ${pace}: FINISH ${S.done ? S.t.toFixed(0) + 's' : 'NEVER'}  throws ${S.throws} of ${tries} grabs, items ${S.thrown}, hand travel pressed ${(S.travel / Math.max(1, S.throws)).toFixed(1)} units/throw, pressed ${(S.holdTime / S.t * 100).toFixed(0)}% of time; step avg ${(stepMs / steps).toFixed(2)}ms worst ${worst.toFixed(1)}ms`);
if (!S.done) console.log(JSON.stringify(S.state()), S.bodies.map(b => `${b.kind}@${b.x.toFixed(1)},${b.y.toFixed(1)}`).join(' '));
