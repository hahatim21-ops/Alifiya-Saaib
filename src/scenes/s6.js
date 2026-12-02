import { gsap } from 'gsap';
import config from '../config.js';
import { M } from '../core/assets.js';
import { L } from '../core/layout.js';
import * as audio from '../core/audio.js';
import { reduced } from '../core/textfx.js';
import { lazyImg, el, hint } from './common.js';

// The curtain band: one "page" of the scrolling column, exactly the shape of the curtain artwork
// (shown whole, fitted to the width — like the reference). Pull the pearl strings to part the curtain;
// the page then glides straight on down to the date page.

export function createS6(app) {
  const root = el('section', 'scene band', app.stage, { id: 's6', 'aria-label': 'Curtain' });
  root.style.overflow = 'hidden';

  // behind the curtain: the invitation's floor carries on, so the folding slot is invisible
  const stage = el('div', 'abs', root, { style: { inset: 0, overflow: 'hidden', background: '#efe2d3' } });
  const bg = lazyImg(stage, 's5', 'abs');   // the invitation's marble floor, continuing from the page above
  Object.assign(bg.style, { left: 0, width: '100%', height: 'auto' });

  // the curtain: the whole image, split at its centre seam into two drapes
  const halves = [0, 1].map((i) => {
    const h = el('div', 'abs', root, { style: { top: 0, height: '100%', width: '50%', left: i ? '50%' : '0', overflow: 'hidden', transformOrigin: i ? '100% 50%' : '0% 50%' } });
    const img = lazyImg(h, 's6', 'abs');
    Object.assign(img.style, { top: 0, height: '100%', width: '200%', left: i ? '-100%' : '0' });
    return h;
  });
  const seamShade = el('div', 'abs', root, { style: { left: 'calc(50% - 16px)', width: '32px', top: 0, height: '100%', pointerEvents: 'none', background: 'linear-gradient(90deg, rgba(90,50,40,0), rgba(90,50,40,.16) 50%, rgba(90,50,40,0))' } });
  const cv = el('canvas', 'abs', root, { style: { inset: 0, width: '100%', height: '100%', pointerEvents: 'none' } });
  const ctx = cv.getContext('2d');

  const tip = hint(config.text.s6.hint, 'down');
  tip.el.classList.add('dark');

  let W = 0, H = 0, k = 1, state = 'closed';

  // ── layout (called by the column with the band's size)
  function layoutBand(w, h) {
    W = w; H = h;
    Object.assign(bg.style, { top: -(w * 16 / 9) + h + 'px' });
    k = Math.min(2, L.dpr);
    cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    initRopes();
  }

  // ── pearl strings (verlet ropes) hanging from the top of the curtain
  const N = 22;
  let ropes = [], seg = 10, grab = null, alpha = 1, raf = 0, running = false, last = 0;
  function initRopes() {
    if (!W) return;
    seg = (H * 0.8) / (N - 1);
    const gap = Math.max(14, W * 0.058);
    ropes = [-1, 1].map((side) => { const ax = W / 2 + side * gap; return { ax, pts: Array.from({ length: N }, (_, i) => ({ x: ax, y: 2 + i * seg, px: ax, py: 2 + i * seg })) }; });
  }
  const ends = () => ropes.map((r) => r.pts[N - 1]);
  function step(dt) {
    for (const r of ropes) {
      const pts = r.pts;
      for (let i = 1; i < N; i++) {
        const p = pts[i]; if (i === N - 1 && grab) continue;
        const vx = (p.x - p.px) * 0.982, vy = (p.y - p.py) * 0.982;
        p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + 1700 * dt * dt;
      }
      if (grab) { const e = pts[N - 1]; e.px = e.x; e.py = e.y; e.x = r.ax + grab.dx; e.y = grab.y; }
      const stretch = grab ? 1 + Math.min(0.5, Math.max(0, (grab.y - 2) / (seg * (N - 1)) - 1) * 0.8) : 1;
      for (let it = 0; it < 16; it++) {
        pts[0].x = r.ax; pts[0].y = 2;
        for (let i = 0; i < N - 1; i++) {
          const a = pts[i], b = pts[i + 1]; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
          const diff = (d - seg * stretch) / d; const wa = i === 0 ? 0 : 0.5, wb = (i + 1 === N - 1 && grab) ? 0 : 0.5; const sum = wa + wb || 1;
          a.x += dx * diff * (wa / sum); a.y += dy * diff * (wa / sum); b.x -= dx * diff * (wb / sum); b.y -= dy * diff * (wb / sum);
        }
      }
    }
  }
  function pearl(x, y, r, a) {
    ctx.fillStyle = `rgba(70,40,25,${0.22 * a})`; ctx.beginPath(); ctx.ellipse(x + r * 0.15, y + r * 0.32, r * 0.98, r * 0.92, 0, 0, 6.283); ctx.fill();
    const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.36, r * 0.05, x, y, r);
    g.addColorStop(0, `rgba(255,252,246,${a})`); g.addColorStop(0.38, `rgba(247,232,214,${a})`); g.addColorStop(0.78, `rgba(226,196,166,${a})`); g.addColorStop(1, `rgba(178,138,104,${a})`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${0.85 * a})`; ctx.beginPath(); ctx.ellipse(x - r * 0.36, y - r * 0.4, r * 0.2, r * 0.13, -0.6, 0, 6.283); ctx.fill();
  }
  function bead(x, y, r, ang, a) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    const g = ctx.createLinearGradient(-r, 0, r, 0); g.addColorStop(0, `rgba(140,98,40,${a})`); g.addColorStop(0.45, `rgba(246,218,150,${a})`); g.addColorStop(1, `rgba(150,105,45,${a})`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.6, 0, 0, 6.283); ctx.fill(); ctx.restore();
  }
  function flower(x, y, r, a) {
    for (let i = 0; i < 4; i++) { const tt = (i / 4) * 6.283 + 0.785; pearl(x + Math.cos(tt) * r * 1.05, y + Math.sin(tt) * r * 1.05, r * 0.78, a); }
    pearl(x, y, r * 0.72, a); bead(x, y, r * 0.3, 0, a);
  }
  const PATTERN = [0.75, 'g', 1.15, 'g', 0.75, 'g', 0.75, 'g', 'F', 'g', 0.75, 'g', 1.3, 'g', 0.75, 'g', 0.95, 'g', 'F', 'g'];
  function render() {
    ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, W, H);
    if (alpha <= 0 || !ropes.length) return;
    const r0 = Math.max(4, Math.min(H * 0.036, 10));
    const sizeOf = (it) => (it === 'g' ? r0 * 0.34 : it === 'F' ? r0 * 1.75 : r0 * it);
    for (const rp of ropes) {
      const pts = rp.pts;
      ctx.strokeStyle = `rgba(214,182,128,${0.7 * alpha})`; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (const p of pts) ctx.lineTo(p.x, p.y); ctx.stroke();
      const cum = [0]; for (let i = 1; i < N; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      const total = cum[N - 1] - r0 * 1.2;
      let j = 1, pos = sizeOf(PATTERN[0]);
      for (let idx = 0; pos < total; idx++) {
        while (j < N - 1 && cum[j] < pos) j++;
        const a = pts[j - 1], b = pts[j], tt = (pos - cum[j - 1]) / ((cum[j] - cum[j - 1]) || 1);
        const x = a.x + (b.x - a.x) * tt, y = a.y + (b.y - a.y) * tt, ang = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
        const it = PATTERN[idx % PATTERN.length];
        if (it === 'g') bead(x, y, r0 * 0.34, ang, alpha); else if (it === 'F') flower(x, y, r0 * 0.95, alpha); else pearl(x, y, r0 * it, alpha);
        pos += sizeOf(it) + sizeOf(PATTERN[(idx + 1) % PATTERN.length]);
      }
      const e = pts[N - 1], p = pts[N - 2]; const ang = Math.atan2(e.y - p.y, e.x - p.x), ux = Math.cos(ang), uy = Math.sin(ang);
      flower(e.x, e.y, r0, alpha); bead(e.x + ux * r0 * 2.3, e.y + uy * r0 * 2.3, r0 * 0.45, ang + Math.PI / 2, alpha); pearl(e.x + ux * r0 * 3.9, e.y + uy * r0 * 3.9, r0 * 1.5, alpha);
    }
  }
  function loop(now) {
    if (!running) return;
    const dt = Math.min(1 / 30, (now - last) / 1000 || 1 / 60); last = now;
    step(dt); render();
    raf = requestAnimationFrame(loop);
  }
  const start = () => { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop); };
  const stop = () => { running = false; cancelAnimationFrame(raf); };

  // ── opening the curtain
  function open() {
    if (state !== 'closed') return;
    state = 'opening';
    tip.hide();
    audio.play('swoosh'); audio.play('clink', { volume: 0.6 });
    ropes.forEach((r) => r.pts.forEach((p, i) => { p.py += (i / N) * 24; p.px += (Math.random() - 0.5) * 16; }));
    const d = config.timings.curtainOpen;
    const tl = gsap.timeline({ onComplete: () => { state = 'open'; stop(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); scene.onOpened && scene.onOpened(); } });
    if (reduced()) tl.to([...halves, seamShade], { opacity: 0, duration: 0.8 });
    else {
      tl.to(halves[0], { x: -W * 0.56, scaleX: 0.75, opacity: 0, duration: d, ease: 'power3.inOut' }, 0);
      tl.to(halves[1], { x: W * 0.56, scaleX: 0.75, opacity: 0, duration: d, ease: 'power3.inOut' }, 0);
      tl.to(halves[0], { keyframes: [{ skewY: 1.4, duration: d * 0.3 }, { skewY: -0.8, duration: d * 0.3 }, { skewY: 0, duration: d * 0.4 }] }, 0);
      tl.to(halves[1], { keyframes: [{ skewY: -1.4, duration: d * 0.3 }, { skewY: 0.8, duration: d * 0.3 }, { skewY: 0, duration: d * 0.4 }] }, 0);
      tl.to(seamShade, { opacity: 0, duration: d * 0.3 }, 0);
    }
    tl.to({ a: 1 }, { a: 0, duration: 0.7, onUpdate() { alpha = this.targets()[0].a; } }, d * 0.25);
  }
  function autoPull() {
    if (state !== 'closed' || !ropes.length) return;
    const e = ends()[0]; grab = { dx: 0, y: e.y };
    gsap.to(grab, { y: e.y + H * 0.35, duration: 0.4, ease: 'power2.inOut', onComplete: () => { grab = null; open(); } });
  }

  // gestures routed from the column: pulling the strings
  let gmode = null;
  const local = (e) => { const r = root.getBoundingClientRect(), f = document.getElementById('frame').getBoundingClientRect(); return { x: e.x + f.left - r.left, y: e.y + f.top - r.top, cx: e.x + f.left, cy: e.y + f.top }; };
  const scene = {
    id: 6, root, rig: root, cam: root, backdrop: 's6', tip,
    layoutBand,
    get state() { return state; },
    claim(e) {
      const p = local(e);
      if (p.y < 0 || p.y > H) return null;
      if (state === 'closed' && Math.abs(p.x - W / 2) < W * 0.24) { gmode = 'pull'; const en = ends()[0]; grab = { dx: 0, y: en.y, y0: en.y }; tip.hide(); return 'pull'; }
      return null;
    },
    gesture: {
      move(dx, dy, e) {
        if (gmode === 'pull' && grab) { const d = Math.max(0, dy); grab.dx = dx * 0.15; grab.y = grab.y0 + d / (1 + d / (H * 1.2)); }
      },
      end(dx, dy) {
        if (gmode === 'pull') {
          grab = null;
          if (Math.max(0, dy) > Math.max(60, H * 0.32) || Math.hypot(dx, dy) < 10) open();
          else { audio.play('clink', { volume: 0.5 }); tip.show(0.6); }
        }
        gmode = null;
      },
    },
    tapAt(x, y) {
      const r = root.getBoundingClientRect(), f = document.getElementById('frame').getBoundingClientRect();
      const ly = y + f.top - r.top;
      if (ly < 0 || ly > H) return;
      if (state === 'closed') autoPull();
    },
    activate() { if (state === 'closed') autoPull(); },
    tasselPos() { const r = root.getBoundingClientRect(), f = document.getElementById('frame').getBoundingClientRect(); const e = ends()[0] || { x: W / 2, y: H / 2 }; return { x: r.left - f.left + e.x, y: r.top - f.top + e.y + 10, state }; },
    setVisible(v) { if (v && state === 'closed') start(); else if (!v) stop(); },
    reset() {
      state = 'closed'; stop(); grab = null; alpha = 1;
      gsap.killTweensOf([...halves, seamShade]);
      gsap.set(halves, { x: 0, scaleX: 1, skewY: 0, opacity: 1 }); gsap.set(seamShade, { opacity: 1 });
      if (W) initRopes();
      tip.set(0);
    },
    settle() { // curtain already open (going back to this point)
      scene.reset();
      gsap.set(halves, { opacity: 0 }); gsap.set(seamShade, { opacity: 0 });
      state = 'open'; alpha = 0;
    },
    enter() {},
    leave() { stop(); tip.set(0); },
    showBack() {},
    isNext: () => false, isPrev: () => false,
  };
  return scene;
}
