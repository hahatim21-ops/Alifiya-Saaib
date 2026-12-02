import { gsap } from 'gsap';
import config from '../config.js';
import { M } from '../core/assets.js';
import { L } from '../core/layout.js';
import * as audio from '../core/audio.js';
import { reduced } from '../core/textfx.js';
import { lazyImg, el, hint } from './common.js';

// The curtain: a full-screen 9:16 page drawn over the date page. The curtain artwork covers the screen,
// centred on its seam. Two pearl strings (pearls, gold spacers, pearl flowers, pearl drops) hang down
// the middle. Pull them (or tap) and the curtain opens royally: a golden light splits the seam, the
// drapes sweep up and aside while a burst of gold sparkles fills the stage, and the date page appears.
const ASPECT = (M.s6 && M.s6.aspect) || 1671 / 941;

export function createS6(app) {
  const root = el('section', 'scene curtain', app.stage, { id: 's6', 'aria-label': 'Curtain' });
  root.style.overflow = 'hidden';
  root.style.pointerEvents = 'none';   // gestures come through the page router; never block the date page's buttons

  // golden light behind the seam (revealed as the drapes part)
  const light = el('div', 'abs', root, { style: { inset: 0, opacity: 0, pointerEvents: 'none',
    background: 'radial-gradient(45% 60% at 50% 45%, rgba(255,240,205,.95), rgba(255,214,150,.55) 45%, rgba(255,200,130,0) 75%)', mixBlendMode: 'screen' } });

  const halves = [0, 1].map((i) => {
    const h = el('div', 'abs', root, { style: { top: '-3%', height: '106%', width: '50%', left: i ? '50%' : '0', overflow: 'hidden', transformOrigin: i ? '100% 0%' : '0% 0%', willChange: 'transform' } });
    const img = lazyImg(h, 's6', 'abs');
    Object.assign(img.style, { top: 0, height: '100%' });
    h.img = img;
    // soft shading that deepens as the fabric gathers
    h.fold = el('div', 'abs', h, { style: { inset: 0, opacity: 0, pointerEvents: 'none', mixBlendMode: 'multiply',
      background: 'repeating-linear-gradient(90deg, rgba(120,70,60,0) 0, rgba(120,70,60,.3) 12px, rgba(255,255,255,0) 26px, rgba(120,70,60,.2) 40px, rgba(120,70,60,0) 52px)' } });
    return h;
  });
  const seam = el('div', 'abs', root, { style: { left: 'calc(50% - 3px)', width: '6px', top: 0, height: '100%', opacity: 0, pointerEvents: 'none',
    background: 'linear-gradient(180deg, rgba(255,246,220,0), rgba(255,240,205,1) 30%, rgba(255,240,205,1) 70%, rgba(255,246,220,0))', boxShadow: '0 0 24px 10px rgba(255,220,160,.8)' } });
  const fxCanvas = el('canvas', 'abs', root, { style: { inset: 0, width: '100%', height: '100%', pointerEvents: 'none' } });
  const fx = fxCanvas.getContext('2d');
  const cv = el('canvas', 'abs', root, { style: { inset: 0, width: '100%', height: '100%', pointerEvents: 'none' } });
  const ctx = cv.getContext('2d');
  const tip = hint(config.text.s6.hint, 'down');
  tip.el.classList.add('dark');

  let W = 0, H = 0, k = 1, state = 'closed';
  function layout() {
    W = L.fw; H = L.fh;
    const ih = H * 1.06, iw = ih * ASPECT;   // cover: full height, centred on the seam
    halves.forEach((h, i) => Object.assign(h.img.style, { width: iw + 'px', left: (i ? -iw / 2 : W / 2 - iw / 2) + 'px' }));
    k = Math.min(2, L.dpr);
    [cv, fxCanvas].forEach((c) => { c.width = Math.round(W * k); c.height = Math.round(H * k); });
    if (state === 'closed') initRopes();
  }

  // ── pearl strings
  const N = 26;
  let ropes = [], seg = 10, grab = null, alpha = 1, raf = 0, running = false, last = 0, pinY = -6;
  function initRopes() {
    if (!W) return;
    seg = (H * 0.66) / (N - 1);
    const gap = Math.max(20, W * 0.072);
    ropes = [-1, 1].map((side) => { const ax = W / 2 + side * gap; return { ax, pts: Array.from({ length: N }, (_, i) => ({ x: ax, y: pinY + i * seg, px: ax, py: pinY + i * seg })) }; });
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
      const stretch = grab ? 1 + Math.min(0.25, Math.max(0, (grab.y - pinY) / (seg * (N - 1)) - 1) * 0.7) : 1;
      for (let it = 0; it < 16; it++) {
        pts[0].x = r.ax; pts[0].y = pinY;
        for (let i = 0; i < N - 1; i++) {
          const a = pts[i], b = pts[i + 1]; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
          const diff = (d - seg * stretch) / d; const wa = i === 0 ? 0 : 0.5, wb = (i + 1 === N - 1 && grab) ? 0 : 0.5; const sum = wa + wb || 1;
          a.x += dx * diff * (wa / sum); a.y += dy * diff * (wa / sum); b.x -= dx * diff * (wb / sum); b.y -= dy * diff * (wb / sum);
        }
      }
    }
  }
  // a glossy champagne pearl (styled after the reference strands)
  function pearl(x, y, r, a) {
    ctx.fillStyle = `rgba(80,45,25,${0.24 * a})`;
    ctx.beginPath(); ctx.ellipse(x + r * 0.12, y + r * 0.3, r * 0.98, r * 0.94, 0, 0, 6.283); ctx.fill();
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.04, x, y, r);
    g.addColorStop(0, `rgba(255,253,248,${a})`); g.addColorStop(0.25, `rgba(251,239,227,${a})`);
    g.addColorStop(0.6, `rgba(236,210,187,${a})`); g.addColorStop(0.86, `rgba(207,169,138,${a})`); g.addColorStop(1, `rgba(167,127,98,${a})`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    // warm pink iridescence and a soft bounce light on the lower side
    const t = ctx.createRadialGradient(x + r * 0.3, y + r * 0.38, 0, x + r * 0.3, y + r * 0.38, r * 0.75);
    t.addColorStop(0, `rgba(255,222,206,${0.42 * a})`); t.addColorStop(1, 'rgba(255,222,206,0)');
    ctx.fillStyle = t; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    // crisp specular highlight
    ctx.fillStyle = `rgba(255,255,255,${0.9 * a})`;
    ctx.beginPath(); ctx.ellipse(x - r * 0.38, y - r * 0.42, r * 0.26, r * 0.16, -0.65, 0, 6.283); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${0.55 * a})`;
    ctx.beginPath(); ctx.arc(x + r * 0.28, y + r * 0.46, r * 0.08, 0, 6.283); ctx.fill();
  }
  function bead(x, y, r, ang, a) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    const g = ctx.createLinearGradient(-r, 0, r, 0); g.addColorStop(0, `rgba(140,98,40,${a})`); g.addColorStop(0.45, `rgba(246,218,150,${a})`); g.addColorStop(1, `rgba(150,105,45,${a})`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.6, 0, 0, 6.283); ctx.fill(); ctx.restore();
  }
  // pearl rosette: six petal pearls around a centre pearl
  function flower(x, y, r, a) {
    for (let i = 0; i < 6; i++) { const tt = (i / 6) * 6.283 - Math.PI / 2; pearl(x + Math.cos(tt) * r * 1.12, y + Math.sin(tt) * r * 1.12, r * 0.6, a); }
    pearl(x, y, r * 0.64, a);
  }
  // strand rhythm, top to bottom (radius multipliers); 'g' = thin gold spacer, 'F' = pearl rosette
  const PATTERN = ['F', 'g', 1.05, 'g', 0.55, 0.55, 'g', 1.25, 'g', 0.55, 'g', 'F', 'g', 1.25, 'g', 0.55, 0.55, 'g', 1.15, 'g', 0.6, 'g'];
  function renderRopes() {
    ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, W, H);
    if (alpha <= 0 || !ropes.length) return;
    const r0 = Math.max(6.5, Math.min(W * 0.026, 13));
    const sizeOf = (it) => (it === 'g' ? r0 * 0.22 : it === 'F' ? r0 * 1.75 : r0 * it);
    for (const rp of ropes) {
      const pts = rp.pts;
      ctx.strokeStyle = `rgba(206,170,112,${0.75 * alpha})`; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (const p of pts) ctx.lineTo(p.x, p.y); ctx.stroke();
      const cum = [0]; for (let i = 1; i < N; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      const total = cum[N - 1] - r0 * 1.2;
      let j = 1, pos = sizeOf(PATTERN[0]);
      for (let idx = 0; pos < total; idx++) {
        while (j < N - 1 && cum[j] < pos) j++;
        const a = pts[j - 1], b = pts[j], tt = (pos - cum[j - 1]) / ((cum[j] - cum[j - 1]) || 1);
        const x = a.x + (b.x - a.x) * tt, y = a.y + (b.y - a.y) * tt, ang = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
        const it = PATTERN[idx % PATTERN.length];
        if (it === 'g') bead(x, y, r0 * 0.3, ang, alpha); else if (it === 'F') flower(x, y, r0, alpha); else pearl(x, y, r0 * it, alpha);
        pos += sizeOf(it) + sizeOf(PATTERN[(idx + 1) % PATTERN.length]);
      }
      const e = pts[N - 1], p = pts[N - 2]; const ang = Math.atan2(e.y - p.y, e.x - p.x), ux = Math.cos(ang), uy = Math.sin(ang);
      flower(e.x, e.y, r0, alpha); bead(e.x + ux * r0 * 1.95, e.y + uy * r0 * 1.95, r0 * 0.3, ang + Math.PI / 2, alpha); pearl(e.x + ux * r0 * 2.75, e.y + uy * r0 * 2.75, r0 * 0.6, alpha); pearl(e.x + ux * r0 * 4.45, e.y + uy * r0 * 4.45, r0 * 1.35, alpha);
    }
  }

  // ── gold sparkle burst for the royal opening
  let sparks = [];
  function burst() {
    const n = reduced() ? 0 : 90;
    sparks = Array.from({ length: n }, () => {
      const a = Math.random() * Math.PI * 2, v = (0.25 + Math.random() * 0.9) * Math.max(W, H) * 0.9;
      return { x: W / 2 + (Math.random() - 0.5) * 20, y: H * (0.3 + Math.random() * 0.4), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - H * 0.15, r: 1 + Math.random() * 2.6, life: 0, max: 1.2 + Math.random() * 1.1, tw: Math.random() * 6 };
    });
  }
  function renderSparks(dt) {
    fx.setTransform(k, 0, 0, k, 0, 0); fx.clearRect(0, 0, W, H);
    if (!sparks.length) return;
    fx.globalCompositeOperation = 'lighter';
    sparks.forEach((s) => {
      s.life += dt; s.vx *= 0.985; s.vy = s.vy * 0.985 + H * 0.12 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      const f = Math.max(0, 1 - s.life / s.max), a = f * (0.6 + 0.4 * Math.sin(s.life * 18 + s.tw));
      const g = fx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 4);
      g.addColorStop(0, `rgba(255,250,225,${a})`); g.addColorStop(0.35, `rgba(255,214,140,${0.6 * a})`); g.addColorStop(1, 'rgba(255,200,120,0)');
      fx.fillStyle = g; fx.beginPath(); fx.arc(s.x, s.y, s.r * 4, 0, 6.283); fx.fill();
    });
    sparks = sparks.filter((s) => s.life < s.max);
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min(1 / 30, (now - last) / 1000 || 1 / 60); last = now;
    step(dt); renderRopes(); renderSparks(dt);
    raf = requestAnimationFrame(loop);
  }
  const start = () => { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop); };
  const stop = () => { running = false; cancelAnimationFrame(raf); };

  // ── the royal opening
  function open() {
    if (state !== 'closed') return;
    state = 'opening';
    app.busy = true;
    tip.hide();
    start();
    audio.play('clink', { volume: 0.6 });
    audio.swell(1.45, 3200);
    ropes.forEach((r) => r.pts.forEach((p, i) => { p.py += (i / N) * 30; p.px += (Math.random() - 0.5) * 18; }));
    scene.onOpening && scene.onOpening();
    const d = reduced() ? 0.8 : 2.4;
    const tl = gsap.timeline({ onComplete: () => {
      state = 'open'; app.busy = false;
      root.style.visibility = 'hidden';   // fully gone: nothing left over the date page
      gsap.delayedCall(1.4, () => { if (state === 'open') { stop(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, fxCanvas.width, fxCanvas.height); } });
      scene.onOpened && scene.onOpened();
    } });
    if (reduced()) {
      tl.to([...halves, seam], { opacity: 0, duration: d });
    } else {
      // a breath of anticipation, then a golden line of light splits the seam
      tl.to(halves, { scaleY: 1.012, duration: 0.3, ease: 'sine.out' }, 0);
      tl.to(seam, { opacity: 1, duration: 0.35, ease: 'sine.out' }, 0.2);
      tl.call(() => { audio.play('shimmer', { volume: 0.7 }); audio.play('swoosh'); }, null, 0.3);
      // the drapes sweep up and aside, gathering towards the corners like stage curtains being drawn
      tl.to(halves[0], { x: -W * 0.62, y: -H * 0.04, scaleX: 0.42, scaleY: 1.0, rotation: -3, duration: d * 0.8, ease: 'power3.inOut' }, 0.45);
      tl.to(halves[1], { x: W * 0.62, y: -H * 0.04, scaleX: 0.42, scaleY: 1.0, rotation: 3, duration: d * 0.8, ease: 'power3.inOut' }, 0.45);
      tl.to(halves, { keyframes: [{ skewY: (i) => (i ? -1.6 : 1.6), duration: d * 0.25 }, { skewY: (i) => (i ? 1 : -1), duration: d * 0.25 }, { skewY: 0, duration: d * 0.3 }], ease: 'sine.inOut' }, 0.45);
      tl.to(halves.map((h) => h.fold), { opacity: 1, duration: d * 0.4 }, 0.5);
      tl.to(seam, { opacity: 0, scaleX: 30, duration: 0.8, ease: 'power2.out' }, 0.6);
      tl.fromTo(light, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1.25, duration: 0.9, ease: 'power2.out' }, 0.5);
      tl.call(burst, null, 0.55);
      tl.to(light, { opacity: 0, duration: 1.2, ease: 'sine.inOut' }, 1.5);
      tl.to(halves, { opacity: 0, duration: 0.6 }, d * 0.8);
    }
    tl.to({ a: 1, p: pinY }, { a: 0, p: pinY - H * 0.2, duration: 0.9, onUpdate() { const t0 = this.targets()[0]; alpha = t0.a; pinY = t0.p; } }, 0.35);
  }
  function autoPull() {
    if (state !== 'closed' || !ropes.length) return;
    start();
    const e = ends()[0]; grab = { dx: 0, y: e.y };
    gsap.to(grab, { y: e.y + H * 0.16, duration: 0.45, ease: 'power2.inOut', onComplete: () => { grab = null; open(); } });
  }

  let gmode = null;
  const scene = {
    id: 6, root, rig: root, cam: root, backdrop: 's6', tip,
    layout,
    get state() { return state; },
    // any drag on the closed curtain pulls the strings
    claim(e) {
      if (state !== 'closed' || !ropes.length) return null;
      const onStrings = Math.abs(e.x - W / 2) < W * 0.2;
      gmode = onStrings ? 'pull' : 'swipe';
      if (onStrings) { const en = ends()[0]; grab = { dx: 0, y: en.y, y0: en.y }; start(); tip.hide(); }
      return 'curtain';
    },
    gesture: {
      move(dx, dy) { if (gmode === 'pull' && grab) { const d = Math.max(0, dy); grab.dx = dx * 0.15; grab.y = grab.y0 + d / (1 + d / (H * 0.6)); } },
      end(dx, dy) {
        if (gmode === 'swipe') {
          gmode = null;
          if (Math.hypot(dx, dy) < 10 || (dy < -50 && Math.abs(dy) > Math.abs(dx))) autoPull();   // tap / swipe up: open
          else if (dy > 50 && Math.abs(dy) > Math.abs(dx)) app.column.go('top');                  // swipe down: back to the names
          return;
        }
        if (gmode !== 'pull') return;
        gmode = null; grab = null;
        if (Math.max(0, dy) > H * 0.16 || Math.hypot(dx, dy) < 10) open();
        else if (dy < -60 && Math.abs(dy) > Math.abs(dx)) { tip.show(0.5); app.column.go('top'); }   // pushed up: scroll back
        else { audio.play('clink', { volume: 0.5 }); tip.show(0.8); }
      },
    },
    activate() { if (state === 'closed') autoPull(); },
    tasselPos() { const r = root.getBoundingClientRect(), f = document.getElementById('frame').getBoundingClientRect(); const e = ends()[0] || { x: W / 2, y: H / 2 }; return { x: r.left - f.left + e.x, y: r.top - f.top + e.y + 10, state }; },
    setVisible(v) { if (v && state === 'closed') start(); else if (!v && state !== 'opening') stop(); },
    reset() {
      state = 'closed'; stop(); grab = null; alpha = 1; pinY = -6; sparks = [];
      gsap.killTweensOf([...halves, seam, light, ...halves.map((h) => h.fold)]);
      gsap.set(halves, { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, skewY: 0, opacity: 1 });
      gsap.set(halves.map((h) => h.fold), { opacity: 0 });
      gsap.set([seam, light], { opacity: 0, scale: 1, scaleX: 1 });
      root.style.visibility = '';
      if (W) initRopes();
      tip.set(0);
    },
    settle() { scene.reset(); gsap.set(halves, { opacity: 0 }); state = 'open'; alpha = 0; root.style.visibility = 'hidden'; },
    enter() {}, showBack() {},
    leave() { stop(); tip.set(0); },
    isNext: () => false, isPrev: () => false,
  };
  return scene;
}
