import { gsap } from 'gsap';
import config from './config.js';
import { L } from './core/layout.js';
import { M, url } from './core/assets.js';
import * as audio from './core/audio.js';
import { reduced } from './core/textfx.js';
import { el } from './scenes/common.js';

function slab(parent) {
  const s = el('div', 'slab', parent);
  return s;
}

/** 1 → 2: the lift ride. Scene 1 sinks, a marble floor slab passes, scene 2 drops in and settles. */
export async function ride(app) {
  const s1 = app.scenes[1], s3 = app.scenes[3];
  await app.ensure(3);
  s3.reset();
  s3.root.classList.add('on');
  app.setBackdrop('s2');
  if (reduced()) {
    gsap.set(s3.root, { opacity: 0, zIndex: 3 });
    await gsap.to(s3.root, { opacity: 1, duration: 0.8 });
    gsap.set(s3.root, { clearProps: 'opacity,zIndex' });
    s1.root.classList.remove('on');
    app.current = s3;
    s3.arrive();
    return;
  }
  const fh = L.fh, sh = Math.round(fh * 0.24), D = fh + sh;
  app.stage.style.setProperty('--slabH', sh + 'px');
  const a = slab(app.stage), b = slab(app.stage);
  gsap.set(s3.rig, { y: -D });
  gsap.set(a, { y: -sh });
  gsap.set(b, { y: -D - sh });
  // motion smear: the slab stretches vertically and its edges feather while it moves (GPU-cheap)
  gsap.set([a, b], { scaleY: 1, transformOrigin: '50% 50%' });
  const T = config.timings.ride;
  audio.humStart(0);
  audio.humTo(0.5, 300, 0.9);
  setTimeout(() => audio.humTo(0.75, T * 600, 1.18), 300);
  const tl = gsap.timeline();
  tl.to([s1.rig, s3.rig, a, b], { y: `+=${D}`, duration: T, ease: 'power2.inOut' }, 0);
  tl.fromTo(app.stage, { scale: 1.012 }, { scale: 1.012, duration: T }, 0);
  tl.to(app.stage, { x: () => (Math.random() - 0.5) * 2.4, duration: 0.06, repeat: Math.round(T / 0.06), repeatRefresh: true, ease: 'none' }, 0);
  tl.to([a, b], { scaleY: 1.18, duration: T * 0.5, ease: 'power2.in' }, 0);
  tl.to([a, b], { scaleY: 1, duration: T * 0.5, ease: 'power2.out' }, T * 0.5);
  tl.call(() => { audio.humTo(0, 450, 0.9); audio.humStop(500); }, null, T - 0.15);
  // elevator-stop bounce: overshoot downwards (reveals the slab above), then settle
  tl.to([s3.rig, b], { y: '+=14', duration: 0.17, ease: 'power2.out' }, T);
  tl.to([s3.rig, b], { y: '-=14', duration: 0.75, ease: 'elastic.out(1, 0.45)' }, T + 0.17);
  tl.to(app.stage, { x: 0, scale: 1, duration: 0.3 }, T);
  tl.call(() => {
    a.remove();
    s1.root.classList.remove('on');
    gsap.set(s1.rig, { y: 0 });
    app.current = s3;
    s3.arrive();
  }, null, T + 0.05);
  tl.call(() => { b.remove(); gsap.set(app.stage, { clearProps: 'transform' }); }, null, T + 0.95);
  return tl;
}

// ───────────────────────────────────────────────────────────── 3 → 4: dolly along the wall
// Images 3 and 4 sit side by side (15% overlap, soft gradient join, floor bands aligned).
// The pan is scrubbed by the finger and snaps with inertia; keys / wheel play it through.
const OVERLAP = 0.15;
const K4 = 1.055; // image 4 scaled about its top so its floor inlay lines up with image 3's
let pan$ = null;

function garland(stage) {
  const g = el('div', 'garland', stage);
  const W = Math.round(L.fw * 1.25);
  const H = Math.round(L.fh * 0.2);
  Object.assign(g.style, { position: 'absolute', left: 0, top: 0, width: W + 'px', height: H + 'px', zIndex: 6, pointerEvents: 'none' });
  // pearl swags between three flower clusters (flowers cropped from the artwork)
  const pearls = [];
  const swag = (x0, x1, sag, r) => {
    const n = Math.round((x1 - x0) / (r * 2.1));
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = x0 + (x1 - x0) * t, y = 4 + sag * 4 * t * (1 - t);
      pearls.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="url(#gp)"/>`);
    }
  };
  const r = Math.max(3.2, L.fh * 0.0062);
  swag(W * 0.02, W * 0.5, H * 0.55, r); swag(W * 0.5, W * 0.98, H * 0.55, r);
  swag(W * 0.1, W * 0.42, H * 0.3, r * 0.8); swag(W * 0.58, W * 0.9, H * 0.3, r * 0.8);
  g.innerHTML = `<svg width="${W}" height="${H}" style="position:absolute;inset:0;overflow:visible"><defs><radialGradient id="gp" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fffdf8"/><stop offset=".55" stop-color="#f3e2d3"/><stop offset="1" stop-color="#cfae95"/></radialGradient></defs>${pearls.join('')}</svg>`;
  const fl = (x, s) => {
    const i = new Image();
    i.src = url('garland');
    i.alt = '';
    Object.assign(i.style, { position: 'absolute', left: x - s / 2 + 'px', top: -s * 0.28 + 'px', width: s + 'px', height: 'auto', filter: 'drop-shadow(0 6px 8px rgba(60,35,20,.35))' });
    g.appendChild(i);
  };
  fl(0, H * 1.15); fl(W * 0.5, H * 1.35); fl(W, H * 1.15);
  return { el: g, W };
}

function panSetup(app) {
  if (pan$) return pan$;
  const s3 = app.scenes[3], s4 = app.scenes[4];
  s4.reset();
  s4.root.classList.add('on');
  s4.root.style.zIndex = 3;
  s3.root.style.zIndex = 2;
  // align: scale image 4 about its top-centre; place its left edge at 85% of image 3
  const ox = L.fw / 2, oy = L.by;
  const X4 = L.bx + (1 - OVERLAP) * L.bw - ox - K4 * (L.bx - ox);
  gsap.set(s4.rig, { transformOrigin: `${ox}px ${oy}px`, scale: K4, x: X4 });
  const m0 = L.bx, m1 = L.bx + OVERLAP * L.bw;
  const mask = `linear-gradient(90deg, transparent ${m0}px, #000 ${m1}px)`;
  s4.rig.style.webkitMaskImage = mask; s4.rig.style.maskImage = mask;
  const g = garland(app.stage);
  gsap.set(g.el, { x: L.fw + 10 });
  const start = { x: gsap.getProperty(s3.cam, 'x'), y: gsap.getProperty(s3.cam, 'y'), s: gsap.getProperty(s3.cam, 'scaleX') };
  gsap.killTweensOf(s3.cam);
  pan$ = { p: 0, X4, g, start, s3, s4 };
  s3.tip.hide(0.2);
  app.setBackdrop('s4');
  return pan$;
}

function panApply(st) {
  const { p, X4, g, start, s3, s4 } = st;
  const S = p * X4;
  const e = Math.min(1, p * 2.2); // un-push scene 3's camera early in the pan
  gsap.set(s3.cam, { x: start.x * (1 - e), y: start.y * (1 - e), scaleX: start.s + (1 - start.s) * e, scaleY: start.s + (1 - start.s) * e });
  gsap.set(s3.rig, { x: -S });
  gsap.set(s4.rig, { x: X4 - S });
  gsap.set(g.el, { x: L.fw + 10 - p * (L.fw + g.W + 20) });
}

function panEnd(app, st, commit) {
  const { s3, s4, g } = st;
  g.el.remove();
  if (commit) {
    // settle image 4 into its own framing
    gsap.to(s4.rig, { scale: 1, x: 0, duration: 0.7, ease: 'sine.inOut', onComplete: () => {
      s4.rig.style.webkitMaskImage = ''; s4.rig.style.maskImage = '';
    } });
    s3.root.classList.remove('on');
    gsap.set(s3.rig, { x: 0 });
    app.current = s4;
    app.busy = false;
    s4.enter();
  } else {
    s4.root.classList.remove('on');
    s4.rig.style.webkitMaskImage = ''; s4.rig.style.maskImage = '';
    gsap.set(s4.rig, { x: 0, scale: 1 });
    app.busy = false;
    s3.tip.show(0.2);
    app.setBackdrop('s3');
  }
  pan$ = null;
}

export async function pan(app) {
  const st = panSetup(app);
  audio.play('whoosh');
  await gsap.to(st, { p: 1, duration: config.timings.pan, ease: 'power2.inOut', onUpdate: () => panApply(st) });
  panEnd(app, st, true);
}

/** Finger-scrubbed version of the pan, routed from the gesture layer. */
export function panDrag(app) {
  let st = null, whooshed = false;
  return {
    start() { if (app.busy) return false; app.busy = true; st = null; whooshed = false; return true; },
    move(dx) {
      if (!st) { if (dx > -6) return; st = panSetup(app); }
      st.p = Math.max(0, Math.min(1, -dx / (L.fw * 0.8)));
      if (!whooshed && st.p > 0.08) { audio.play('whoosh'); whooshed = true; }
      panApply(st);
    },
    end(dx, dy, vx, vy, e, cancelled) {
      if (!st) {
        app.busy = false;
        // not a leftward drag: let it act as a normal swipe (up = next, right / down = back)
        if (cancelled) return;
        if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx) && dy < 0) app.next();
        else if ((dx > 60 && Math.abs(dx) > Math.abs(dy)) || (dy > 60 && Math.abs(dy) > Math.abs(dx))) app.back();
        return;
      }
      const go = st.p > 0.3 || vx < -0.35;
      const target = go ? 1 : 0;
      const dist = Math.abs(target - st.p);
      const s = st;
      gsap.to(s, { p: target, duration: Math.max(0.35, dist * 1.1), ease: 'power3.out', onUpdate: () => panApply(s), onComplete: () => panEnd(app, s, go) });
      st = null;
    },
  };
}

// ───────────────────────────────────────────────────────────── 4 → 5: portal zoom
// Camera q -> a + Z q (board px, origin at the board's top-left). Image 5 sits behind the doorway as a
// board-sized layer at P + s q. Phase 1 (Z: 1 -> Z*) pans the doorway to the centre while image 5 covers
// the doorway (s = s0); phase 2 (Z: Z* -> Zend) zooms about the centre while image 5 counter-scales
// (s = 1/Z) so it always exactly fills the frame and lands as scene 5 with no seam, gap or flash.
export async function portal(app) {
  const s4 = app.scenes[4], s5 = app.scenes[5];
  const [d0x, d0y, d1x, d1y] = M.s4.door;
  const B = { x: L.bw, y: L.bh };
  const Dc = { x: ((d0x + d1x) / 2) * B.x, y: ((d0y + d1y) / 2) * B.y };
  const C = { x: B.x / 2, y: B.y / 2 };               // frame centre in board coords (board is centred)
  const p0 = s4.portalCover();
  const s0 = p0.q;                                       // image 5 scale that covers the doorway
  const Zs = 1 / s0, Zend = 2.75;
  gsap.set(s4.cam, { transformOrigin: '0px 0px', x: 0, y: 0, scale: 1 });
  gsap.set(s4.cam, { transformOrigin: `${L.bx}px ${L.by}px` });
  const st = { t: 0 };
  const apply = () => {
    const Z = Math.exp(Math.log(Zend) * st.t);
    const k = Math.min(1, Math.log(Z) / Math.log(Zs));   // pan progress (complete when Z reaches Z*)
    const c = { x: C.x + (Dc.x - C.x) * k, y: C.y + (Dc.y - C.y) * k };
    const a = { x: C.x - Z * c.x, y: C.y - Z * c.y };
    gsap.set(s4.cam, { x: a.x, y: a.y, scale: Z });
    if (Z < Zs) gsap.set(s4.portal, { x: Dc.x - (s0 * B.x) / 2, y: Dc.y - (s0 * B.y) / 2, scale: s0 });
    else gsap.set(s4.portal, { x: -a.x / Z, y: -a.y / Z, scale: 1 / Z });
  };
  s5.reset();
  await gsap.to(st, { t: 1, duration: config.timings.portalZoom, ease: 'power2.inOut', onUpdate: apply });
  // image 5 now fills the frame exactly as scene 5 does: swap with no flash
  s5.root.style.zIndex = 4;
  s5.root.classList.add('on');
  app.current = s5;
  app.setBackdrop('s5');
  s4.root.classList.remove('on');
  s4.reset();
  app.busy = false;
  s5.enter();
}

// ───────────────────────────────────────────────────────────── 5 → 6: the curtain falls
export async function curtainDrop(app) {
  const s5 = app.scenes[5], s6 = app.scenes[6], s7 = app.scenes[7];
  s5.tip.hide(0.2);
  s6.reset();
  s6.root.style.zIndex = 5;
  s6.root.classList.add('on');
  const fh = L.fh;
  const d = config.timings.curtainDrop;
  audio.play('swoosh', { volume: 0.8 });
  const tl = gsap.timeline();
  tl.fromTo(s5.root, { y: 0, filter: 'brightness(1)' }, { y: -fh * 0.04, filter: 'brightness(0.82)', duration: d + 0.4, ease: 'sine.inOut' }, 0);
  if (reduced()) {
    tl.fromTo(s6.root, { opacity: 0 }, { opacity: 1, duration: 0.8 }, 0);
  } else {
    tl.fromTo(s6.rig, { y: -fh * 1.08 }, { y: 0, duration: d * 0.72, ease: 'power2.in' }, 0);
    tl.to(s6.rig, { y: -fh * 0.022, duration: d * 0.13, ease: 'power1.out' }, d * 0.72);
    tl.to(s6.rig, { y: 0, duration: d * 0.3, ease: 'bounce.out' }, d * 0.85);
  }
  await tl;
  gsap.set(s6.root, { clearProps: 'opacity' });
  // scene 7 waits behind the curtain
  s5.root.classList.remove('on');
  gsap.set(s5.root, { clearProps: 'transform,filter' });
  s5.leave(); s5.reset();
  s7.reset();
  s7.root.style.zIndex = 2;
  s7.root.classList.add('on');
  app.current = s6;
  app.setBackdrop('s6-left');
  app.busy = false;
  s6.enter();
}

// ───────────────────────────────────────────────────────────── 6 → 7: the curtains part
export function curtainOpening(app, tl, d) {
  const s6 = app.scenes[6], s7 = app.scenes[7];
  app.setBackdrop('s7');
  tl.call(() => s7.enter(), null, d * 0.45);
  tl.call(() => {
    s6.root.classList.remove('on');
    s6.leave();
    app.current = s7;
    app.busy = false;
  }, null, d + 0.05);
}
export async function curtainOpen(app) { app.busy = false; app.scenes[6].activate(); }

// ───────────────────────────────────────────────────────────── 7 → 8: lift doors close
export async function doorsClose(app) {
  const s7 = app.scenes[7], s8 = app.scenes[8];
  s7.tip.hide(0.2);
  s8.reset();
  s8.root.style.zIndex = 5;
  s8.root.classList.add('on');
  app.current = s8;
  const tl = s8.close();
  tl.call(() => { s7.root.classList.remove('on'); s7.leave(); app.setBackdrop('s8'); }, null, config.timings.doorsClose + 0.1);
}
