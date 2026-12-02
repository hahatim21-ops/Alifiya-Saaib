import { gsap } from 'gsap';
import config from '../config.js';
import { M } from '../core/assets.js';
import { L, onLayout } from '../core/layout.js';
import * as audio from '../core/audio.js';
import { reduced } from '../core/textfx.js';
import { scaffold, lazyImg, el, hint } from './common.js';

// Curtain scene: two drapes split from the landscape curtain art, and a pearl string on a
// verlet rope ending in a gold tassel. Drag it down (or tap it) to part the curtains.
const HALF = M.s6.halfW; // drape width / height

export function createS6(app) {
  const s = scaffold(6, app.stage);
  const { root } = s;
  s.cam.style.overflow = 'visible';
  const drapes = el('div', 'abs', s.cam, { style: { left: 0, top: '-2%', width: '100%', height: '106%' } });
  el('div', 'abs', drapes, { style: { left: 0, right: 0, top: '100%', height: '7%', pointerEvents: 'none', background: 'linear-gradient(180deg, rgba(70,35,25,.32), rgba(70,35,25,0))' } });
  const left = el('div', 'abs drape', drapes, { style: { top: 0, height: '100%', overflow: 'hidden' } });
  const right = el('div', 'abs drape', drapes, { style: { top: 0, height: '100%', overflow: 'hidden' } });
  const li = lazyImg(left, 's6-left', 'abs', 0.9);
  const ri = lazyImg(right, 's6-right', 'abs', 0.9);
  [li, ri].forEach((i) => Object.assign(i.style, { top: 0, height: '100%', width: '100%' }));
  // soft fabric shading that ripples as the drapes gather
  const folds = [left, right].map((d) => el('div', 'abs', d, { style: { inset: 0, opacity: 0, pointerEvents: 'none', mixBlendMode: 'multiply',
    background: 'repeating-linear-gradient(90deg, rgba(120,70,60,0) 0, rgba(120,70,60,.28) 14px, rgba(255,255,255,0) 30px, rgba(120,70,60,.18) 46px, rgba(120,70,60,0) 60px)' } }));

  const cv = el('canvas', 'abs interactive', s.overlay, { style: { inset: 0, width: '100%', height: '100%' } });
  const ctx = cv.getContext('2d');
  const tip = hint(config.text.s6.hint, 'down');

  function sizeDrapes() {
    const h = L.fh * 1.06, w = h * HALF;
    Object.assign(left.style, { width: w + 'px', left: L.fw / 2 - w + 1 + 'px' });
    Object.assign(right.style, { width: w + 'px', left: L.fw / 2 - 1 + 'px' });
  }

  // ── verlet rope
  const N = 18;
  let pts = [], seg = 10, k = 1, anchor = { x: 0, y: 0 }, grab = null, held = false, alpha = 1, raf = 0;
  function initRope() {
    k = Math.min(2, L.dpr);
    cv.width = Math.round(L.fw * k); cv.height = Math.round(L.fh * k);
    anchor = { x: L.fw / 2, y: -6 };
    const len = L.fh * 0.36;
    seg = len / (N - 1);
    pts = Array.from({ length: N }, (_, i) => ({ x: anchor.x, y: anchor.y + i * seg, px: anchor.x, py: anchor.y + i * seg }));
  }
  const tassel = () => pts[N - 1];
  function step(dt) {
    const g = 1600;
    for (let i = 1; i < N; i++) {
      const p = pts[i];
      if (i === N - 1 && grab) continue;
      const vx = (p.x - p.px) * 0.985, vy = (p.y - p.py) * 0.985;
      p.px = p.x; p.py = p.y;
      p.x += vx; p.y += vy + g * dt * dt;
    }
    if (grab) { const t = tassel(); t.px = t.x; t.py = t.y; t.x = grab.x; t.y = grab.y; }
    for (let it = 0; it < 14; it++) {
      pts[0].x = anchor.x; pts[0].y = anchor.y;
      for (let i = 0; i < N - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        const stretch = grab ? 1.0 + Math.min(0.35, Math.max(0, (grab.y - anchor.y) / (seg * (N - 1)) - 1) * 0.6) : 1;
        const diff = (d - seg * stretch) / d;
        const wa = i === 0 ? 0 : 0.5, wb = (i + 1 === N - 1 && grab) ? 0 : 0.5;
        const sum = wa + wb || 1;
        a.x += dx * diff * (wa / sum); a.y += dy * diff * (wa / sum);
        b.x -= dx * diff * (wb / sum); b.y -= dy * diff * (wb / sum);
      }
    }
  }
  function pearl(x, y, r, a) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, `rgba(255,253,248,${a})`); g.addColorStop(0.5, `rgba(246,228,214,${a})`); g.addColorStop(0.85, `rgba(216,184,164,${a})`); g.addColorStop(1, `rgba(190,150,130,${a})`);
    ctx.fillStyle = 'rgba(90,50,30,' + 0.18 * a + ')';
    ctx.beginPath(); ctx.arc(x + r * 0.15, y + r * 0.25, r, 0, 6.283); ctx.fill();
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  }
  function drawTassel(x, y, ang, a) {
    const s0 = Math.max(0.75, L.fh / 820) * 1.0;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.globalAlpha = a;
    const gold = ctx.createLinearGradient(-14 * s0, 0, 14 * s0, 0);
    gold.addColorStop(0, '#8a6326'); gold.addColorStop(0.35, '#f3d796'); gold.addColorStop(0.6, '#c9a35f'); gold.addColorStop(1, '#7a5520');
    // knot
    ctx.fillStyle = gold; ctx.beginPath(); ctx.ellipse(0, 7 * s0, 7 * s0, 8 * s0, 0, 0, 6.283); ctx.fill();
    // cap
    ctx.beginPath(); ctx.moveTo(-6 * s0, 13 * s0); ctx.quadraticCurveTo(-13 * s0, 24 * s0, -12 * s0, 30 * s0); ctx.lineTo(12 * s0, 30 * s0); ctx.quadraticCurveTo(13 * s0, 24 * s0, 6 * s0, 13 * s0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a5520'; ctx.fillRect(-12.5 * s0, 29 * s0, 25 * s0, 3 * s0);
    // fringe
    ctx.lineWidth = 1.3 * s0; ctx.lineCap = 'round';
    for (let i = -11; i <= 11; i += 1.6) {
      ctx.strokeStyle = i % 3.2 < 1.6 ? '#d8b56c' : '#a57a35';
      ctx.beginPath(); ctx.moveTo(i * s0, 32 * s0); ctx.quadraticCurveTo(i * 1.1 * s0, 48 * s0, i * 1.18 * s0, 62 * s0 + Math.abs(i) * -0.4 * s0); ctx.stroke();
    }
    ctx.restore();
  }
  function render() {
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, L.fw, L.fh);
    if (alpha <= 0) return;
    // thread
    ctx.strokeStyle = `rgba(190,150,90,${0.7 * alpha})`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (const p of pts) ctx.lineTo(p.x, p.y); ctx.stroke();
    // pearls along the rope (two per segment)
    const r = Math.max(4.5, L.fh * 0.0085);
    for (let i = 0; i < N - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      pearl(a.x, a.y, r * (i % 3 === 1 ? 1.15 : 1), alpha);
      pearl((a.x + b.x) / 2, (a.y + b.y) / 2, r * 0.82, alpha);
    }
    const t = tassel(), p = pts[N - 2];
    drawTassel(t.x, t.y, Math.atan2(t.y - p.y, t.x - p.x) - Math.PI / 2, alpha);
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
  onLayout(() => { sizeDrapes(); if (root.classList.contains('on')) initRope(); });

  // nudge every 3s while waiting
  let nudger = null;
  const nudge = () => { if (!grab && state === 'ready') { const t = tassel(); t.py -= L.fh * 0.012; t.px += (Math.random() - 0.5) * 6; } };

  let state = 'idle';
  const scene = {
    id: 6, root, rig: s.rig, cam: s.cam, backdrop: 's6-left', tip, drapes: [left, right],
    reset() {
      state = 'idle'; stop(); nudger && nudger.kill();
      gsap.killTweensOf([left, right, ...folds, s.rig]);
      gsap.set(s.rig, { x: 0, y: 0, opacity: 1 });
      gsap.set([left, right], { x: 0, scaleX: 1, skewY: 0 });
      gsap.set(left, { transformOrigin: '0% 50%' }); gsap.set(right, { transformOrigin: '100% 50%' });
      gsap.set(folds, { opacity: 0 });
      sizeDrapes(); initRope(); alpha = 1; grab = null; held = false;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
      tip.set(0);
    },
    enter() {
      root.classList.add('on');
      initRope();
      // the string drops in from the top (lower the anchor so the chain stays straight, never folded)
      const lift = L.fh * 0.42;
      pts.forEach((p, i) => { p.y -= lift; p.py = p.y; p.x += (i % 2 ? 0.4 : -0.4); p.px = p.x; });
      anchor.y -= lift;
      gsap.to(anchor, { y: -6, duration: 1.1, ease: 'power2.out' });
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
    onTap(e) { if (state === 'ready' && near(e.x, e.y, 70)) autoPull(); },
    // pointer drag (claimed through the app's drag router)
    drag: {
      // any drag on the curtain pulls the string (grabbing the tassel exactly is not required)
      start() { if (state !== 'ready') return false; held = true; grab = { x: tassel().x, y: tassel().y, x0: tassel().x, y0: tassel().y }; tip.hide(); return true; },
      cancel() { grab = null; held = false; },
      move(dx, dy) { if (!grab) return; const d = Math.max(0, dy); const rubber = d / (1 + d / (L.fh * 0.55)); grab.x = grab.x0 + dx * 0.25; grab.y = grab.y0 + rubber; },
      end(dx, dy) {
        if (!grab) return;
        held = false;
        const pulled = Math.max(0, dy) > L.fh * 0.3;
        grab = null;
        if (!pulled && dy < -L.fh * 0.12 && Math.abs(dy) > Math.abs(dx)) { tip.show(0.6); app.back(); return; }
        if (pulled) open();
        else { audio.play('clink', { volume: 0.5 }); tip.show(1.2); }
      },
    },
  };
  function near(x, y, r) { const t = tassel(); return Math.hypot(x - t.x, y - (t.y + 25)) < r; }
  scene.tasselPos = () => { const t = tassel(); return { x: t.x, y: t.y + 25, state }; };

  function autoPull() {
    if (state !== 'ready') return;
    state = 'pulling';
    tip.hide();
    const t = tassel();
    grab = { x: t.x, y: t.y };
    gsap.to(grab, { y: t.y + L.fh * 0.2, duration: 0.45, ease: 'power2.inOut', onComplete: () => { grab = null; state = 'ready'; open(); } });
  }

  function open() {
    if (state === 'opening') return;
    state = 'opening';
    app.busy = true;
    nudger && nudger.kill();
    audio.play('swoosh');
    audio.play('clink', { volume: 0.6 });
    // whip the string
    pts.forEach((p, i) => { p.py += (i / N) * 30; p.px += (Math.random() - 0.5) * 20; });
    const d = config.timings.curtainOpen;
    const tl = gsap.timeline();
    const W = parseFloat(left.style.width);
    if (reduced()) {
      tl.to([left, right], { opacity: 0, duration: 0.8 });
    } else {
      tl.to(left, { scaleX: 0.42, x: -L.fw * 0.18, duration: d, ease: 'power3.inOut' }, 0);
      tl.to(right, { scaleX: 0.42, x: L.fw * 0.18, duration: d, ease: 'power3.inOut' }, 0);
      tl.to(left, { keyframes: [{ skewY: 1.6, duration: d * 0.3 }, { skewY: -1, duration: d * 0.3 }, { skewY: 0, duration: d * 0.4 }], ease: 'sine.inOut' }, 0);
      tl.to(right, { keyframes: [{ skewY: -1.6, duration: d * 0.3 }, { skewY: 1, duration: d * 0.3 }, { skewY: 0, duration: d * 0.4 }], ease: 'sine.inOut' }, 0);
      tl.to(folds, { opacity: 1, duration: d * 0.5, ease: 'sine.out' }, 0);
      tl.to(folds, { backgroundPositionX: '120px', duration: d, ease: 'sine.inOut' }, 0);
    }
    tl.to({ a: 1 }, { a: 0, duration: 0.8, onUpdate() { alpha = this.targets()[0].a; anchor.y -= 4; } }, d * 0.35);
    void W;
    app.curtainOpening(tl, d);
  }

  scene.reset();
  return scene;
}
