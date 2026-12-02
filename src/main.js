import '@fontsource/pinyon-script/latin-400.css';
import '@fontsource/great-vibes/latin-400.css';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/cormorant-garamond/latin-700.css';
import '@fontsource/cormorant-garamond/latin-600-italic.css';
import './styles.css';

import { gsap } from 'gsap';
import config from './config.js';
import { initLayout, computeLayout, L } from './core/layout.js';
import { detectFormat, url, load } from './core/assets.js';
import * as gestures from './core/gestures.js';
import * as audio from './core/audio.js';
import * as fx from './core/textfx.js';
import { initDust } from './core/ambient.js';
import { loadScene, assetsOf } from './scenes/common.js';
import { createS1 } from './scenes/s1.js';
import { createS3 } from './scenes/s3.js';
import { createS4 } from './scenes/s4.js';
import { createS5 } from './scenes/s5.js';
import { createS6 } from './scenes/s6.js';
import { createS7 } from './scenes/s7.js';
import { createS8 } from './scenes/s8.js';
import * as T from './transitions.js';

const params = new URLSearchParams(location.search);
const PREV = { 3: 1, 4: 3, 5: 4, 6: 5, 7: 6, 8: 7 };

const app = {
  stage: document.getElementById('stage'),
  scenes: {},
  busy: true,
  debug: params.get('debug') === '1',
  timings: [],
  loaded: {},
  ready: {},
};
window.__app = app; // handy for QA scripts
app.gsap = gsap;

// the designer's credit stays put on every page; it turns light where the art is dark at the bottom
let current = null;
const LIGHT_WM = new Set([3, 4]);
Object.defineProperty(app, 'current', {
  get: () => current,
  set: (v) => { current = v; const w = document.getElementById('wm'); if (w && v) w.classList.toggle('light', LIGHT_WM.has(v.id)); },
});

// style guide sheet
const sheet = document.getElementById('styleGuide');
app.openStyleGuide = () => {
  const img = sheet.querySelector('img');
  if (!img.getAttribute('src')) img.src = url('style-guide');
  app.modal = true;
  sheet.classList.add('open');
  audio.play('clink', { volume: 0.5 });
  gsap.fromTo(sheet, { opacity: 0 }, { opacity: 1, duration: 0.35 });
  gsap.fromTo(img, { scale: 0.92, y: 12 }, { scale: 1, y: 0, duration: 0.5, ease: 'back.out(1.6)' });
  sheet.querySelector('.close').focus({ preventScroll: true });
};
app.closeStyleGuide = () => {
  gsap.to(sheet, { opacity: 0, duration: 0.25, onComplete: () => { sheet.classList.remove('open'); app.modal = false; } });
};
sheet.addEventListener('click', (e) => { e.stopPropagation(); if (e.target === sheet || e.target.closest('.close')) app.closeStyleGuide(); });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && app.modal) app.closeStyleGuide(); });

// ── loading
const ORDER = [1, 3, 4, 5, 6, 7, 8];
app.ensure = (id) => {
  if (!app.loaded[id]) {
    const s = app.scenes[id];
    const extra = s.extraRoots ? s.extraRoots() : [];
    app.loaded[id] = Promise.all([s.root, ...extra].map(loadScene)).then(() => s.prepare && s.prepare()).then(() => { app.ready[id] = true; });
  }
  return app.loaded[id];
};

// ── blurred side backdrop on wide screens
let bdIdx = 0;
app.setBackdrop = (name) => {
  if (!L.column) return;
  const imgs = document.querySelectorAll('#backdrop img');
  const next = imgs[bdIdx ^ 1];
  next.src = url(name, 0.3);
  next.decode?.().catch(() => {}).finally(() => { next.classList.add('on'); imgs[bdIdx].classList.remove('on'); bdIdx ^= 1; });
};

app.mark = (label) => { if (app.debug) { app.timings.push([label, (performance.now() / 1000).toFixed(2)]); renderDebug(); } };

// ── scene switching
function show(scene, z = 2) {
  Object.values(app.scenes).forEach((s) => { s.root.style.zIndex = s === scene ? z : 1; });
  scene.root.classList.add('on');
}
function hideOthers(keep) {
  Object.values(app.scenes).forEach((s) => { if (!keep.includes(s)) { s.root.classList.remove('on'); s.leave && s.leave(); } });
}

/** Jump straight to a scene (boot, ?scene=N, replay). */
app.jump = async (n, opts = {}) => {
  fx.killAll();
  const id = n === 2 ? 3 : n;
  await app.ensure(id);
  if (id === 7 || id === 6) await app.ensure(7);
  const s = app.scenes[id];
  hideOthers([s]);
  show(s);
  app.current = s;
  app.setBackdrop(s.backdrop);
  app.mark('jump ' + n);
  if (n === 6) { const s7 = app.scenes[7]; s7.reset(); s7.root.style.zIndex = 1; s7.root.classList.add('on'); }
  if (n === 1) { s.reset(); app.busy = false; s.enter(opts); }
  else if (n === 2) { s.reset(); app.busy = true; s.arrive(); }
  else if (n === 3) { s.settle(); app.busy = false; }
  else { s.reset(); app.busy = false; s.enter(opts); }
};

app.ride = () => { app.mark('ride'); return T.ride(app); };
app.curtainOpening = (tl, d) => T.curtainOpening(app, tl, d);

app.back = async () => {
  const cur = app.current;
  const pid = cur && PREV[cur.id];
  if (!pid || app.busy) return;
  if (cur.id === 6) { T.scrollUp(app); return; }
  if (cur.id === 7) {
    app.busy = true;
    fx.killAll();
    const s6 = app.scenes[6], s7 = app.scenes[7];
    s7.leave(); s7.reset();                 // the ballroom stays, its text and foil go
    s6.reset(); s6.root.style.zIndex = 3; s6.root.classList.add('on');
    s7.root.style.zIndex = 2;
    gsap.set(s6.root, { opacity: 0 });
    await gsap.to(s6.root, { opacity: 1, duration: config.timings.backFade, ease: 'sine.inOut' });
    gsap.set(s6.root, { clearProps: 'opacity' });
    app.current = s6; app.busy = false; s6.enter();
    return;
  }
  app.busy = true;
  app.mark('back → ' + pid);
  const prev = app.scenes[pid];
  await app.ensure(pid);
  if (cur.id === 6) app.scenes[7].root.classList.remove('on'); // the ballroom behind the curtain goes too
  fx.killAll();
  cur.tip && cur.tip.hide(0.2);
  prev.root.classList.add('on');
  prev.root.style.zIndex = 1;
  cur.root.style.zIndex = 3;
  prev.showBack();
  app.setBackdrop(prev.backdrop);
  await gsap.fromTo(cur.root, { opacity: 1 }, { opacity: 0, duration: config.timings.backFade, ease: 'sine.inOut' });
  cur.root.classList.remove('on');
  gsap.set(cur.root, { clearProps: 'opacity' });
  cur.leave && cur.leave();
  app.current = prev;
  app.busy = false;
};

app.next = async () => {
  const cur = app.current;
  if (!cur || app.busy) return;
  const nextId = { 3: 4, 4: 5, 5: 6, 6: 7, 7: 8 }[cur.id];
  if (!nextId) return;
  app.busy = true;
  await app.ensure(nextId);
  if (nextId === 6) await app.ensure(7);
  app.mark(`${cur.id} → ${nextId}`);
  const fn = { 4: T.pan, 5: T.portal, 6: T.scrollDown, 7: T.curtainOpen, 8: T.doorsClose }[nextId];
  await fn(app);
};

app.replay = async () => {
  app.busy = true;
  fx.killAll();
  const s1 = app.scenes[1];
  gsap.set(s1.root, { opacity: 0, zIndex: 5 });
  s1.reset();
  s1.root.classList.add('on');
  await gsap.to(s1.root, { opacity: 1, duration: 1.0, ease: 'sine.inOut' });
  gsap.set(s1.root, { clearProps: 'opacity' });
  hideOthers([s1]);
  show(s1);
  app.current = s1;
  app.setBackdrop('s1');
  app.busy = false;
  s1.enter({ fromReplay: false });
};

// ── input routing
function wire() {
  gestures.on('tap', (e) => {
    if (app.modal) return;
    if (fx.completeAll()) return;               // a tap during a reveal completes it
    const s = app.current;
    if (!s || (app.busy && !s.tapWhileBusy)) return;
    s.onTap && s.onTap(e);
  });
  gestures.on('activate', () => {
    if (app.modal) return;
    if (fx.completeAll()) return;
    const s = app.current;
    if (!s || app.busy) return;
    if (s.activate) s.activate();
    else if (s.isNext && s.isNext(s.advanceDir || 'up')) app.next();
  });
  gestures.on('swipe', (e) => {
    if (app.modal) return;
    const s = app.current;
    if (!s || app.busy) return;
    if (s.onSwipe && s.onSwipe(e.dir)) return;
    if (s.isNext && s.isNext(e.dir)) app.next();
    else if (s.isPrev && s.isPrev(e.dir)) app.back();
  });
  // pointer drags that scenes can claim: the 3→4 wall pan and the curtain pearl pull
  let drag = null;
  gestures.setDragHandler({
    start(e) {
      const s = app.current;
      if (!s || app.modal) return false;
      if (s.id === 3 && s.ready && !app.busy) drag = T.panDrag(app);
      else if (s.id === 5 && !app.busy) drag = T.scrollDrag(app);
      else if ((s.id === 6 || s.id === 7) && s.drag && !app.busy) drag = s.drag;
      else return false;
      if (fx.completeAll()) { drag = null; return false; }
      if (!drag.start(e)) { drag = null; return false; }
      return true;
    },
    move(dx, dy, e) { drag && drag.move(dx, dy, e); },
    end(dx, dy, vx, vy, e, c) {
      const d = drag; drag = null;
      if (!d) return;
      const s = app.current;
      // a tap on scene 6 arrives here as a tiny drag: treat it as the full pull
      if (s && s.id === 6 && Math.hypot(dx, dy) < 10) { d.cancel && d.cancel(); s.activate(); return; }
      // a tap on scene 3 (e.g. on the bride) arrives as a tiny pan drag: pass it on as a tap
      if (s && s.id === 3 && Math.hypot(dx, dy) < 10 && !c) {
        d.end(0, 0, 0, 0, e, true);
        const f = document.getElementById('frame').getBoundingClientRect();
        s.onTap && s.onTap({ x: e.clientX - f.left, y: e.clientY - f.top, target: e.target });
        return;
      }
      d.end(dx, dy, vx, vy, e, c);
    },
  });
}

// ── loader pearls
function initLoader() {
  const g = document.querySelector('#loader .pearls');
  const N = 15;
  const pts = [];
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N;
    const x = (1 - t) ** 2 * 6 + 2 * (1 - t) * t * 110 + t * t * 214;
    const y = (1 - t) ** 2 * 8 + 2 * (1 - t) * t * 52 + t * t * 8;
    pts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(4.4 + 1.8 * Math.sin(Math.PI * t)).toFixed(2)}" fill="url(#lp)" opacity=".16"/>`);
  }
  g.innerHTML = `<defs><radialGradient id="lp" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fffdf8"/><stop offset=".55" stop-color="#f5e4d6"/><stop offset="1" stop-color="#d9b9a2"/></radialGradient></defs>` + pts.join('');
  const circles = [...g.querySelectorAll('circle')];
  let shown = 0;
  return (p) => {
    const want = Math.round(p * N);
    while (shown < want) { circles[shown].setAttribute('opacity', '1'); shown++; }
  };
}

// ── debug overlay
function renderDebug() {
  let p = document.getElementById('debugPanel');
  if (!p) {
    p = document.createElement('div');
    p.id = 'debugPanel';
    document.body.appendChild(p);
  }
  const btns = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<button data-n="${n}">${n}</button>`).join('');
  p.innerHTML = `<b>debug</b> · <button data-o>onion</button><br>${btns}<br>` +
    `frame ${L.fw}×${L.fh} · board ${Math.round(L.bw)}×${Math.round(L.bh)}<br>` +
    app.timings.slice(-8).map(([l, t]) => `${t}s ${l}`).join('<br>');
  p.querySelectorAll('button[data-n]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); history.replaceState(null, '', `?scene=${b.dataset.n}&debug=1`); app.jump(+b.dataset.n); });
  p.querySelector('button[data-o]').onclick = (e) => { e.stopPropagation(); document.body.classList.toggle('debug-onion'); };
}

// ── boot
async function boot() {
  initLayout();
  gestures.initGestures();
  audio.initAudio();
  await detectFormat();
  const progress = initLoader();

  app.scenes[1] = createS1(app);
  app.scenes[3] = createS3(app);
  app.scenes[4] = createS4(app);
  app.scenes[5] = createS5(app);
  app.scenes[6] = createS6(app);
  app.scenes[7] = createS7(app);
  app.scenes[8] = createS8(app);
  wire();
  if (app.debug) { document.body.classList.add('debug-onion'); renderDebug(); }

  const start = Math.max(1, Math.min(8, parseInt(params.get('scene') || '1', 10) || 1));
  const startId = start === 2 ? 3 : start;
  // block on the first scene's art + fonts, report progress on the pearl strand
  const first = [app.scenes[startId].root];
  const list = first.flatMap(assetsOf);
  let done = 0;
  const total = list.length + 1;
  const tick = () => progress(++done / total);
  await Promise.all([
    ...list.map(([n, f]) => load(n, f).then(tick)),
    document.fonts ? Promise.all(['400 40px "Pinyon Script"', '400 40px "Great Vibes"', '700 20px "Cormorant Garamond"', '500 20px "Cormorant Garamond"', '600 20px "Cormorant Garamond"', 'italic 600 20px "Cormorant Garamond"'].map((f) => document.fonts.load(f))).then(tick) : tick(),
  ]);
  computeLayout(); // re-measure text now that the web fonts are in
  if (document.fonts) {
    document.fonts.ready.then(() => computeLayout());
    if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => computeLayout());
  }
  await app.ensure(startId);
  progress(1);
  initDust();
  await new Promise((r) => setTimeout(r, 250));
  const loader = document.getElementById('loader');
  gsap.to(loader, { opacity: 0, duration: 0.7, ease: 'sine.inOut', onComplete: () => loader.remove() });
  document.getElementById('mute').classList.add('show');
  app.jump(start);
  // lazy-load the rest in story order
  (async () => {
    for (const id of ORDER) {
      try { await app.ensure(id); } catch (e) { console.warn(e); }
      if (id === 3 && app.current === app.scenes[1] && !app.scenes[3].root.classList.contains('on')) {
        const s3 = app.scenes[3];
        s3.reset();
        s3.root.style.zIndex = 0;          // fully covered by scene 1, but painted and ready
        s3.root.classList.add('on');
      }
    }
  })();
}

boot();
export default app;
