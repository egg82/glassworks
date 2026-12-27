// Joins hand, rules, picture and sound.
(function () {
'use strict';
const $ = s => document.querySelector(s), cv = $('#c'), tip = $('#tip'), row = $('#row');
const art = BallastArt.build(), D = BallastDraw.create(cv, art); if (!D) { tip.textContent = 'This needs WebGL2'; tip.style.cssText = 'left:50%;top:50%'; return; }
let S = BallastSim.create({ seed: 7 }), A = null, fade = 0, carry = false, manual = false;
const calm = matchMedia('(prefers-reduced-motion: reduce)'); D.still = calm.matches; calm.addEventListener('change', () => { D.still = calm.matches; });
const hand = { x: 0, y: 6, px: 0, py: 0, vx: 0, show: false, closed: false, over: false, scale: 1 };

const btns = S.UPGRADES.map(u => { const b = document.createElement('button'); b.innerHTML = `${u.name}<small>${u.line}</small>`; b.setAttribute('aria-pressed', 'false'); b.onclick = () => { S.toggle(u.id); b.blur(); }; row.append(b); return [u, b]; });
$('#mute').onclick = e => { wakeSound(); const m = !A.muted; A.mute(m); e.target.textContent = m ? 'Sound' : 'Mute'; e.target.setAttribute('aria-pressed', m); };
function wakeSound() { if (!A) A = BallastSound.create(window.AudioContext || window.webkitAudioContext); if (A.ctx.state === 'suspended') A.ctx.resume(); }

// Every pointer event goes straight to the rules, so a tap or flick that fits between two frames still counts.
let down = null;
function at(e) { hand.px = e.clientX; hand.py = e.clientY; const w = D.toWorld(e.clientX, e.clientY); hand.x = w.x; hand.y = w.y; return w; }
cv.addEventListener('pointerdown', e => {
  wakeSound(); hand.show = true; const w = at(e); try { cv.setPointerCapture(e.pointerId); } catch (_) {}
  if (carry) { carry = false; down = { id: e.pointerId, t: e.timeStamp, x: e.clientX, y: e.clientY, second: true }; return; }
  if (down) return; const got = S.press(w.x, w.y, e.pointerType === 'touch' ? .8 : undefined); down = { id: e.pointerId, t: e.timeStamp, x: e.clientX, y: e.clientY, got }; hand.closed = true; hand.scale = .86; flush();
});
const moved = e => { hand.show = true; const L = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const c of L.length ? L : [e]) { const w = at(c); S.move(w.x, w.y); } };
cv.addEventListener('pointermove', e => { if (!down || down.id === e.pointerId) moved(e); });
function up(e, lost) {
  if (!down || down.id !== e.pointerId) return; const w = at(e), quick = e.timeStamp - down.t < 200 && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7;
  // a click without a drag picks the thing up and keeps it; the next click lets go. No need to hold the button.
  if (quick && !down.second && down.got === 'body' && e.pointerType === 'mouse' && !lost) { carry = true; down = null; return; }
  down = null; S.release(w.x, w.y); hand.closed = false; flush();
}
cv.addEventListener('pointerup', e => up(e)); cv.addEventListener('pointercancel', e => up(e, true)); cv.addEventListener('pointerleave', () => { if (!down && !carry) hand.show = false; }); cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => { if (down || carry) { down = null; carry = false; S.release(hand.x, hand.y); hand.closed = false; } });

function flush() { const ev = S.events; if (!ev.length) return; S.events = []; D.events(S, ev); if (A) A.events(ev); for (const e of ev) { if (e.type === 'snap') { carry = false; } if (e.type === 'snap' && down) down.got = 'chain'; } }
function label(txt, x, y) { if (txt) { const p = D.toScreen(x, y); tip.textContent = txt; tip.style.left = Math.max(110, Math.min(innerWidth - 110, p.x)) + 'px'; tip.style.top = p.y + 'px'; } tip.style.opacity = txt ? 1 : 0; }
let hinted = '';
function ui() {
  for (const [u, b] of btns) { const r = S.ready(u.id); b.classList.toggle('on', r); b.disabled = !r; b.setAttribute('aria-pressed', !!S.own[u.id]); } row.style.opacity = S.ending ? 0 : 1; row.style.visibility = S.ending > 1 ? 'hidden' : '';
  const c = S.chains.find(c => c.state === 'taut'); if (c) { const p = S.ringPos(c); label('Tug, tug, tug', p.x + (p.x < 0 ? -2.6 : 2.6), p.y); hinted = 'c'; } else if (S.thrown < 2 && !S.ending) label('Fling it over the edge', 0, -1.9); else label('');
}
function step(dt) { S.step(dt); flush(); if (S.done) { fade += dt; if (fade > 1.2) { S = BallastSim.create({ seed: 1 + Math.random() * 1e6 | 0 }); D.links.length = D.parts.length = 0; carry = false; down = null; hand.closed = false; } } else fade = Math.max(0, fade - dt); }
function draw(dt) {
  const w = D.toWorld(hand.px, hand.py), k = Math.max(dt, .001); hand.vx += ((w.x - hand.x) / k - hand.vx) * .2; if (!manual) { hand.x = w.x; hand.y = w.y; if (down || carry) S.move(w.x, w.y); }
  hand.over = !down && !carry && !!(S.pick(hand.x, hand.y) || S.pickChain(hand.x, hand.y)); hand.closed = !!(down || carry || (manual && S.hand.down)); hand.scale += ((hand.closed ? .94 : 1) - hand.scale) * Math.min(1, dt * 18);
  D.frame(S, dt, hand); cv.style.opacity = 1 - Math.min(1, fade / 1.1); ui(); if (A) A.frame(S);
}
let last = performance.now(), slow = 0;
function loop(now) {
  const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; if (!manual) { step(dt); draw(dt); slow = slow * .97 + (dt > .021 ? .03 : 0); if (slow > .6 && D.res > .55) { D.res -= .15; slow = 0; } } // give up pixels before frames
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
// for screenshots and bots. x,y are in island units; calling step() takes over the clock.
window.toy = {
  step(dt) { manual = true; for (let t = 0; t < dt - 1e-9; t += 1 / 60) step(Math.min(1 / 60, dt - t)); }, draw(dt) { manual = true; draw(dt || 1 / 60); }, press(x, y) { hand.show = true; hand.x = x; hand.y = y; const r = S.press(x, y); flush(); return r; }, move(x, y) { hand.x = x; hand.y = y; S.move(x, y); }, release(x, y) { S.release(x, y); flush(); }, state: () => S.state(),
  get sim() { return S; }, view: D, toScreen: D.toScreen,
};
})();
