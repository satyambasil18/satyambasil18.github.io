import { createWorld } from './world.js';
import { mountBriefs } from './briefs.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sections = $$('main > section'), stops = $$('.route a'), root = document.documentElement;

mountBriefs($('#testsite .briefs'));

let world = null;
try { world = createWorld($('#city'), { reduced }); root.classList.add('has-city'); }
catch (err) { console.warn('3D view is not available, showing the page without it.', err); root.classList.add('no-city'); }

/* ---------- scroll drives the tour ---------- */
let centres = [];
const measure = () => { centres = sections.map(s => s.offsetTop + s.offsetHeight / 2); onScroll(); };
function onScroll() {
  const y = scrollY + innerHeight / 2; let i = 0;
  while (i < centres.length - 2 && y > centres[i + 1]) i++;
  const p = Math.min(sections.length - 1, Math.max(0, i + (y - centres[i]) / (centres[i + 1] - centres[i])));
  world?.setProgress(p);
  const now = Math.round(p);
  stops.forEach((a, k) => { if (k === now) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  root.style.setProperty('--trip', p / (sections.length - 1));
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', measure); addEventListener('load', measure); document.fonts?.ready.then(measure);
new ResizeObserver(measure).observe($('main')); measure();

function goTo(id) {
  const s = document.getElementById(id); if (!s) return;
  const sign = $('.board', s), top = sign.getBoundingClientRect().top + scrollY, h = sign.offsetHeight;
  const y = innerWidth < 860 ? top - innerHeight * 0.42 : h > innerHeight - 170 ? top - 84 : top - (innerHeight - h) / 2;
  scrollTo({ top: Math.max(0, y), behavior: reduced ? 'auto' : 'smooth' });
}
document.addEventListener('click', ev => {
  const a = ev.target.closest('a[href^="#"]'); if (!a) return;
  ev.preventDefault(); const id = a.getAttribute('href').slice(1); goTo(id); history.replaceState(null, '', '#' + id);
});
if (location.hash) addEventListener('load', () => goTo(location.hash.slice(1)));

/* ---------- drive mode ---------- */
if (world) {
  const hud = $('.hud'), prompt = $('.prompt'), count = $('.count'), dlg = $('dialog'), body = $('.dlg-body'), done = new Set();
  const places = world.ids.filter(i => i !== 'start');
  let near = null, driving = false, savedY = 0, opener = null;
  const label = () => {
    const next = places.find(p => !done.has(p)); world.nextStop = next || null;
    count.textContent = next ? `Delivered ${done.size} of ${places.length}. Next: ${world.names[next]}` : 'All nine delivered. Thanks for driving.';
  };
  const setDriving = on => {
    if (on === driving) return; driving = on;
    if (on) { savedY = scrollY; opener = document.activeElement; root.classList.add('driving'); hud.hidden = false; label(); world.enterDrive(); $('.leave').focus({ preventScroll: true }); }
    else { root.classList.remove('driving'); hud.hidden = true; prompt.hidden = true; near = null; world.leaveDrive(); scrollTo({ top: savedY, behavior: 'instant' }); measure(); opener?.focus({ preventScroll: true }); }
    $('main').inert = on; $('.route').inert = on;
  };
  $$('[data-drive]').forEach(b => b.addEventListener('click', () => setDriving(true)));
  $('.leave').addEventListener('click', () => setDriving(false));
  world.onNear = id => { if (id === near) return; near = id; prompt.hidden = !id; if (id) prompt.textContent = `Deliver to ${world.names[id]}`; };

  const open = id => {
    for (const k in world.keys) world.keys[k] = 0; world.car.v = 0;
    const copy = $('.board', document.getElementById(id)).cloneNode(true);
    $$('[id]', copy).forEach(n => n.removeAttribute('id'));
    const b = $('.briefs', copy); if (b) { b.replaceChildren(); mountBriefs(b); }
    body.replaceChildren(copy); dlg.setAttribute('aria-label', world.names[id]); dlg.showModal(); done.add(id); label();
  };
  prompt.addEventListener('click', () => near && open(near));
  $('.dlg-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', ev => { if (ev.target === dlg) dlg.close(); });

  const map = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  addEventListener('keydown', ev => {
    if (!driving || dlg.open) return;
    if (map[ev.code]) { world.keys[map[ev.code]] = 1; ev.preventDefault(); }
    else if ((ev.code === 'Enter' || ev.code === 'Space') && near && !ev.target.closest('.leave')) { ev.preventDefault(); open(near); }
    else if (ev.code === 'Enter' && near) { ev.preventDefault(); open(near); }
    else if (ev.code === 'Escape') setDriving(false);
  });
  addEventListener('keyup', ev => { if (map[ev.code]) world.keys[map[ev.code]] = 0; });
  addEventListener('blur', () => { for (const k in world.keys) world.keys[k] = 0; });
  $$('.pad button').forEach(b => {
    const k = b.dataset.k;
    b.addEventListener('pointerdown', ev => { ev.preventDefault(); b.setPointerCapture(ev.pointerId); world.keys[k] = 1; });
    for (const e of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(e, () => { world.keys[k] = 0; });
    b.addEventListener('contextmenu', ev => ev.preventDefault());
  });
}
