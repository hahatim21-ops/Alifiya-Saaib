import { gsap } from 'gsap';
import config from '../config.js';
import { M } from '../core/assets.js';
import { L, onLayout } from '../core/layout.js';
import { twinkles } from '../core/ambient.js';
import * as audio from '../core/audio.js';
import * as fx from '../core/textfx.js';
import { scaffold, lazyImg, el, hint, onion, letter, fitGroup } from './common.js';

// Scene 2 (closed lift, sage wall) and scene 3 (doors open, the couple) share one camera "world":
// image 3 is the world; image 2 is laid over it with the transform that maps its lift opening onto
// image 3's, so easing the camera from image 2's framing to image 3's never makes the frame jump.
const T = M.s2to3;
const m = M.s3;
const [o0x, o0y, o1x, o1y] = m.opening;
const seamRel = (m.seam - o0x) / (o1x - o0x);
const COUPLE = { x: 0.535, y: 0.66 };

export function createS3(app) {
  const s = scaffold(3, app.stage);
  const { root, cam, board } = s;
  lazyImg(board, 's3');

  // the bride, cut out for her twirl: a patch with her painted out (seen only in the slivers her
  // sway uncovers), the bride herself pivoting on her raised hand, and her skirt flaring outward
  const rect = (r) => ({ left: r[0] * 100 + '%', top: r[1] * 100 + '%', width: (r[2] - r[0]) * 100 + '%', height: (r[3] - r[1]) * 100 + '%' });
  const patch = el('div', 'abs', board, { style: { ...rect(m.patchRect), opacity: 0 } });
  const patchImg = lazyImg(patch, 's3-patch', 'abs'); Object.assign(patchImg.style, { inset: 0, width: '100%', height: '100%' });
  const BR = m.brideRect;
  const pivot = [(m.pivot[0] - BR[0]) / (BR[2] - BR[0]) * 100, (m.pivot[1] - BR[1]) / (BR[3] - BR[1]) * 100];
  const waist = [(m.waist[0] - BR[0]) / (BR[2] - BR[0]) * 100, (m.waist[1] - BR[1]) / (BR[3] - BR[1]) * 100];
  const bride = el('div', 'abs', board, { style: { ...rect(BR), transformOrigin: `${pivot[0]}% ${pivot[1]}%`, willChange: 'transform' } });
  const brideImg = lazyImg(bride, 's3-bride', 'abs'); Object.assign(brideImg.style, { inset: 0, width: '100%', height: '100%' });
  const skirt = el('div', 'abs', bride, { style: { inset: 0, transformOrigin: `${waist[0]}% ${waist[1]}%`, willChange: 'transform' } });
  const skirtImg = lazyImg(skirt, 's3-skirt', 'abs'); Object.assign(skirtImg.style, { inset: 0, width: '100%', height: '100%' });

  // light from inside the car (under the doors)
  const carlight = el('div', 'abs', board, { style: {
    left: o0x * 100 + '%', top: o0y * 100 + '%', width: (o1x - o0x) * 100 + '%', height: (o1y - o0y) * 100 + '%',
    background: 'radial-gradient(70% 55% at 50% 30%, rgba(255,226,170,.75), rgba(255,200,130,.25) 55%, transparent 80%)',
    mixBlendMode: 'screen', opacity: 0, pointerEvents: 'none',
  } });
  const spots = m.spots.map(([u, v]) => el('div', 'abs', board, { style: {
    left: `calc(${u * 100}% - var(--u) * 60)`, top: `calc(${v * 100}% - var(--u) * 40)`, width: 'calc(var(--u) * 120)', height: 'calc(var(--u) * 80)',
    background: 'radial-gradient(closest-side, rgba(255,250,225,1), rgba(255,225,160,.55) 40%, transparent 75%)', mixBlendMode: 'screen', opacity: 0,
  } }));

  // sparkle orbit canvas (covers the hem region only, to keep it cheap)
  const OR = { x0: 0.2, y0: 0.7, x1: 0.92, y1: 0.95 };
  const orbit = el('canvas', 'abs', board, { style: {
    left: OR.x0 * 100 + '%', top: OR.y0 * 100 + '%', width: (OR.x1 - OR.x0) * 100 + '%', height: (OR.y1 - OR.y0) * 100 + '%', pointerEvents: 'none',
  } });

  // image 2 layer + door leaves (cropped from image 2) clipped to the opening
  const s2 = el('div', 'layer s2layer', board);
  lazyImg(s2, 's2');
  const crest = el('div', 'abs', s2, { style: {
    left: 'calc(49.95% - var(--u) * 110)', top: 'calc(12.4% - var(--u) * 110)', width: 'calc(var(--u) * 220)', height: 'calc(var(--u) * 220)',
    background: 'radial-gradient(closest-side, rgba(255,246,215,1), rgba(255,215,140,.6) 35%, transparent 72%)', mixBlendMode: 'screen', opacity: 0,
  } });
  const opening = el('div', 'abs', board, { style: {
    left: o0x * 100 + '%', top: o0y * 100 + '%', width: (o1x - o0x) * 100 + '%', height: (o1y - o0y) * 100 + '%', overflow: 'hidden',
  } });
  const leafL = lazyImg(opening, 's2-leafL', 'abs');
  const leafR = lazyImg(opening, 's2-leafR', 'abs');
  Object.assign(leafL.style, { left: 0, top: 0, width: seamRel * 100 + '%', height: '100%' });
  Object.assign(leafR.style, { left: seamRel * 100 + '%', top: 0, width: (1 - seamRel) * 100 + '%', height: '100%' });

  twinkles(board, [[0.5, 0.222, 26], [0.36, 0.06, 16], [0.62, 0.035, 14], [0.9, 0.14, 14], [0.08, 0.15, 14], [0.95, 0.27, 12], [0.53, 0.42, 14], [0.79, 0.62, 12]]);

  // title: the artwork's own lettering, so the fonts are exactly the designer's
  const title = el('div', 'abs', board, { style: { inset: 0, pointerEvents: 'none' } });
  const caps = letter(title, 's3', 'caps', 'caps');
  const names = letter(title, 's3', 'names', 'script');
  const sizeTitle = () => fitGroup(title, [caps, names]);

  if (app.debug) onion(board, 'o3');
  const tip = hint(config.text.s3.hint, 'left');

  // ── geometry helpers (depend on layout)
  const camC0 = () => ({ x: -(T.tx * L.bw) / T.sx, y: -(T.ty * L.bh) / T.sy, scaleX: 1 / T.sx, scaleY: 1 / T.sy });
  const camPush = (k) => ({ x: -(k - 1) * COUPLE.x * L.bw, y: -(k - 1) * COUPLE.y * L.bh, scaleX: k, scaleY: k });
  const placeS2 = () => gsap.set(s2, { x: T.tx * L.bw, y: T.ty * L.bh, scaleX: T.sx, scaleY: T.sy, transformOrigin: '0 0' });
  const origin = () => gsap.set(cam, { transformOrigin: `${L.bx}px ${L.by}px` });
  onLayout(() => { placeS2(); origin(); sizeOrbit(); sizeTitle(); });

  // ── sparkle orbit
  let octx, ow = 0, oh = 0, ok = 1;
  function sizeOrbit() {
    ok = Math.min(2, L.dpr);
    ow = orbit.width = Math.round((OR.x1 - OR.x0) * L.bw * ok);
    oh = orbit.height = Math.round((OR.y1 - OR.y0) * L.bh * ok);
    octx = orbit.getContext('2d');
  }
  const toLocal = (u, v) => [((u - OR.x0) / (OR.x1 - OR.x0)) * ow, ((v - OR.y0) / (OR.y1 - OR.y0)) * oh];
  let skirtPoly = [];
  const buildPoly = () => { skirtPoly = m.skirt.map(([u, v]) => toLocal(u, v)); };
  const inside = (x, y) => {
    let c = false;
    for (let i = 0, j = skirtPoly.length - 1; i < skirtPoly.length; j = i++) {
      const [xi, yi] = skirtPoly[i], [xj, yj] = skirtPoly[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const orbitState = { th: 0, a: 0 };
  function drawOrbit() {
    if (!octx) return;
    octx.clearRect(0, 0, ow, oh);
    if (orbitState.a <= 0.001) return;
    buildPoly();
    const [cx, cy] = toLocal(m.bride.cx, m.bride.hem);
    const rx = m.bride.rx * L.bw * ok, ry = m.bride.ry * L.bh * ok * 1.25;
    const lead = orbitState.th;
    octx.globalCompositeOperation = 'lighter';
    // streak
    const SEG = 46;
    for (let k = 0; k < SEG; k++) {
      const t0 = lead - (k / SEG) * 2.4, t1 = lead - ((k + 1) / SEG) * 2.4;
      const x0 = cx + Math.cos(t0) * rx, y0 = cy + Math.sin(t0) * ry, x1 = cx + Math.cos(t1) * rx, y1 = cy + Math.sin(t1) * ry;
      const behind = Math.sin(t0) < 0;
      if (behind && inside(x0, y0)) continue;
      const f = 1 - k / SEG;
      octx.strokeStyle = `rgba(255,214,140,${0.55 * f * f * orbitState.a})`;
      octx.lineWidth = (1 + 5 * f) * ok * L.u * 2.2;
      octx.lineCap = 'round';
      octx.beginPath(); octx.moveTo(x0, y0); octx.lineTo(x1, y1); octx.stroke();
    }
    // sparkles
    for (let k = 0; k < 30; k++) {
      const t = lead - k * 0.085 + Math.sin(k * 12.9898) * 0.03;
      const x = cx + Math.cos(t) * rx * (1 + 0.04 * Math.sin(k * 7.1)), y = cy + Math.sin(t) * ry - (k % 5) * 1.5 * ok - Math.sin(k * 3.3) * 6 * ok;
      if (Math.sin(t) < 0 && inside(x, y)) continue;
      const f = 1 - k / 30;
      const r = (2 + 6 * f * (0.6 + 0.4 * Math.sin(performance.now() / 90 + k))) * ok * L.u * 2.2;
      const g = octx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,252,235,${f * orbitState.a})`); g.addColorStop(0.35, `rgba(255,220,150,${0.6 * f * orbitState.a})`); g.addColorStop(1, 'rgba(255,200,120,0)');
      octx.fillStyle = g; octx.beginPath(); octx.arc(x, y, r, 0, 6.283); octx.fill();
    }
  }
  function twirl(times = 2) {
    const tl = gsap.timeline({ onUpdate: drawOrbit, onComplete: () => { orbitState.a = 0; drawOrbit(); } });
    const d = config.timings.twirl;
    if (!fx.reduced()) {
      tl.set(patch, { opacity: 1 }, 0);
      for (let i = 0; i < times; i++) {
        const t0 = i * d;
        // she turns under his raised hand: lean one way, swing through, settle
        tl.to(bride, { keyframes: [
          { rotation: -0.55, duration: d * 0.3, ease: 'sine.inOut' },
          { rotation: 0.6, duration: d * 0.4, ease: 'sine.inOut' },
          { rotation: 0, duration: d * 0.3, ease: 'sine.inOut' }] }, t0);
        // the lehenga flares outward from the waist as she spins (never smaller than painted)
        tl.to(skirt, { keyframes: [
          { scaleX: 1.018, skewX: -0.6, duration: d * 0.3, ease: 'sine.inOut' },
          { scaleX: 1.025, skewX: 0.6, duration: d * 0.4, ease: 'sine.inOut' },
          { scaleX: 1, skewX: 0, duration: d * 0.3, ease: 'sine.inOut' }] }, t0);
      }
      tl.set(patch, { opacity: 0 }, d * times + 0.05);
    }
    tl.set(orbitState, { th: -Math.PI * 0.6, a: 0 });
    tl.to(orbitState, { a: 1, duration: 0.5 }, 0);
    tl.to(orbitState, { th: -Math.PI * 0.6 + Math.PI * 2 * times, duration: d * times, ease: 'sine.inOut' }, 0);
    for (let i = 0; i < times; i++) tl.call(() => audio.play('shimmer', { volume: 0.55 }), null, i * d + 0.1);
    tl.to(orbitState, { a: 0, duration: 0.7 }, d * times - 0.6);
    return tl;
  }

  let state = 'idle', twirling = false;
  const scene = {
    id: 3, root, rig: s.rig, cam, board, backdrop: 's3', tip,
    COUPLE,
    reset() { // closed doors, image-2 framing ("scene 2")
      state = 'idle';
      gsap.killTweensOf([cam, s2, leafL, leafR, carlight, crest, caps, names, bride, skirt, patch, ...spots]);
      fx.killAll();
      origin(); placeS2();
      gsap.set(s.rig, { x: 0, y: 0, opacity: 1 });
      gsap.set(cam, camC0());
      gsap.set(s2, { opacity: 1 });
      gsap.set([leafL, leafR], { xPercent: 0 });
      gsap.set([carlight, crest, ...spots, caps, names, patch], { opacity: 0 });
      gsap.set([bride, skirt], { rotation: 0, scaleX: 1, scaleY: 1, skewX: 0 });
      fx.hideAll([caps, names]);
      orbitState.a = 0; drawOrbit();
      tip.set(0);
    },
    settle() { // doors open, title shown, image-3 framing
      scene.reset();
      gsap.set(cam, { x: 0, y: 0, scaleX: 1, scaleY: 1 });
      gsap.set(s2, { opacity: 0 });
      gsap.set(leafL, { xPercent: -101 }); gsap.set(leafR, { xPercent: 101 });
      gsap.set([carlight], { opacity: 0.6 }); gsap.set(spots, { opacity: 0.9 });
      fx.showAll([caps, names]);
      state = 'ready';
      tip.set(1);
    },
    /** arrival on the new floor → ding, align camera, open doors, title, twirl */
    arrive() {
      state = 'arriving';
      const t = config.timings;
      const tl = gsap.timeline();
      tl.call(() => audio.play('ding'), null, 0);
      tl.to(crest, { opacity: 1, duration: 0.35, ease: 'power2.out' }, 0);
      tl.to(crest, { opacity: 0.25, duration: 1.4, ease: 'sine.inOut' }, 0.45);
      const a0 = t.doorsOpenDelay;
      tl.to(cam, { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: t.alignCamera, ease: 'power2.inOut' }, a0);
      // image 2 dissolves quickly so its painted doors are gone before the real leaves start to slide
      tl.to(s2, { opacity: 0, duration: t.alignCamera * 0.45, ease: 'sine.inOut' }, a0);
      const d0 = a0 + t.alignCamera * 0.48;
      tl.call(() => audio.play('doorOpen'), null, d0);
      tl.to(leafL, { xPercent: -101, duration: t.doorsSlide, ease: 'power2.inOut' }, d0);
      tl.to(leafR, { xPercent: 101, duration: t.doorsSlide, ease: 'power2.inOut' }, d0);
      tl.to(carlight, { opacity: 0.6, duration: 1.2, ease: 'sine.out' }, d0 + 0.2);
      spots.forEach((sp, i) => tl.to(sp, { keyframes: [{ opacity: 0.9, duration: 0.06 }, { opacity: 0.15, duration: 0.08 }, { opacity: 1, duration: 0.05 }, { opacity: 0.4, duration: 0.1 }, { opacity: 0.9, duration: 0.2 }] }, d0 + 0.45 + i * 0.12));
      if (!fx.reduced()) tl.to(cam, { ...camPush(1.08), duration: 3.2, ease: 'sine.inOut' }, d0 + t.doorsSlide * 0.6);
      tl.add(twirl(2), d0 + t.doorsSlide + 0.1);
      tl.add(() => {
        const r = fx.sequence((q) => {
          q.add(fx.capsImg(caps), 0);
          q.add(fx.scriptImg(names, { dur: 1.7 }), 0.55);
        });
        r.eventCallback('onComplete', () => { state = 'ready'; app.busy = false; tip.show(0.2); });
      }, d0 + t.doorsSlide * 0.55);
      return tl;
    },
    camPush,
    onTap(e) {
      if (state !== 'ready' || twirling) return;
      const r = bride.getBoundingClientRect(), f = document.getElementById('frame').getBoundingClientRect();
      const x = e.x + f.left, y = e.y + f.top;
      if (x > r.left && x < r.right && y > r.top && y < r.bottom) { twirling = true; twirl(1).eventCallback('onComplete', () => { twirling = false; orbitState.a = 0; drawOrbit(); }); }
    },
    showBack() { scene.settle(); },
    leave() { tip.set(0); orbitState.a = 0; drawOrbit(); },
    isNext: (d) => state === 'ready' && (d === 'left' || d === 'up'),
    isPrev: (d) => state === 'ready' && (d === 'right' || d === 'down'),
    get ready() { return state === 'ready'; },
    setReady() { state = 'ready'; },
  };
  sizeTitle();
  scene.sizeTitle = sizeTitle;
  return scene;
}
