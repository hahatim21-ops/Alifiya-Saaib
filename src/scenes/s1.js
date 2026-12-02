import { gsap } from 'gsap';
import config from '../config.js';
import { M, url } from '../core/assets.js';
import { twinkles, sheen, artCrop } from '../core/ambient.js';
import * as audio from '../core/audio.js';
import { reduced } from '../core/textfx.js';
import { scaffold, lazyImg, el, hint, onion } from './common.js';

const m = M.s1;
const ASPECT = 1920 / 1080;
// angle (deg) from the hub to each floor disc, measured in board pixels
const angles = m.discs.map(([u, v]) => Math.atan2((v - m.hub[1]) * 1920, (u - m.hub[0]) * 1080) * 180 / Math.PI);
const DEST = Math.max(2, Math.min(15, config.destinationFloor | 0));

const NEEDLE_SVG = `
<svg viewBox="-20 -20 160 40" class="needle-svg" aria-hidden="true">
  <defs>
    <linearGradient id="ng" x1="0" y1="-1" x2="0" y2="1">
      <stop offset="0" stop-color="#fff4d2"/><stop offset=".32" stop-color="#ecc77e"/><stop offset=".66" stop-color="#b0833a"/><stop offset="1" stop-color="#6d4b19"/>
    </linearGradient>
    <linearGradient id="ng2" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#b8873f"/><stop offset=".5" stop-color="#fbe7b4"/><stop offset="1" stop-color="#a9772f"/>
    </linearGradient>
  </defs>
  <g stroke="#5e3f12" stroke-width=".9" stroke-linejoin="round">
    <path d="M12 -4 L-7 -6 Q-15 0 -7 6 L12 4 Z" fill="url(#ng)"/>
    <path d="M12 -4.6 C58 -4 106 -2 141 0 C106 2 58 4 12 4.6 Z" fill="url(#ng)"/>
    <path d="M40 0 L57 -9.5 L76 0 L57 9.5 Z" fill="url(#ng2)"/>
    <path d="M86 0 L95 -4.6 L104 0 L95 4.6 Z" fill="url(#ng2)"/>
    <circle cx="57" cy="0" r="2.6" fill="#fff6e0"/>
  </g>
  <g fill="none" stroke="#a87a33" stroke-width="2.3" stroke-linecap="round">
    <path d="M22 -2 C25 -15 40 -17 45 -9 C48 -4 43 -1.5 40.5 -4.4"/>
    <path d="M22 2 C25 15 40 17 45 9 C48 4 43 1.5 40.5 4.4"/>
  </g>
  <g fill="none" stroke="#f6dea2" stroke-width=".9" stroke-linecap="round">
    <path d="M22.6 -2.6 C26 -14 39.6 -15.6 44 -8.6"/>
    <path d="M22.6 2.6 C26 14 39.6 15.6 44 8.6"/>
  </g>
  <g fill="#fbedc6" stroke="#7d561c" stroke-width=".6"><circle cx="45.5" cy="-9.2" r="2.1"/><circle cx="45.5" cy="9.2" r="2.1"/></g>
</svg>`;

export function createS1(app) {
  const s = scaffold(1, app.stage);
  const { root, cam, board } = s;
  lazyImg(board, 's1');

  // live floor indicators (maroon discs) — one per floor, the current one is lit
  const lit = m.discs.map(([u, v], i) => {
    const d = el('div', 'lit', board, { text: String(i + 1).padStart(2, '0') });
    Object.assign(d.style, {
      position: 'absolute', left: `calc(${u * 100}% - var(--bw) * ${m.discR})`, top: `calc(${v * 100}% - var(--bw) * ${m.discR})`,
      width: `calc(var(--bw) * ${m.discR * 2})`, height: `calc(var(--bw) * ${m.discR * 2})`, borderRadius: '50%',
      background: `radial-gradient(circle at 38% 32%, #b0324a 0%, ${m.maroon} 55%, #4c0313 100%)`,
      boxShadow: `0 0 calc(var(--u) * 10) rgba(255,120,120,.35), inset 0 calc(var(--u) * -2) calc(var(--u) * 3) rgba(0,0,0,.35)`,
      color: '#fbeee0', font: `600 calc(var(--bw) * 0.0205) / 1 var(--serif)`, display: 'flex', alignItems: 'center', justifyContent: 'center',
      letterSpacing: '-.02em', opacity: 0, paddingTop: 'calc(var(--u) * 1)',
    });
    return d;
  });

  // live needle pivoting on the pearl hub
  const nW = 160 / 941, nH = 40 / 941;
  const needle = el('div', 'needle', board, { html: NEEDLE_SVG });
  Object.assign(needle.style, {
    position: 'absolute', left: `calc(${m.hub[0] * 100}% - var(--bw) * ${nW * 0.125})`, top: `calc(${m.hub[1] * 100}% - var(--bw) * ${nH / 2})`,
    width: `calc(var(--bw) * ${nW})`, height: `calc(var(--bw) * ${nH})`, transformOrigin: '12.5% 50%',
    filter: 'drop-shadow(0 calc(var(--u) * 3) calc(var(--u) * 3) rgba(60,38,10,.55))',
  });
  needle.querySelector('svg').style.cssText = 'width:100%;height:100%;display:block;overflow:visible';
  // the pearl hub sits on top of the needle
  let hubCap, buttons = [];
  const crops = () => {
    const src = url('s1');
    hubCap = artCrop(board, src, m.hub[0], m.hub[1], 17.5 / 941, ASPECT);
    hubCap.style.boxShadow = '0 0 calc(var(--u) * 3) rgba(80,50,20,.25)';
    buttons = m.buttons.map(([u, v]) => {
      const b = artCrop(board, src, u, v, 52 / 941, ASPECT);
      b.classList.add('pbtn');
      el('i', 'abs', b, { style: { inset: 0, borderRadius: '50%', boxShadow: 'inset 0 calc(var(--u)*6) calc(var(--u)*18) rgba(90,55,25,.55)', opacity: 0 } });
      el('i', 'abs', b, { style: { inset: 0, borderRadius: '50%', background: 'radial-gradient(circle at 50% 45%, rgba(255,236,190,.95), rgba(255,200,120,.35) 55%, transparent 75%)', mixBlendMode: 'screen', opacity: 0 } });
      return b;
    });
  };

  const rings = m.buttons.map(([u, v]) => {
    const r = el('div', 'ring', board);
    Object.assign(r.style, { left: u * 100 + '%', top: v * 100 + '%', width: `calc(var(--bw) * ${150 / 941})`, height: `calc(var(--bw) * ${150 / 941})` });
    return r;
  });

  sheen(board, [250 / 941, 140 / 1671, 695 / 941, 1500 / 1671], { d: 6.5, dl: 0.6, opacity: 0.55, radius: '40% 40% 2% 2% / 12% 12% 1% 1%' });
  twinkles(board, [[0.506, 0.191, 26], [0.506, 0.057, 24], [0.47, 0.36, 18], [0.545, 0.765, 18], [0.42, 0.93, 16], [0.62, 0.94, 16], [0.75, 0.6, 14], [0.06, 0.2, 14], [0.92, 0.17, 14], [0.335, 0.56, 12]]);
  if (app.debug) onion(board, 'o1');

  const tip = hint(config.text.s1.hint);
  let state = 'idle';
  let floor = 2;

  function setFloor(f) {
    floor = f;
    gsap.set(needle, { rotation: angles[f - 1] });
    lit.forEach((d, i) => gsap.set(d, { opacity: i === f - 1 ? 1 : 0 }));
  }

  const scene = {
    id: 1, root, rig: s.rig, cam, board, backdrop: 's1',
    async prepare() { if (!buttons.length) crops(); },
    reset() {
      state = 'idle';
      gsap.killTweensOf([cam, board, needle, ...lit, ...rings]);
      gsap.set(s.rig, { x: 0, y: 0, opacity: 1, clearProps: 'filter' });
      gsap.set(cam, { scale: 1.08, x: 0, y: 0 });
      setFloor(2);
      buttons.forEach((b) => { gsap.set(b, { scale: 1 }); gsap.set(b.children, { opacity: 0 }); });
      gsap.set(rings, { opacity: 0 });
      tip.set(0);
    },
    /** intro: blur into focus, sheen, then invite the tap */
    enter({ fromReplay } = {}) {
      root.classList.add('on');
      state = 'intro';
      const tl = gsap.timeline({ onComplete: () => { state = 'ready'; } });
      if (reduced()) {
        tl.fromTo(board, { opacity: 0 }, { opacity: 1, duration: 0.8 });
      } else {
        tl.fromTo(board, { filter: 'blur(10px)', opacity: fromReplay ? 0 : 1 }, { filter: 'blur(0px)', opacity: 1, duration: config.timings.introBlur, ease: 'power2.out', clearProps: 'filter' }, 0);
        tl.fromTo(cam, { scale: 1.12 }, { scale: 1.08, duration: config.timings.introBlur + 0.4, ease: 'power2.out' }, 0);
      }
      tl.add(() => { if (state !== 'intro') return; gsap.to(rings, { opacity: 1, duration: 0.8 }); tip.show(); state = 'ready'; }, reduced() ? 0.6 : 1.3);
      return tl;
    },
    onTap(e) {
      if (state !== 'ready' && state !== 'intro') return;
      // either pearl button (generous hit area) — or anywhere on the panel for accessibility
      const r = root.getBoundingClientRect();
      const hit = buttons.findIndex((b) => {
        const bb = b.getBoundingClientRect();
        const cx = bb.left + bb.width / 2 - r.left, cy = bb.top + bb.height / 2 - r.top;
        return Math.hypot(e.x - cx, e.y - cy) < bb.width * 0.9;
      });
      call(hit < 0 ? 0 : hit);
    },
    activate() { if (state === 'ready' || state === 'intro') call(0); },
    showBack() { scene.reset(); scene.enter(); },
    leave() { tip.set(0); },
    isNext: () => false,
    isPrev: () => false,
  };

  function call(i) {
    state = 'calling';
    tip.set(0);
    app.busy = true;
    audio.unlock();
    audio.play('click');
    tip.hide();
    gsap.to(rings, { opacity: 0, duration: 0.3 });
    const b = buttons[i];
    const [shade, warm] = b.children;
    gsap.timeline()
      .to(b, { scale: 0.94, duration: 0.09, ease: 'power2.in' })
      .to(shade, { opacity: 1, duration: 0.09 }, 0)
      .to(warm, { opacity: 1, duration: 0.25 }, 0.05)
      .to(b, { scale: 1, duration: 0.35, ease: 'back.out(3)' }, 0.18)
      .to(shade, { opacity: 0, duration: 0.3 }, 0.2);

    const step = config.timings.floorStep;
    const tl = gsap.timeline({ delay: 0.35 });
    audio.humStart(0);
    audio.humTo(0.55, 500);
    for (let f = floor + 1; f <= DEST; f++) {
      const at = (f - floor - 1) * step;
      tl.to(needle, { rotation: angles[f - 1], duration: step * 0.92, ease: reduced() ? 'none' : 'back.out(2.6)' }, at);
      tl.call(() => {
        audio.play('tick');
        gsap.to(lit[f - 2], { opacity: 0, duration: 0.18 });
        gsap.fromTo(lit[f - 1], { opacity: 0, scale: 1.25 }, { opacity: 1, scale: 1, duration: 0.22, ease: 'power2.out' });
      }, null, at + step * 0.35);
    }
    const travel = Math.max(step, (DEST - floor) * step);
    if (!reduced()) tl.to(cam, { scale: 1.0, duration: travel + 0.4, ease: 'sine.inOut' }, 0);
    tl.call(() => { audio.humTo(0, 350); audio.humStop(400); audio.play('ding'); gsap.to(warm, { opacity: 0, duration: 1.2, delay: 0.4 }); }, null, travel + 0.05);
    tl.call(() => { floor = DEST; app.ride(); }, null, travel + 0.3);
  }

  scene.reset();
  return scene;
}
