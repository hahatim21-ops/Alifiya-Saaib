import { gsap } from 'gsap';
import config from '../config.js';
import { L, onLayout } from '../core/layout.js';
import { twinkles, flames } from '../core/ambient.js';
import * as fx from '../core/textfx.js';
import { scaffold, lazyImg, el, hint, onion, setScript, fitText } from './common.js';

const t5 = config.text.s5;
const GUTTER = 14;

/** Shrink a nowrap line's font until it fits maxW (never below minPx; below that it may wrap). */
function fit(elm, basePx, maxW, minPx = 9.5) {
  elm.style.whiteSpace = 'nowrap';
  elm.style.fontSize = basePx + 'px';
  const w = elm.scrollWidth;
  let size = basePx;
  if (w > maxW) size = Math.max(minPx, basePx * (maxW / w) * 0.985);
  elm.style.fontSize = size + 'px';
  if (elm.scrollWidth > maxW + 1) { elm.style.whiteSpace = 'normal'; elm.style.textWrap = 'balance'; }
  return size;
}

export function createS5(app) {
  const s = scaffold(5, app.stage);
  const { root, cam, board } = s;
  lazyImg(board, 's5');
  twinkles(board, [[0.53, 0.12, 22], [0.6, 0.19, 18], [0.66, 0.13, 20], [0.75, 0.17, 16], [0.82, 0.2, 18], [0.86, 0.24, 14], [0.08, 0.06, 14], [0.46, 0.05, 14], [0.6, 0.02, 12]]);
  flames(board, [[0.493, 0.668, 46], [0.558, 0.656, 52], [0.912, 0.57, 40], [0.955, 0.58, 40]]);
  if (app.debug) onion(board, 'o5');

  // ── live text, laid out against the visible frame
  const box = el('div', 'abs s5text', s.overlay, { style: { left: 0, top: 0, width: '100%', height: '100%' } });
  const caps = (text, color, weight = 700, track = '.1em') => el('div', 'caps line abs', box, { text, style: { color, fontWeight: weight, letterSpacing: track, textAlign: 'center' } });
  const blessing = t5.blessing.map((t) => caps(t, 'var(--plum)'));
  const grand = t5.grandmothers.map((t) => caps(t, 'var(--plum)'));
  const invite = t5.invite.map((t) => caps(t, 'var(--deep)', 600, '.13em'));
  const groom = el('div', 'script abs', box, { text: t5.groom, style: { color: 'var(--rose)' } });
  const groomP = el('div', 'caps abs', box, { text: t5.groomParents, style: { color: 'var(--warm)', textAlign: 'center' } });
  const amp = el('div', 'script amp abs', box, { text: t5.amp, style: { color: 'var(--rose)', fontSize: '' } });
  const bride = el('div', 'script abs', box, { text: t5.bride, style: { color: 'var(--rose)' } });
  const brideP = el('div', 'caps abs', box, { text: t5.brideParents, style: { color: 'var(--warm)', textAlign: 'center' } });
  const heart = el('div', 'abs', box, { html: `<svg viewBox="0 0 200 52" style="width:100%;height:100%;overflow:visible" fill="none" stroke="#7a3552" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
    <path d="M100 38 C80 48 44 50 18 38 C10 34 12 28 19 30"/>
    <path d="M100 38 C91 30 83 24 85 16 C87 9 96 9 100 17 C104 9 113 9 115 16 C117 24 109 30 100 38"/>
    <path d="M100 38 C122 47 156 48 180 39 C189 35 189 29 182 30"/></svg>` });
  const wm = el('div', 'abs', box, { text: config.text.watermark, style: { font: '600 10px/1 var(--serif)', letterSpacing: '.12em', color: 'var(--warm)' } });
  const all = [...blessing, ...grand, ...invite, groom, groomP, amp, bride, brideP, heart, wm];

  // positions follow the original layout (board v), pushed down if anything would overlap
  function layout() {
    const fw = L.fw, u = L.u, avail = fw - 2 * GUTTER;
    const Y = (v) => L.by + v * L.bh;
    const X = (x) => L.bx + x * L.bw;
    const place = (elm, cx, top) => { elm.style.left = Math.round(cx - elm.offsetWidth / 2) + 'px'; elm.style.top = Math.round(top) + 'px'; };
    let y = Y(0.198);
    // sizes calibrated to the widths of the original artwork's lines (board px at 1080 wide)
    blessing[0].style.maxWidth = '';
    const ref = fitText(blessing[0], 850 * u);
    // one size per block; a line that would need to shrink by more than 15% wraps instead (as the original does)
    const capsBlock = (lines, size, gap, minPx) => {
      const needs = lines.map((l) => { l.style.maxWidth = ''; l.style.whiteSpace = 'nowrap'; l.style.fontSize = size + 'px'; return size * Math.min(1, avail / l.scrollWidth); });
      const fitting = needs.filter((n) => n >= size * 0.85);
      const bs = Math.max(minPx, fitting.length ? Math.min(...fitting) : size);
      lines.forEach((l) => {
        l.style.fontSize = bs + 'px'; l.style.maxWidth = avail + 'px';
        if (l.scrollWidth > avail + 1) { l.style.whiteSpace = 'normal'; l.style.textWrap = 'balance'; }
        place(l, fw / 2, y); y += l.offsetHeight + gap * u;
      });
    };
    capsBlock([blessing[0]], ref, 22, 9.5);
    capsBlock([blessing[1]], ref * 0.91, 40, 9);
    y = Math.max(y, Y(0.278));
    capsBlock(grand, ref * 0.92, 14, 9);
    y = Math.max(y + 22 * u, Y(0.367));
    capsBlock(invite, ref * 1.0, 16, 9.5);
    // names block
    const top = Math.max(y + 30 * u, Y(0.475));
    const nameSize = Math.min(fitText(groom, 375 * u, avail * 0.62), fitText(bride, 405 * u, avail * 0.62));
    [groom, bride].forEach((n) => { n.style.fontSize = nameSize + 'px'; });
    amp.style.fontSize = nameSize * 0.92 + 'px';
    const pW = Math.min(avail * 0.56, 330 * u + 60);
    [groomP, brideP].forEach((p) => { p.style.width = pW + 'px'; p.style.whiteSpace = 'normal'; p.style.textWrap = 'balance'; p.style.fontSize = Math.max(9, Math.min(ref * 0.78, avail / 22)) + 'px'; p.style.letterSpacing = '.08em'; p.style.lineHeight = '1.3'; });
    const clampX = (cx, w) => Math.min(fw - GUTTER - w / 2, Math.max(GUTTER + w / 2, cx));
    const gw = groom.offsetWidth, bw = bride.offsetWidth;
    const gx = clampX(X(0.255), Math.max(gw, pW));
    place(groom, gx, top);
    place(groomP, clampX(X(0.255), pW), top + groom.offsetHeight * 0.86);
    const ampTop = Math.max(groomP.offsetTop + groomP.offsetHeight - amp.offsetHeight * 0.3, Y(0.548));
    place(amp, clampX(X(0.495), amp.offsetWidth), ampTop);
    const bTop = Math.max(ampTop + amp.offsetHeight * 0.78, Y(0.6));
    const bx = clampX(X(0.745), Math.max(bw, pW));
    place(bride, bx, bTop);
    place(brideP, clampX(X(0.745), pW), bTop + bride.offsetHeight * 0.88);
    const hw = Math.min(180 * u, avail * 0.45);
    heart.style.width = hw + 'px'; heart.style.height = hw * 0.26 + 'px';
    place(heart, X(0.497), Math.max(brideP.offsetTop + brideP.offsetHeight + 10 * u, Y(0.773)));
    wm.style.fontSize = Math.max(9, 25 * u) + 'px';
    wm.style.left = ''; wm.style.right = `calc(var(--sar) + ${Math.max(GUTTER, fw - X(0.905))}px)`;
    wm.style.top = Math.min(Y(0.968), L.fh - 22 - 30) + 'px';
  }
  onLayout(() => root.classList.contains('on') && layout());

  const tip = hint(t5.hint, 'down');
  let state = 'idle', kb = null;

  const scene = {
    id: 5, root, rig: s.rig, cam, board, backdrop: 's5', tip,
    reset() {
      state = 'idle';
      kb && kb.kill();
      gsap.killTweensOf([cam, s.rig, ...all]);
      gsap.set(s.rig, { x: 0, y: 0, opacity: 1, filter: 'none' });
      gsap.set(cam, { scale: 1, x: 0, y: 0, transformOrigin: '50% 45%' });
      gsap.set(all, { opacity: 0 });
      tip.set(0);
    },
    kenBurns() { kb && kb.kill(); if (!fx.reduced()) kb = gsap.to(cam, { scale: 1.04, duration: 20, ease: 'sine.inOut', yoyo: true, repeat: -1 }); },
    enter() {
      root.classList.add('on');
      layout();
      scene.kenBurns();
      state = 'revealing';
      const heartPaths = [...heart.querySelectorAll('path')];
      gsap.set(heartPaths, { opacity: 0 });
      const tl = fx.sequence((q) => {
        q.add(fx.caps(blessing, { stagger: 0.35 }), 0.2);
        q.add(fx.caps(grand, { stagger: 0.3 }), 1.1);
        q.add(fx.caps(invite, { stagger: 0.3 }), 2.0);
        q.add(fx.script(groom, { dur: 1.3 }), 2.9);
        q.add(fx.fadeIn(groomP, { dur: 0.7 }), 3.5);
        q.fromTo(amp, { opacity: 0, scale: 0.6, filter: 'blur(6px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.9, ease: 'back.out(2)', clearProps: 'filter' }, 3.9);
        q.add(fx.script(bride, { dur: 1.3 }), 4.4);
        q.add(fx.fadeIn(brideP, { dur: 0.7 }), 5.0);
        q.set(heart, { opacity: 1 }, 5.4);
        q.add(fx.draw(heartPaths, { dur: 1.1 }), 5.4);
        q.to(wm, { opacity: 0.85, duration: 0.8 }, 5.8);
      });
      tl.eventCallback('onComplete', () => { state = 'ready'; tip.show(0.1); });
      return tl;
    },
    settle() {
      scene.reset();
      root.classList.add('on');
      layout();
      gsap.set(all, { opacity: 1, y: 0, scale: 1 });
      root.querySelectorAll('.char').forEach((c) => gsap.set(c, { x: 0 }));
      root.querySelectorAll('.wipe').forEach((w) => { w.classList.add('done'); w.style.setProperty('--p', 1); });
      gsap.set(heart.querySelectorAll('path'), { strokeDashoffset: 0, opacity: 1 });
      scene.kenBurns();
      state = 'ready';
      tip.set(1);
    },
    showBack() { scene.settle(); },
    leave() { kb && kb.kill(); tip.set(0); },
    isNext: (d) => (state === 'ready' || state === 'revealing') && d === 'up',
    isPrev: (d) => (state === 'ready' || state === 'revealing') && d === 'down',
    layout,
  };
  scene.reset();
  return scene;
}
