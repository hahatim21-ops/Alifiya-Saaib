import { gsap } from 'gsap';
import config from '../config.js';
import { M } from '../core/assets.js';
import { L, onLayout } from '../core/layout.js';
import * as audio from '../core/audio.js';
import { reduced } from '../core/textfx.js';
import { scaffold, lazyImg, el, hint } from './common.js';

// Curtain scene. The whole curtain artwork (uncropped) is set into the page like a stage curtain,
// fitted to the width and centred over the date, with the ballroom of the next page around it (no
// empty bands). It parts from the middle. Two pearl
// strings (pearls, pearl-flower clusters and pearl drops, like the reference) hang down the centre
// seam on a verlet rope. Pull them down (or tap) and the curtain parts to reveal the date.
const ASPECT = (M.s6 && M.s6.aspect) || 1671 / 941;

export function createS6(app) {
  const s = scaffold(6, app.stage);
  const { root } = s;
  s.cam.style.overflow = 'visible';

  // the curtain covers the whole frame, centred on its seam, and is split there into two drapes
  const strip = el('div', 'abs', s.cam, { style: { left: 0, width: '100%', boxShadow: '0 10px 26px rgba(70,40,25,.35), 0 -6px 18px rgba(70,40,25,.18)' } });
  const halves = [0, 1].map((i) => {
    const h = el('div', 'abs', strip, { style: { top: 0, height: '100%', width: '50%', left: i ? '50%' : '0', overflow: 'hidden', transformOrigin: i ? '100% 50%' : '0% 50%' } });
    const img = lazyImg(h, 's6', 'abs');
    Object.assign(img.style, { top: 0, height: '100%' });
    h.img = img;
    return h;
  });
  // soft shading along the seam so the two drapes read as fabric meeting in the middle
  const seamShade = el('div', 'abs', strip, { style: { left: 'calc(50% - 18px)', width: '36px', top: 0, height: '100%', pointerEvents: 'none',
    background: 'linear-gradient(90deg, rgba(90,50,40,0), rgba(90,50,40,.16) 50%, rgba(90,50,40,0))' } });
  const drapes = [...halves, seamShade];
  const fill = null;

  const cv = el('canvas', 'abs', s.overlay, { style: { inset: 0, width: '100%', height: '100%' } });
  const ctx = cv.getContext('2d');
  const tip = hint(config.text.s6.hint, 'down');
  tip.el.classList.add('dark');

  // whole image, fitted to the frame width, centred on the date it hides
  let stripTop = 0, stripH = 0;
  function sizeStrip() {
    stripH = L.fw / ASPECT;
    const t = M.s7 && M.s7.text;
    const rs = t ? ['day', 'th', 'year', 'month'].map((n) => t[n]).filter(Boolean) : [];
    const cv0 = rs.length ? (Math.min(...rs.map((r) => r[1])) + Math.max(...rs.map((r) => r[3]))) / 2 : 0.42;
    const cy = L.by + cv0 * L.bh;
    stripTop = Math.round(Math.min(Math.max(cy - stripH / 2, 70), L.fh - stripH - 120));
    Object.assign(strip.style, { top: stripTop + 'px', height: stripH + 'px' });
    halves.forEach((h, i) => Object.assign(h.img.style, { width: L.fw + 'px', left: (i ? -L.fw / 2 : 0) + 'px' }));
  }


  // ── two verlet ropes threaded with pearls (styled after the reference: big glossy pearls,
  //    gold spacer beads, pearl-flower clusters, and a large pearl drop at the end)
  const N = 26;
  let ropes = [], seg = 10, k = 1, grab = null, held = false, alpha = 1, raf = 0, pinY = -6;
  function initRopes() {
    k = Math.min(2, L.dpr);
    cv.width = Math.round(L.fw * k); cv.height = Math.round(L.fh * k);
    const len = stripH * 0.86;
    seg = len / (N - 1);
    const gap = Math.max(16, L.fw * 0.06);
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
        const vx = (p.x - p.px) * 0.982, vy = (p.y - p.py) * 0.982;
        p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + g * dt * dt;
      }
      if (grab) { const t = pts[N - 1]; t.px = t.x; t.py = t.y; t.x = r.ax + grab.dx; t.y = grab.y; }
      const stretch = grab ? 1 + Math.min(0.25, Math.max(0, (grab.y - pinY) / (seg * (N - 1)) - 1) * 0.7) : 1;
      for (let it = 0; it < 16; it++) {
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
    // soft contact shadow
    ctx.fillStyle = `rgba(70,40,25,${0.22 * a})`;
    ctx.beginPath(); ctx.ellipse(x + r * 0.15, y + r * 0.32, r * 0.98, r * 0.92, 0, 0, 6.283); ctx.fill();
    // body: champagne pearl with a warm rim
    const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.36, r * 0.05, x, y, r);
    g.addColorStop(0, `rgba(255,252,246,${a})`); g.addColorStop(0.38, `rgba(247,232,214,${a})`);
    g.addColorStop(0.78, `rgba(226,196,166,${a})`); g.addColorStop(1, `rgba(178,138,104,${a})`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    // bounce light on the lower rim and a crisp specular spot
    const b = ctx.createRadialGradient(x + r * 0.25, y + r * 0.55, 0, x + r * 0.25, y + r * 0.55, r * 0.6);
    b.addColorStop(0, `rgba(255,236,214,${0.45 * a})`); b.addColorStop(1, 'rgba(255,236,214,0)');
    ctx.fillStyle = b; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${0.85 * a})`;
    ctx.beginPath(); ctx.ellipse(x - r * 0.36, y - r * 0.4, r * 0.2, r * 0.13, -0.6, 0, 6.283); ctx.fill();
  }
  function bead(x, y, r, ang, a) { // small gold spacer
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    const g = ctx.createLinearGradient(-r, 0, r, 0);
    g.addColorStop(0, `rgba(140,98,40,${a})`); g.addColorStop(0.45, `rgba(246,218,150,${a})`); g.addColorStop(1, `rgba(150,105,45,${a})`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.6, 0, 0, 6.283); ctx.fill();
    ctx.restore();
  }
  function flower(x, y, r, a) { // four pearl petals around a centre pearl, gold heart
    for (let i = 0; i < 4; i++) { const t = (i / 4) * 6.283 + 0.785; pearl(x + Math.cos(t) * r * 1.05, y + Math.sin(t) * r * 1.05, r * 0.78, a); }
    pearl(x, y, r * 0.72, a);
    bead(x, y, r * 0.32, 0, a);
  }
  // the strand pattern, top to bottom (radius multipliers); 'g' = gold bead, 'F' = flower
  const PATTERN = [0.75, 'g', 1.15, 'g', 0.75, 'g', 0.75, 'g', 'F', 'g', 0.75, 'g', 1.3, 'g', 0.75, 'g', 0.95, 'g', 'F', 'g'];
  function render() {
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, L.fw, L.fh);
    if (alpha <= 0 || !ropes.length) return;
    const r0 = Math.max(4.5, Math.min(stripH * 0.036, 11));
    for (const rp of ropes) {
      const pts = rp.pts;
      // thread
      ctx.strokeStyle = `rgba(214,182,128,${0.7 * alpha})`; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (const p of pts) ctx.lineTo(p.x, p.y); ctx.stroke();
      // thread the pattern along the rope by arc length, so neighbours just touch
      const sizeOf = (it) => (it === 'g' ? r0 * 0.34 : it === 'F' ? r0 * 1.75 : r0 * it);
      const cum = [0];
      for (let i = 1; i < N; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      const total = cum[N - 1] - r0 * 1.2;
      let j = 1, pos = sizeOf(PATTERN[0]);
      for (let idx = 0; pos < total; idx++) {
        while (j < N - 1 && cum[j] < pos) j++;
        const a = pts[j - 1], b = pts[j], t = (pos - cum[j - 1]) / ((cum[j] - cum[j - 1]) || 1);
        const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
        const ang = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
        const it = PATTERN[idx % PATTERN.length];
        if (it === 'g') bead(x, y, r0 * 0.38, ang, alpha);
        else if (it === 'F') flower(x, y, r0 * 0.95, alpha);
        else pearl(x, y, r0 * it, alpha);
        pos += sizeOf(it) + sizeOf(PATTERN[(idx + 1) % PATTERN.length]);
      }
      // the drop: a flower, a gold cap and a large pearl
      const e = pts[N - 1], p = pts[N - 2];
      const ang = Math.atan2(e.y - p.y, e.x - p.x), ux = Math.cos(ang), uy = Math.sin(ang);
      flower(e.x, e.y, r0 * 1.0, alpha);
      bead(e.x + ux * r0 * 2.3, e.y + uy * r0 * 2.3, r0 * 0.45, ang + Math.PI / 2, alpha);
      pearl(e.x + ux * r0 * 3.9, e.y + uy * r0 * 3.9, r0 * 1.55, alpha);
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
  onLayout(() => { sizeStrip(); if (root.classList.contains('on')) { pinY = stripTop + 3; initRopes(); } });

  let nudger = null;
  const nudge = () => { if (!grab && state === 'ready') ends().forEach((t, i) => { t.py -= L.fh * 0.012; t.px += (i ? 1 : -1) * 2.5; }); };

  let state = 'idle';
  const scene = {
    id: 6, root, rig: s.rig, cam: s.cam, backdrop: 's6', tip,
    reset() {
      state = 'idle'; stop(); nudger && nudger.kill();
      gsap.killTweensOf([...drapes, strip, s.rig]);
      gsap.set(strip, { opacity: 1 });
      gsap.set(s.rig, { x: 0, y: 0, opacity: 1 });
      gsap.set(drapes, { x: 0, scaleX: 1, skewY: 0, opacity: 1 });
      sizeStrip(); pinY = stripTop + 3; initRopes(); alpha = 1; grab = null; held = false;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
      tip.set(0);
    },
    enter() {
      root.classList.add('on');
      sizeStrip(); pinY = stripTop + 3; initRopes();
      // the strings unfurl from the top of the curtain (pins stay put; the chains fall straight)
      ropes.forEach((r) => r.pts.forEach((p, i) => { p.y = pinY + i * seg * 0.25; p.py = p.y; p.x += (i % 2 ? 0.4 : -0.4); p.px = p.x; }));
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
    stripRect: () => ({ top: stripTop, h: stripH }),
    tasselPos: () => { const t = ends()[0]; return { x: t.x, y: t.y + 20, state }; },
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
      tl.to(drapes, { opacity: 0, duration: 0.8 });
    } else {
      tl.to(halves[0], { x: -L.fw * 0.56, scaleX: 0.75, opacity: 0.0, duration: d, ease: 'power3.inOut' }, 0);
      tl.to(halves[1], { x: L.fw * 0.56, scaleX: 0.75, opacity: 0.0, duration: d, ease: 'power3.inOut' }, 0);
      tl.to(halves[0], { keyframes: [{ skewY: 1.4, duration: d * 0.3 }, { skewY: -0.8, duration: d * 0.3 }, { skewY: 0, duration: d * 0.4 }], ease: 'sine.inOut' }, 0);
      tl.to(halves[1], { keyframes: [{ skewY: -1.4, duration: d * 0.3 }, { skewY: 0.8, duration: d * 0.3 }, { skewY: 0, duration: d * 0.4 }], ease: 'sine.inOut' }, 0);
      tl.to(seamShade, { opacity: 0, duration: d * 0.3 }, 0);
      tl.to(strip, { opacity: 0, duration: d * 0.45, ease: 'sine.in' }, d * 0.4);
    }
    tl.to({ a: 1 }, { a: 0, duration: 0.8, onUpdate() { alpha = this.targets()[0].a; } }, d * 0.3);
    app.curtainOpening(tl, d);
  }

  scene.reset();
  return scene;
}
