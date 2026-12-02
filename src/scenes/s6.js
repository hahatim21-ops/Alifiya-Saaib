import { gsap } from 'gsap';
import config from '../config.js';
import { M } from '../core/assets.js';
import { L, onLayout } from '../core/layout.js';
import * as audio from '../core/audio.js';
import { reduced } from '../core/textfx.js';
import { scaffold, lazyImg, el, hint } from './common.js';

// Curtain scene. The landscape curtain artwork is shown whole (never cropped), fitted to the frame's
// width; the space above and below is a soft fabric-tone fill made from the same artwork. Two pearl
// strings (pearls, pearl-flower clusters and pearl drops, like the reference) hang down the centre
// seam on a verlet rope. Pull them down (or tap) and the curtain parts to reveal the date.
const ASPECT = (M.s6 && M.s6.aspect) || 1671 / 941;

export function createS6(app) {
  const s = scaffold(6, app.stage);
  const { root } = s;
  s.cam.style.overflow = 'visible';

  // fabric-tone fill (blurred, darkened copy of the curtain) above and below the artwork
  const fill = el('div', 'abs', s.cam, { style: { inset: '-3% 0', overflow: 'hidden', background: '#e9cfc0' } });
  const fillImg = lazyImg(fill, 's6', 'abs', 0.35);
  Object.assign(fillImg.style, { inset: '-10%', width: '120%', height: '120%', objectFit: 'cover', filter: 'blur(9px) saturate(1.05) brightness(.97)', opacity: 0.85 });
  el('div', 'abs', fill, { style: { inset: 0, background: 'radial-gradient(120% 60% at 50% 50%, rgba(255,240,228,.15), rgba(120,70,55,.18) 100%)' } });

  // the curtain itself, whole, split at its centre seam into two drapes that part
  const strip = el('div', 'abs', s.cam, { style: { left: 0, width: '100%' } });
  const halves = [0, 1].map((i) => {
    const h = el('div', 'abs', strip, { style: { top: 0, height: '100%', width: '50%', left: i ? '50%' : '0', overflow: 'hidden', transformOrigin: i ? '100% 50%' : '0% 50%' } });
    const img = lazyImg(h, 's6', 'abs');
    Object.assign(img.style, { top: 0, height: '100%', width: '200%', left: i ? '-100%' : '0' });
    return h;
  });
  const hemShadow = el('div', 'abs', strip, { style: { left: 0, right: 0, top: '100%', height: '18px', background: 'linear-gradient(180deg, rgba(80,40,30,.28), rgba(80,40,30,0))', pointerEvents: 'none' } });
  const capShadow = el('div', 'abs', strip, { style: { left: 0, right: 0, bottom: '100%', height: '14px', background: 'linear-gradient(0deg, rgba(80,40,30,.22), rgba(80,40,30,0))', pointerEvents: 'none' } });
  const drapes = [...halves, hemShadow, capShadow];

  const cv = el('canvas', 'abs', s.overlay, { style: { inset: 0, width: '100%', height: '100%' } });
  const ctx = cv.getContext('2d');
  const tip = hint(config.text.s6.hint, 'down');

  let stripTop = 0, stripH = 0;
  function sizeStrip() {
    stripH = L.fw / ASPECT;
    stripTop = Math.round((L.fh - stripH) / 2);
    Object.assign(strip.style, { top: stripTop + 'px', height: stripH + 'px' });
  }

  // ── two verlet ropes
  const N = 22;
  let ropes = [], seg = 10, k = 1, grab = null, held = false, alpha = 1, raf = 0, pinY = -6;
  function initRopes() {
    k = Math.min(2, L.dpr);
    cv.width = Math.round(L.fw * k); cv.height = Math.round(L.fh * k);
    const len = Math.max(L.fh * 0.36, stripTop + stripH * 0.62);
    seg = len / (N - 1);
    const gap = Math.max(9, L.fw * 0.03);
    ropes = [-1, 1].map((side) => {
      const ax = L.fw / 2 + side * gap;
      return { ax, pts: Array.from({ length: N }, (_, i) => ({ x: ax, y: pinY + i * seg, px: ax, py: pinY + i * seg })) };
    });
  }
  const ends = () => ropes.map((r) => r.pts[N - 1]);
  function step(dt) {
    const g = 1700;
    for (const r of ropes) {
      const pts = r.pts;
      for (let i = 1; i < N; i++) {
        const p = pts[i];
        if (i === N - 1 && grab) continue;
        const vx = (p.x - p.px) * 0.985, vy = (p.y - p.py) * 0.985;
        p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + g * dt * dt;
      }
      if (grab) { const t = pts[N - 1]; t.px = t.x; t.py = t.y; t.x = r.ax + grab.dx; t.y = grab.y; }
      const stretch = grab ? 1 + Math.min(0.3, Math.max(0, (grab.y - pinY) / (seg * (N - 1)) - 1) * 0.7) : 1;
      for (let it = 0; it < 14; it++) {
        pts[0].x = r.ax; pts[0].y = pinY;
        for (let i = 0; i < N - 1; i++) {
          const a = pts[i], b = pts[i + 1];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
          const diff = (d - seg * stretch) / d;
          const wa = i === 0 ? 0 : 0.5, wb = (i + 1 === N - 1 && grab) ? 0 : 0.5;
          const sum = wa + wb || 1;
          a.x += dx * diff * (wa / sum); a.y += dy * diff * (wa / sum);
          b.x -= dx * diff * (wb / sum); b.y -= dy * diff * (wb / sum);
        }
      }
    }
  }
  function pearl(x, y, r, a) {
    const g = ctx.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.08, x, y, r);
    g.addColorStop(0, `rgba(255,253,247,${a})`); g.addColorStop(0.45, `rgba(246,233,214,${a})`); g.addColorStop(0.82, `rgba(221,196,168,${a})`); g.addColorStop(1, `rgba(186,152,122,${a})`);
    ctx.fillStyle = `rgba(80,45,25,${0.2 * a})`;
    ctx.beginPath(); ctx.arc(x + r * 0.18, y + r * 0.28, r, 0, 6.283); ctx.fill();
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  }
  function flower(x, y, r, a) {
    for (let i = 0; i < 6; i++) { const t = (i / 6) * 6.283 + 0.26; pearl(x + Math.cos(t) * r * 1.55, y + Math.sin(t) * r * 1.55, r * 0.78, a); }
    pearl(x, y, r * 1.05, a);
  }
  function render() {
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, L.fw, L.fh);
    if (alpha <= 0 || !ropes.length) return;
    const base = Math.max(3.4, L.fw * 0.0115);
    for (const r of ropes) {
      const pts = r.pts;
      ctx.strokeStyle = `rgba(200,170,120,${0.6 * alpha})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (const p of pts) ctx.lineTo(p.x, p.y); ctx.stroke();
      // walk the rope at a fixed spacing and thread pearls, with a pearl flower every few pearls
      let acc = 0, idx = 0;
      const spacing = base * 2.05;
      for (let i = 0; i < N - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const L2 = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        while (acc <= L2) {
          const t = acc / L2, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
          if (idx % 9 === 6) { flower(x, y, base * 0.95, alpha); acc += spacing * 1.9; }
          else { pearl(x, y, base * (idx % 2 ? 0.82 : 1), alpha); acc += spacing * (idx % 2 ? 0.9 : 1.05); }
          idx++;
        }
        acc -= L2;
      }
      // pearl drop: a flower and three graduated pearls
      const e = pts[N - 1], p = pts[N - 2];
      const ang = Math.atan2(e.y - p.y, e.x - p.x), ux = Math.cos(ang), uy = Math.sin(ang);
      flower(e.x, e.y, base * 1.05, alpha);
      pearl(e.x + ux * base * 3.0, e.y + uy * base * 3.0, base * 1.15, alpha);
      pearl(e.x + ux * base * 5.3, e.y + uy * base * 5.3, base * 1.4, alpha);
      pearl(e.x + ux * base * 8.1, e.y + uy * base * 8.1, base * 1.7, alpha);
    }
  }
  let last = 0, running = false;
  function loop(now) {
    if (!running) return;
    const dt = Math.min(1 / 30, (now - last) / 1000 || 1 / 60); last = now;
    step(dt); render();
    raf = requestAnimationFrame(loop);
  }
  const start = () => { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop); };
  const stop = () => { running = false; cancelAnimationFrame(raf); };
  onLayout(() => { sizeStrip(); if (root.classList.contains('on')) initRopes(); });

  let nudger = null;
  const nudge = () => { if (!grab && state === 'ready') ends().forEach((t, i) => { t.py -= L.fh * 0.012; t.px += (i ? 1 : -1) * 2.5; }); };

  let state = 'idle';
  const scene = {
    id: 6, root, rig: s.rig, cam: s.cam, backdrop: 's6', tip,
    reset() {
      state = 'idle'; stop(); nudger && nudger.kill();
      gsap.killTweensOf([...drapes, fill, s.rig]);
      gsap.set(s.rig, { x: 0, y: 0, opacity: 1 });
      gsap.set(drapes, { x: 0, scaleX: 1, skewY: 0, opacity: 1 });
      gsap.set(fill, { opacity: 1 });
      sizeStrip(); pinY = -6; initRopes(); alpha = 1; grab = null; held = false;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
      tip.set(0);
    },
    enter() {
      root.classList.add('on');
      sizeStrip(); pinY = -6; initRopes();
      // the strings drop in from the top (lower the pins so the chains stay straight, never folded)
      const lift = L.fh * 0.42;
      ropes.forEach((r) => r.pts.forEach((p, i) => { p.y -= lift; p.py = p.y; p.x += (i % 2 ? 0.4 : -0.4); p.px = p.x; }));
      const pin = { y: -6 - lift };
      pinY = pin.y;
      gsap.to(pin, { y: -6, duration: 1.1, ease: 'power2.out', onUpdate: () => { pinY = pin.y; } });
      start();
      state = 'ready';
      tip.show(0.6);
      nudger = gsap.delayedCall(3, function rep() { nudge(); nudger = gsap.delayedCall(3, rep); });
    },
    showBack() { scene.reset(); scene.enter(); },
    leave() { stop(); nudger && nudger.kill(); tip.set(0); },
    isNext: () => false,
    isPrev: (d) => state === 'ready' && d === 'down' && !held, // wheel up / ArrowUp (touch drags are pulls)
    onSwipe(d) { if (state === 'ready' && d === 'up') { autoPull(); return true; } return false; },
    activate() { if (state === 'ready') autoPull(); },
    onTap() { if (state === 'ready') autoPull(); },
    tasselPos: () => { const t = ends()[0]; return { x: t.x, y: t.y + 10, state }; },
    // any drag on the curtain pulls the strings
    drag: {
      start() { if (state !== 'ready') return false; held = true; const t = ends()[0]; grab = { dx: 0, y: t.y, y0: t.y }; tip.hide(); return true; },
      cancel() { grab = null; held = false; },
      move(dx, dy) { if (!grab) return; const d = Math.max(0, dy); grab.dx = dx * 0.15; grab.y = grab.y0 + d / (1 + d / (L.fh * 0.6)); },
      end(dx, dy) {
        if (!grab) return;
        held = false;
        const pulled = Math.max(0, dy) > L.fh * 0.25;
        grab = null;
        if (!pulled && dy < -L.fh * 0.12 && Math.abs(dy) > Math.abs(dx)) { tip.show(0.6); app.back(); return; }
        if (pulled) open();
        else { audio.play('clink', { volume: 0.5 }); tip.show(1.2); }
      },
    },
  };

  function autoPull() {
    if (state !== 'ready') return;
    state = 'pulling';
    tip.hide();
    const t = ends()[0];
    grab = { dx: 0, y: t.y };
    gsap.to(grab, { y: t.y + L.fh * 0.18, duration: 0.45, ease: 'power2.inOut', onComplete: () => { grab = null; state = 'ready'; open(); } });
  }

  function open() {
    if (state === 'opening') return;
    state = 'opening';
    app.busy = true;
    nudger && nudger.kill();
    audio.play('swoosh');
    audio.play('clink', { volume: 0.6 });
    ropes.forEach((r) => r.pts.forEach((p, i) => { p.py += (i / N) * 30; p.px += (Math.random() - 0.5) * 20; }));
    const d = config.timings.curtainOpen;
    const tl = gsap.timeline();
    if (reduced()) {
      tl.to([...drapes, fill], { opacity: 0, duration: 0.8 });
    } else {
      tl.to(halves[0], { x: -L.fw * 0.52, scaleX: 0.82, duration: d, ease: 'power3.inOut' }, 0);
      tl.to(halves[1], { x: L.fw * 0.52, scaleX: 0.82, duration: d, ease: 'power3.inOut' }, 0);
      tl.to(halves[0], { keyframes: [{ skewY: 1.4, duration: d * 0.3 }, { skewY: -0.8, duration: d * 0.3 }, { skewY: 0, duration: d * 0.4 }], ease: 'sine.inOut' }, 0);
      tl.to(halves[1], { keyframes: [{ skewY: -1.4, duration: d * 0.3 }, { skewY: 0.8, duration: d * 0.3 }, { skewY: 0, duration: d * 0.4 }], ease: 'sine.inOut' }, 0);
      tl.to([hemShadow, capShadow], { opacity: 0, duration: d * 0.4 }, 0);
      tl.to(fill, { opacity: 0, duration: d * 0.7, ease: 'sine.inOut' }, d * 0.15);
    }
    tl.to({ a: 1 }, { a: 0, duration: 0.8, onUpdate() { alpha = this.targets()[0].a; pinY -= 4; } }, d * 0.3);
    app.curtainOpening(tl, d);
  }

  scene.reset();
  return scene;
}
