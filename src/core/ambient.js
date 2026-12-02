import { L, onLayout } from './layout.js';
import { reduced } from './textfx.js';

// ── floating gold dust (one low-count canvas over the whole frame)
export function initDust() {
  const cv = document.getElementById('dust');
  const ctx = cv.getContext('2d');
  const N = reduced() ? 0 : 22;
  let parts = [];
  let w = 0, h = 0, k = 1;
  const reset = (p, initial) => {
    p.x = Math.random() * w; p.y = initial ? Math.random() * h : h + 10;
    p.r = (0.6 + Math.random() * 1.6) * k; p.vy = -(6 + Math.random() * 14) * k; p.vx = (Math.random() - 0.5) * 6 * k;
    p.ph = Math.random() * 6.28; p.tw = 0.6 + Math.random() * 1.6; p.a = 0.25 + Math.random() * 0.5;
  };
  const size = () => {
    k = Math.min(L.dpr, 2);
    w = cv.width = Math.round(L.fw * k); h = cv.height = Math.round(L.fh * k);
    parts = Array.from({ length: N }, () => { const p = {}; reset(p, true); return p; });
  };
  onLayout(size); size();
  let last = performance.now(), on = true;
  document.addEventListener('visibilitychange', () => { on = !document.hidden; last = performance.now(); if (on) requestAnimationFrame(tick); });
  function tick(now) {
    if (!on) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      p.x += (p.vx + Math.sin(now / 1700 + p.ph) * 4 * k) * dt; p.y += p.vy * dt;
      if (p.y < -10 || p.x < -10 || p.x > w + 10) reset(p, false);
      const a = p.a * (0.55 + 0.45 * Math.sin(now / 1000 * p.tw + p.ph));
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3);
      g.addColorStop(0, `rgba(255,236,190,${a})`); g.addColorStop(0.4, `rgba(232,196,120,${a * 0.5})`); g.addColorStop(1, 'rgba(232,196,120,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3, 0, 6.283); ctx.fill();
    }
    requestAnimationFrame(tick);
  }
  if (N) requestAnimationFrame(tick);
}

// ── decorations attached to an art board (all positions are 0..1 board coords)
export function twinkles(parent, pts, { size = 22, dur = [2.8, 4.6] } = {}) {
  for (const [x, y, s] of pts) {
    const t = document.createElement('i');
    t.className = 'tw';
    t.style.setProperty('--x', x); t.style.setProperty('--y', y);
    t.style.setProperty('--s', s || size);
    t.style.setProperty('--d', (dur[0] + Math.random() * (dur[1] - dur[0])).toFixed(2) + 's');
    t.style.setProperty('--dl', (Math.random() * 3).toFixed(2) + 's');
    parent.appendChild(t);
  }
}

export function sheen(parent, [x0, y0, x1, y1], { d = 7, dl = 1, opacity = 0.7, radius = 0 } = {}) {
  const s = document.createElement('div');
  s.className = 'sheen';
  Object.assign(s.style, { left: x0 * 100 + '%', top: y0 * 100 + '%', width: (x1 - x0) * 100 + '%', height: (y1 - y0) * 100 + '%', opacity, borderRadius: radius });
  s.style.setProperty('--d', d + 's'); s.style.setProperty('--dl', dl + 's');
  parent.appendChild(s);
  return s;
}

export function flames(parent, pts, { size = 70 } = {}) {
  return pts.map(([x, y, s]) => {
    const f = document.createElement('i');
    f.className = 'flame';
    f.style.setProperty('--x', x); f.style.setProperty('--y', y); f.style.setProperty('--s', s || size);
    f.style.setProperty('--d', (1.6 + Math.random() * 1.2).toFixed(2) + 's');
    f.style.animationDelay = `${(-Math.random() * 2).toFixed(2)}s, ${(-Math.random() * 1.3).toFixed(2)}s`;
    parent.appendChild(f);
    return f;
  });
}

/** A circular "window" onto part of the art (for buttons that need to press in). */
export function artCrop(parent, src, cx, cy, r, ratio = 16 / 9) {
  const d = document.createElement('div');
  d.className = 'abs crop';
  Object.assign(d.style, {
    left: `calc(${cx * 100}% - var(--bw) * ${r})`, top: `calc(${cy * 100}% - var(--bw) * ${r})`,
    width: `calc(var(--bw) * ${2 * r})`, height: `calc(var(--bw) * ${2 * r})`, borderRadius: '50%', overflow: 'hidden',
    backgroundImage: `url(${src})`, backgroundSize: 'var(--bw) var(--bh)',
    backgroundPosition: `calc(var(--bw) * ${-(cx - r)}) calc(var(--bw) * ${-(cy * ratio - r)})`,
  });
  parent.appendChild(d);
  return d;
}
