import { gsap } from 'gsap';
import config from '../config.js';
import { M } from '../core/assets.js';
import { L } from '../core/layout.js';
import { twinkles, flames } from '../core/ambient.js';
import * as audio from '../core/audio.js';
import { scaffold, lazyImg, el, hint, onion } from './common.js';

const m = M.s4;
const [d0x, d0y, d1x, d1y] = m.door;
const seamRel = (m.seam - d0x) / (d1x - d0x);

export function createS4(app) {
  const s = scaffold(4, app.stage);
  const { root, cam, board } = s;

  // image 5 waits behind the doorway (seen through the hole in the cut-out art)
  const portal = el('div', 'layer portal', board);
  lazyImg(portal, 's5');
  const flood = el('div', 'abs', board, { style: {
    left: d0x * 100 + '%', top: d0y * 100 + '%', width: (d1x - d0x) * 100 + '%', height: (d1y - d0y) * 100 + '%',
    background: 'radial-gradient(60% 50% at 50% 55%, rgba(255,236,190,.95), rgba(255,210,140,.55) 45%, rgba(255,190,110,0) 80%)',
    mixBlendMode: 'screen', opacity: 0, pointerEvents: 'none',
  } });
  lazyImg(board, 's4-cut');

  // the two arched door leaves, hinged on their outer edges
  const doors = el('div', 'abs', board, { style: {
    left: d0x * 100 + '%', top: d0y * 100 + '%', width: (d1x - d0x) * 100 + '%', height: (d1y - d0y) * 100 + '%',
    perspective: 'calc(var(--u) * 1200)', perspectiveOrigin: '50% 45%',
  } });
  const leafL = lazyImg(doors, 's4-leafL', 'abs');
  const leafR = lazyImg(doors, 's4-leafR', 'abs');
  Object.assign(leafL.style, { left: 0, top: 0, width: seamRel * 100 + '%', height: '100%', transformOrigin: '0% 50%', backfaceVisibility: 'hidden' });
  Object.assign(leafR.style, { left: seamRel * 100 + '%', top: 0, width: (1 - seamRel) * 100 + '%', height: '100%', transformOrigin: '100% 50%', backfaceVisibility: 'hidden' });
  flames(board, m.flames.map(([u, v]) => [u, v - 0.004, 64]));
  twinkles(board, [[0.21, 0.335, 22], [0.355, 0.335, 22], [0.18, 0.43, 18], [0.375, 0.43, 18], [0.69, 0.395, 14], [0.74, 0.405, 14], [0.32, 0.03, 16], [0.62, 0.05, 14], [0.93, 0.25, 12]], { dur: [2.4, 3.8] });

  const rings = m.handles.map(([u, v]) => {
    const r = el('div', 'ring', board);
    Object.assign(r.style, { left: u * 100 + '%', top: v * 100 + '%', width: 'calc(var(--u) * 46)', height: 'calc(var(--u) * 150)', borderRadius: '40%' });
    return r;
  });
  if (app.debug) onion(board, 'o4');
  const tip = hint(config.text.s4.hint);

  // place image 5 so it covers the doorway (and later lands full-frame)
  const portalCover = () => {
    const q = Math.max(d1x - d0x, d1y - d0y) * 1.04;  // board fraction that covers the doorway (+4%)
    const cx = (d0x + d1x) / 2, cy = (d0y + d1y) / 2;
    return { q, x: (cx - q / 2) * L.bw, y: (cy - q / 2) * L.bh };
  };
  const placePortal = () => { const p = portalCover(); gsap.set(portal, { x: p.x, y: p.y, scale: p.q, transformOrigin: '0 0' }); };

  let state = 'idle';
  const scene = {
    id: 4, root, rig: s.rig, cam, board, backdrop: 's4', tip, portal, portalCover, doors,
    reset() {
      state = 'idle';
      gsap.killTweensOf([cam, leafL, leafR, flood, portal, ...rings]);
      gsap.set(root, { clearProps: 'opacity,maskImage,webkitMaskImage' });
      gsap.set(s.rig, { x: 0, y: 0, scale: 1, opacity: 1 });
      gsap.set(cam, { x: 0, y: 0, scale: 1, transformOrigin: '50% 50%' });
      gsap.set([leafL, leafR], { rotationY: 0, filter: 'brightness(1)' });
      gsap.set([flood, ...rings], { opacity: 0 });
      placePortal();
      tip.set(0);
    },
    enter() {
      root.classList.add('on');
      state = 'ready';
      gsap.to(rings, { opacity: 1, duration: 0.8, delay: 0.2 });
      tip.show(0.3);
    },
    showBack() { scene.reset(); scene.enter(); },
    leave() { tip.set(0); gsap.set(rings, { opacity: 0 }); },
    onTap(e) {
      if (state !== 'ready') return;
      const r = doors.getBoundingClientRect(), f = document.getElementById('frame').getBoundingClientRect();
      const x = e.x + f.left, y = e.y + f.top;
      const pad = 30;
      if (x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad) open();
      else gsap.fromTo(rings, { opacity: 0.4 }, { opacity: 1, duration: 0.5 });
    },
    activate() { if (state === 'ready') open(); },
    isNext: () => false,
    onSwipe(d) { if (state === 'ready' && (d === 'up' || d === 'left')) { open(); return true; } return false; },
    isPrev: (d) => state === 'ready' && (d === 'right' || d === 'down'),
  };

  function open() {
    state = 'opening';
    app.busy = true;
    tip.hide();
    gsap.to(rings, { opacity: 0, duration: 0.3 });
    audio.play('latch');
    const d = config.timings.doorSwing;
    const tl = gsap.timeline({ onComplete: () => { app.busy = false; app.next(); } });
    tl.to(leafL, { rotationY: 84, duration: d, ease: 'power2.out' }, 0.25);
    tl.to(leafR, { rotationY: -84, duration: d, ease: 'power2.out' }, 0.25);
    tl.to([leafL, leafR], { filter: 'brightness(0.8)', duration: d, ease: 'power2.out' }, 0.25);
    tl.to(flood, { opacity: 1, duration: 0.9, ease: 'sine.out' }, 0.45);
    tl.call(() => audio.swell(1.4, 3000), null, 0.5);
    tl.to(flood, { opacity: 0.35, duration: 0.8, ease: 'sine.inOut' }, 1.3);
  }

  scene.reset();
  return scene;
}
