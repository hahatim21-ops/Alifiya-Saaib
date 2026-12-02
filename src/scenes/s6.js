import { gsap } from 'gsap';
import config from '../config.js';
import { M } from '../core/assets.js';
import { L } from '../core/layout.js';
import * as audio from '../core/audio.js';
import { reduced } from '../core/textfx.js';
import { lazyImg, el, hint } from './common.js';

// The curtain band: one "page" of the scrolling column, exactly the shape of the curtain artwork
// (shown whole, fitted to the width — like the reference). Behind the curtain is a little stage with a
// gold scratch card holding the date. Pull the pearl strings to part the curtain, then scratch the gold.
const t7 = config.text.s7;
const DATE = ['day', 'th', 'year', 'month'];

export function createS6(app) {
  const root = el('section', 'scene band', app.stage, { id: 's6', 'aria-label': 'Curtain' });
  root.style.overflow = 'hidden';

  // stage behind the curtain: the ballroom, softly lit
  const stage = el('div', 'abs', root, { style: { inset: 0, overflow: 'hidden', background: '#efe2d3' } });
  const bg = lazyImg(stage, 's7', 'abs');
  Object.assign(bg.style, { left: 0, width: '100%', height: 'auto', filter: 'blur(1.5px) brightness(1.03)' });
  el('div', 'abs', stage, { style: { inset: 0, background: 'radial-gradient(70% 80% at 50% 50%, rgba(255,246,236,.25), rgba(120,80,60,.28) 100%)' } });

  // the date card (the artwork's own lettering for the date) with the scratchable gold foil over it
  const card = el('div', 'abs', stage, { style: {
    borderRadius: '18px', background: 'linear-gradient(180deg, rgba(255,250,243,.93), rgba(250,238,225,.93))',
    boxShadow: '0 8px 24px rgba(80,45,25,.28), inset 0 0 0 2px #d8b979, inset 0 0 0 5px rgba(255,250,240,.9), inset 0 0 0 6px rgba(201,163,95,.7)',
  } });
  const dateBox = el('div', 'abs', card, { style: { inset: '14% 9%' } });
  const t = (M.s7 && M.s7.text) || {};
  const rs = DATE.map((n) => t[n]).filter(Boolean);
  const U = rs.length ? [Math.min(...rs.map((r) => r[0])), Math.min(...rs.map((r) => r[1])), Math.max(...rs.map((r) => r[2])), Math.max(...rs.map((r) => r[3]))] : [0, 0, 1, 1];
  const dateLayers = DATE.filter((n) => t[n]).map((n) => {
    const r = t[n];
    const d = el('div', 'abs', dateBox, { style: { left: (r[0] - U[0]) / (U[2] - U[0]) * 100 + '%', top: (r[1] - U[1]) / (U[3] - U[1]) * 100 + '%', width: (r[2] - r[0]) / (U[2] - U[0]) * 100 + '%', height: (r[3] - r[1]) / (U[3] - U[1]) * 100 + '%' } });
    const i = lazyImg(d, `s7-t-${n}`, 'abs');
    Object.assign(i.style, { inset: 0, width: '100%', height: '100%' });
    return d;
  });
  const dateAspect = ((U[2] - U[0]) * 9) / ((U[3] - U[1]) * 16);
  const foil = el('canvas', 'abs foil', card, { 'aria-label': 'Scratch to reveal the date', role: 'img', style: { inset: 0, width: '100%', height: '100%', borderRadius: '18px' } });
  const fctx = foil.getContext('2d');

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
  const scratchTip = hint(t7.scratchHint);

  let W = 0, H = 0, k = 1, state = 'closed';

  // ── layout (called by the column with the band's size)
  function layoutBand(w, h) {
    W = w; H = h;
    Object.assign(bg.style, { top: -(w * 16 / 9) * 0.12 + 'px' });
    const ch = h * 0.7, cw = Math.min(w * 0.7, ch * dateAspect * 1.35 + 40);
    Object.assign(card.style, { width: cw + 'px', height: ch + 'px', left: (w - cw) / 2 + 'px', top: (h - ch) / 2 + 'px' });
    k = Math.min(2, L.dpr);
    cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    if (state === 'closed' || state === 'open') paintFoil();
    initRopes();
  }

  // ── gold foil
  let fw = 0, fh = 0, lastP = null, moves = 0, lastSfx = 0, foilDone = false;
  function paintFoil() {
    const cw = parseFloat(card.style.width) || 1, ch = parseFloat(card.style.height) || 1;
    fw = foil.width = Math.round(cw * k); fh = foil.height = Math.round(ch * k);
    const c = fctx;
    c.globalCompositeOperation = 'source-over';
    const r = Math.min(fh, fw) * 0.16;
    const rr = (x, y, w, h) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    rr(0, 0, fw, fh); c.save(); c.clip();
    const g = c.createLinearGradient(0, 0, fw, fh);
    g.addColorStop(0, '#e8d3a2'); g.addColorStop(0.25, '#f7ebc8'); g.addColorStop(0.5, '#cfaa63'); g.addColorStop(0.75, '#f3e2b6'); g.addColorStop(1, '#c49a55');
    c.fillStyle = g; c.fillRect(0, 0, fw, fh);
    for (let i = 0; i < fw * fh / 90; i++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(255,250,230,.35)' : 'rgba(120,85,30,.12)'; c.fillRect(Math.random() * fw, Math.random() * fh, k, k); }
    for (let i = 0; i < 30; i++) {
      const x = Math.random() * fw, y = Math.random() * fh, s2 = (1 + Math.random() * 2.2) * k;
      const gg = c.createRadialGradient(x, y, 0, x, y, s2 * 3); gg.addColorStop(0, 'rgba(255,255,245,.95)'); gg.addColorStop(1, 'rgba(255,255,245,0)');
      c.fillStyle = gg; c.fillRect(x - s2 * 3, y - s2 * 3, s2 * 6, s2 * 6);
    }
    c.restore();
    c.lineWidth = 1.5 * k; c.strokeStyle = 'rgba(255,248,225,.9)'; rr(5 * k, 5 * k, fw - 10 * k, fh - 10 * k); c.stroke();
    c.fillStyle = 'rgba(92,62,24,.9)'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const fs = Math.min(fh * 0.12, fw * 0.05);
    c.font = `700 ${fs}px "Cormorant Garamond", Georgia, serif`;
    if (c.letterSpacing !== undefined) c.letterSpacing = `${fs * 0.26}px`;
    c.fillText(t7.scratch.toUpperCase(), fw / 2, fh * 0.42);
    c.font = `400 ${fs * 1.9}px "Pinyon Script", cursive`;
    if (c.letterSpacing !== undefined) c.letterSpacing = '0px';
    c.fillText(t7.scratchSub, fw / 2, fh * 0.64);
    foil.style.visibility = 'visible'; gsap.set(foil, { opacity: 1, scale: 1 });
    foilDone = false;
  }
  function scratchAt(cx, cy) {
    const r = foil.getBoundingClientRect();
    const x = ((cx - r.left) / r.width) * fw, y = ((cy - r.top) / r.height) * fh;
    const c = fctx;
    c.globalCompositeOperation = 'destination-out'; c.lineCap = 'round'; c.lineJoin = 'round';
    c.lineWidth = Math.max(fw, fh) * 0.12;
    c.beginPath(); if (lastP) c.moveTo(lastP[0], lastP[1]); else c.moveTo(x - 0.1, y); c.lineTo(x, y); c.stroke();
    lastP = [x, y];
    const now = performance.now();
    if (now - lastSfx > 170) { audio.play('scratch', { volume: 0.7 }); lastSfx = now; }
    if (++moves % 6 === 0) measure();
  }
  function measure() {
    if (!fw || !fh) return;
    const d = fctx.getImageData(0, 0, fw, fh).data; let clear = 0, tot = 0;
    for (let y = 0; y < fh; y += 8) for (let x = 0; x < fw; x += 8) { tot++; if (d[(y * fw + x) * 4 + 3] < 40) clear++; }
    if (clear / tot > 0.5) revealDate();
  }
  function revealDate() {
    if (foilDone) return;
    foilDone = true; state = 'revealed';
    scratchTip.hide();
    audio.play('shimmer', { volume: 0.6 }); audio.play('ding');
    gsap.to(foil, { opacity: 0, scale: 1.04, duration: 0.7, ease: 'sine.out', onComplete: () => { foil.style.visibility = 'hidden'; } });
    gsap.fromTo(dateLayers, { scale: 0.96 }, { scale: 1, duration: 0.8, ease: 'back.out(2)' });
    scene.onRevealed && scene.onRevealed();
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

  // gestures routed from the column: pulling the strings, or scratching the foil
  let gmode = null;
  const local = (e) => { const r = root.getBoundingClientRect(), f = document.getElementById('frame').getBoundingClientRect(); return { x: e.x + f.left - r.left, y: e.y + f.top - r.top, cx: e.x + f.left, cy: e.y + f.top }; };
  const scene = {
    id: 6, root, rig: root, cam: root, backdrop: 's6', tip, scratchTip,
    layoutBand,
    get state() { return state; },
    claim(e) {
      const p = local(e);
      if (p.y < 0 || p.y > H) return null;
      if (state === 'closed' && Math.abs(p.x - W / 2) < W * 0.24) { gmode = 'pull'; const en = ends()[0]; grab = { dx: 0, y: en.y, y0: en.y }; tip.hide(); return 'pull'; }
      if (state === 'open' && !foilDone) {
        const r = foil.getBoundingClientRect();
        if (p.cx > r.left - 8 && p.cx < r.right + 8 && p.cy > r.top - 8 && p.cy < r.bottom + 8) { gmode = 'scratch'; lastP = null; scratchAt(p.cx, p.cy); return 'scratch'; }
      }
      return null;
    },
    gesture: {
      move(dx, dy, e) {
        if (gmode === 'pull' && grab) { const d = Math.max(0, dy); grab.dx = dx * 0.15; grab.y = grab.y0 + d / (1 + d / (H * 1.2)); }
        else if (gmode === 'scratch') scratchAt(e.clientX, e.clientY);
      },
      end(dx, dy) {
        if (gmode === 'pull') {
          grab = null;
          if (Math.max(0, dy) > Math.max(60, H * 0.32) || Math.hypot(dx, dy) < 10) open();
          else { audio.play('clink', { volume: 0.5 }); tip.show(0.6); }
        } else if (gmode === 'scratch') { lastP = null; measure(); }
        gmode = null;
      },
    },
    tapAt(x, y) {
      const r = root.getBoundingClientRect(), f = document.getElementById('frame').getBoundingClientRect();
      const ly = y + f.top - r.top;
      if (ly < 0 || ly > H) return;
      if (state === 'closed') autoPull();
    },
    activate() { if (state === 'closed') autoPull(); else if (state === 'open') revealDate(); },
    tasselPos() { const r = root.getBoundingClientRect(), f = document.getElementById('frame').getBoundingClientRect(); const e = ends()[0] || { x: W / 2, y: H / 2 }; return { x: r.left - f.left + e.x, y: r.top - f.top + e.y + 10, state }; },
    setVisible(v) { if (v && state === 'closed') start(); else if (!v) stop(); },
    reset() {
      state = 'closed'; stop(); grab = null; alpha = 1; foilDone = false;
      gsap.killTweensOf([...halves, seamShade, foil, ...dateLayers]);
      gsap.set(halves, { x: 0, scaleX: 1, skewY: 0, opacity: 1 }); gsap.set(seamShade, { opacity: 1 });
      if (W) { paintFoil(); initRopes(); }
      tip.set(0); scratchTip.set(0);
    },
    settle() { // curtain open and the date revealed (going back to this point)
      scene.reset();
      gsap.set(halves, { opacity: 0 }); gsap.set(seamShade, { opacity: 0 });
      foil.style.visibility = 'hidden'; foilDone = true; state = 'revealed'; alpha = 0;
    },
    enter() {},
    leave() { stop(); tip.set(0); scratchTip.set(0); },
    showBack() {},
    isNext: () => false, isPrev: () => false,
  };
  return scene;
}
