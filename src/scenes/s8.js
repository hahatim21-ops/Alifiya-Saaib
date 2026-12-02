import { gsap } from 'gsap';
import config from '../config.js';
import { M } from '../core/assets.js';
import { L } from '../core/layout.js';
import { twinkles, sheen } from '../core/ambient.js';
import * as audio from '../core/audio.js';
import * as fx from '../core/textfx.js';
import { scaffold, lazyImg, el, onion, anchor, setScript, fitText } from './common.js';
import { onLayout } from '../core/layout.js';

const m = M.s8;
const [d0x, d0y, d1x, d1y] = m.door;
const seamRel = (m.seam - d0x) / (d1x - d0x);
const t8 = config.text.s8;

export function createS8(app) {
  const s = scaffold(8, app.stage);
  const { root, cam, board } = s;
  lazyImg(board, 's8-cut');
  const opening = el('div', 'abs', board, { style: {
    left: d0x * 100 + '%', top: d0y * 100 + '%', width: (d1x - d0x) * 100 + '%', height: (d1y - d0y) * 100 + '%', overflow: 'hidden',
  } });
  const leafL = lazyImg(opening, 's8-leafL', 'abs');
  const leafR = lazyImg(opening, 's8-leafR', 'abs');
  Object.assign(leafL.style, { left: 0, top: 0, width: seamRel * 100 + '%', height: '100%' });
  Object.assign(leafR.style, { left: seamRel * 100 + '%', top: 0, width: (1 - seamRel) * 100 + '%', height: '100%' });
  const seamShadow = el('div', 'abs', opening, { style: { left: `calc(${seamRel * 100}% - 3px)`, top: 0, width: '6px', height: '100%', background: 'linear-gradient(90deg, transparent, rgba(50,35,20,.35), transparent)', opacity: 0 } });

  // bookend: the call panel's buttons glow softly
  const rings = m.buttons.map(([u, v, r]) => {
    const g = el('div', 'ring', board);
    Object.assign(g.style, { left: u * 100 + '%', top: v * 100 + '%', width: `calc(var(--bw) * ${r * 2.6})`, height: `calc(var(--bw) * ${r * 2.6})` });
    return g;
  });
  sheen(board, [0.13, 0.08, 0.96, 0.24], { d: 8, dl: 2, opacity: 0.5 });
  twinkles(board, [[0.545, 0.122, 22], [0.12, 0.45, 14], [0.12, 0.59, 14], [0.5, 0.06, 14], [0.66, 0.05, 12], [0.94, 0.23, 12], [0.06, 0.12, 12]]);

  // text on the closed doors (board coords; verified inside the visible area at every test width)
  const tx = (d0x + d1x) / 2 + 0.004;
  const regards = anchor(board, tx, 0.4245, 'caps', { fontSize: 'calc(var(--u) * 45)', fontWeight: 500, letterSpacing: '.11em', color: 'var(--regards)' });
  regards.textContent = t8.regards;
  const fam1 = anchor(board, tx - 0.005, 0.489, 'script', { fontSize: 'calc(var(--u) * 104)', color: 'var(--rose2)' });
  fam1.textContent = t8.families[0];
  const amp = anchor(board, tx, 0.54, 'script amp', { fontSize: 'calc(var(--u) * 92)', color: 'var(--rose2)' });
  amp.textContent = t8.families[1];
  const fam2 = anchor(board, tx - 0.005, 0.6, 'script', { fontSize: 'calc(var(--u) * 104)', color: 'var(--rose2)' });
  fam2.textContent = t8.families[2];
  const wm = el('div', 'abs', s.overlay, { text: config.text.watermark, style: {
    left: '50%', top: `min(calc(var(--by) + var(--bh) * 0.8665), calc(var(--fh) - var(--sab) - 92px))`, transform: 'translate(-50%,-50%)',
    font: '600 max(9px, calc(var(--u) * 26)) / 1 var(--serif)', letterSpacing: '.12em', color: '#fff8ef', textShadow: '0 1px 3px rgba(120,80,50,.35)', opacity: 0, whiteSpace: 'nowrap',
  } });
  const replay = el('button', 'pearl-btn', s.overlay, { type: 'button', html: `<svg viewBox="0 0 24 24"><path d="M4.5 12a7.5 7.5 0 1 0 2.3-5.4"/><path d="M4.5 4.5v4h4"/></svg><span>${t8.replay}</span>` });
  Object.assign(replay.style, { position: 'absolute', left: '50%', bottom: 'calc(var(--sab) + max(4%, 22px))', opacity: 0, pointerEvents: 'none' });
  gsap.set(replay, { xPercent: -50 });
  replay.addEventListener('click', (e) => { e.stopPropagation(); if (state === 'done') { audio.play('click'); app.replay(); } });
  if (app.debug) onion(board, 'o8');

  const words = [regards, fam1, amp, fam2];
  const sizeWords = () => {
    const doorW = (d1x - d0x) * L.bw * 0.9, max = Math.min(doorW, L.fw - 28);
    fitText(regards, 285 * L.u, max);
    const fs = Math.min(fitText(fam1, 425 * L.u, max), fitText(fam2, 430 * L.u, max));
    fam1.style.fontSize = fam2.style.fontSize = fs + 'px';
    amp.style.fontSize = fs * 0.86 + 'px';
  };
  onLayout(sizeWords);
  sizeWords();
  // camera that makes the door opening fill the frame (scene 7 shows through it)
  const zoomIn = () => {
    const hx0 = L.bx + d0x * L.bw, hx1 = L.bx + d1x * L.bw, hy0 = L.by + d0y * L.bh, hy1 = L.by + d1y * L.bh;
    const Z = Math.max(L.fw / (hx1 - hx0), L.fh / (hy1 - hy0)) * 1.025;
    const hcx = (hx0 + hx1) / 2, hcy = (hy0 + hy1) / 2;
    return { scale: Z, x: -Z * (hcx - L.fw / 2), y: -Z * (hcy - L.fh / 2) };
  };

  let state = 'idle';
  const scene = {
    id: 8, root, rig: s.rig, cam, board, backdrop: 's8', zoomIn,
    reset() {
      state = 'idle';
      gsap.killTweensOf([cam, leafL, leafR, replay, wm, seamShadow, ...words, ...rings]);
      gsap.set(s.rig, { x: 0, y: 0, opacity: 1 });
      gsap.set(cam, { ...zoomIn(), transformOrigin: '50% 50%' });
      gsap.set(leafL, { xPercent: -101 }); gsap.set(leafR, { xPercent: 101 });
      gsap.set([...words, wm, replay, seamShadow, ...rings], { opacity: 0 });
      replay.style.pointerEvents = 'none';
    },
    /** doors close over scene 7, the camera pulls back, the message writes itself */
    close() {
      root.classList.add('on');
      state = 'closing';
      const t = config.timings;
      const tl = gsap.timeline();
      tl.call(() => audio.play('doorClose'), null, 0);
      tl.to(leafL, { xPercent: 0, duration: t.doorsClose, ease: 'power2.inOut' }, 0.02);
      tl.to(leafR, { xPercent: 0, duration: t.doorsClose, ease: 'power2.inOut' }, 0.02);
      tl.to(seamShadow, { opacity: 1, duration: 0.2 }, t.doorsClose);
      tl.to(cam, { x: 0, y: 0, scale: 1, duration: t.pullBack, ease: 'power2.inOut' }, t.doorsClose + 0.35);
      tl.to(rings, { opacity: 0.75, duration: 1.2 }, t.doorsClose + t.pullBack * 0.6);
      tl.call(() => audio.play('ding'), null, t.doorsClose + t.pullBack + 0.1);
      tl.add(() => scene.write(), t.doorsClose + t.pullBack + 0.2);
      return tl;
    },
    write() {
      state = 'writing';
      const q = fx.sequence((s2) => {
        s2.add(fx.caps(regards), 0);
        s2.add(fx.script(fam1, { dur: 1.5 }), 0.7);
        s2.fromTo(amp, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.8, ease: 'back.out(2)' }, 1.9);
        s2.add(fx.script(fam2, { dur: 1.5 }), 2.3);
        s2.to(wm, { opacity: 0.9, duration: 0.8 }, 3.2);
      });
      q.eventCallback('onComplete', () => scene.finish());
    },
    finish() {
      state = 'done';
      app.busy = false;
      replay.style.pointerEvents = 'auto';
      gsap.to(replay, { opacity: 1, duration: 0.9, ease: 'sine.out' });
    },
    enter() { // direct jump (?scene=8): doors already shut
      root.classList.add('on');
      gsap.set(cam, { x: 0, y: 0, scale: 1 });
      gsap.set([leafL, leafR], { xPercent: 0 });
      gsap.set(seamShadow, { opacity: 1 });
      gsap.to(rings, { opacity: 0.75, duration: 1 });
      app.busy = true;
      scene.write();
    },
    showBack() {},
    leave() { gsap.set(replay, { opacity: 0 }); replay.style.pointerEvents = 'none'; },
    isNext: () => false,
    isPrev: (d) => state === 'done' && d === 'down',
    onTap() { /* replay button handles itself */ },
  };
  scene.reset();
  return scene;
}
