(function () {
'use strict';
const $ = s => document.querySelector(s), canvas = $('#c');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, driven = new URLSearchParams(location.search).has('drive');
const g = Verdigris.create(7), view = createView(canvas, g, { calm }), snd = createSound(g);
if (!view) { $('#hint').textContent = 'This needs WebGL2'; $('#hint').className = 'show'; return; }
const ptr = { on: false }; let shown = 0, muted = false, timed = 0;

// ---- switches ----
const heads = ['Felt head', 'Wooden head', 'Iron head'];
function setHead(i) { g.own.wood = i > 0; g.own.iron = i > 1; $('#head b').textContent = heads[i]; $('#head').dataset.i = i; $('#head').setAttribute('aria-label', heads[i] + ', change head'); }
$('#head').addEventListener('click', () => { setHead((+$('#head').dataset.i + 1) % 3); snd.start(); snd.pick(); });
for (const id of ['second', 'cut', 'ram']) $('#' + id).addEventListener('click', () => { g.own[id] = !g.own[id]; $('#' + id).setAttribute('aria-pressed', !!g.own[id]); snd.start(); snd.pick(); });
$('#mute').addEventListener('click', () => { muted = !muted; snd.mute(muted); $('#mute').textContent = muted ? 'Sound off' : 'Sound on'; });
setHead(1);

function ui(dt) {
  shown += (g.bank - shown) * Math.min(1, dt * 9); if (Math.abs(g.bank - shown) < 1) shown = g.bank;
  $('#bank b').textContent = Math.round(shown).toLocaleString('en');
  const h = g.phase !== 'play' ? '' : g.strikes < 2 ? 'Hold to strike' : timed < 3 && g.ringing(g.t) ? 'Strike as the ring closes' : '', el = $('#hint');
  if (h && el.textContent !== h) el.textContent = h; el.classList.toggle('show', !!h);
}

// ---- hand ----  presses go straight into the rules, so a tap between two frames still counts
const at = e => view.toWorld(e.clientX, e.clientY);
canvas.addEventListener('pointerdown', e => { if (e.button) return; snd.start(); canvas.setPointerCapture(e.pointerId); ptr.on = true; g.press(...at(e)); });
canvas.addEventListener('pointermove', e => { ptr.on = true; g.aim(...at(e)); });
canvas.addEventListener('pointerup', e => { if (!e.button) g.release(...at(e)); });
canvas.addEventListener('pointercancel', () => g.cancel());
canvas.addEventListener('pointerleave', () => { if (!g.down) ptr.on = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => g.cancel());
addEventListener('resize', () => view.resize());

function step(dt) {
  g.step(dt);
  for (const e of g.events) {
    view.onEvent(e); if (e.type === 'strike' && e.good) timed++;
    if (!snd.on) continue;
    if (e.type === 'press') snd.draw(); else if (e.type === 'strike') snd.strike(e); else if (e.type === 'fall') snd.crumble(e.shed.length, 0); else if (e.type === 'finale') snd.finale(); else if (e.type === 'done') snd.done();
  }
  g.events.length = 0; view.step(dt, ptr); snd.frame(view.landedNow, dt);
}
let last = 0, slow = 0, frames = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; step(dt); view.draw(ptr); ui(dt);
  // a slow machine gets fewer pixels, not fewer frames
  if (++frames > 60) { slow = slow * 0.96 + (dt > 0.0215 ? 0.04 : 0); if (slow > 0.6 && view.scale > 0.55) { view.setScale(view.scale * 0.82); slow = 0; frames = 0; } }
  requestAnimationFrame(loop);
}
view.resize(); if (!driven) requestAnimationFrame(loop);
window.toy = {
  step(dt) { let t = dt; while (t > 1e-6) { const d = Math.min(t, 1 / 60); step(d); t -= d; } },
  draw() { view.draw(ptr); ui(0.2); }, press(x, y) { ptr.on = true; g.press(x, y); }, release(x, y) { g.release(x, y); }, aim(x, y) { ptr.on = true; g.aim(x, y); }, head: setHead,
  state() { return { t: +g.t.toFixed(1), phase: g.phase, bank: g.bank, left: +(g.left / g.total).toFixed(3), strikes: g.strikes, stack: g.stack, flakes: view.flakes }; }, rules: g, view, ptr, sound: snd,
};
})();
