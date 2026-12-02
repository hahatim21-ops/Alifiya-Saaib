// Stage geometry. The "frame" is the visible viewport (or a centred 9:16 column on wide screens);
// the "board" is the 9:16 art board that covers the frame. Everything art-anchored uses board units.
const ART = 9 / 16;
const listeners = new Set();

export const L = { vw: 0, vh: 0, fw: 0, fh: 0, bw: 0, bh: 0, bx: 0, by: 0, u: 1, dpr: 1, column: false };

export function computeLayout() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const column = vw / vh > 0.6; // wider than ~3:5 → show a 9:16 column with blurred sides
  const fh = vh;
  const fw = column ? Math.min(vw, Math.round(vh * ART)) : vw;
  const bw = Math.max(fw, fh * ART);
  const bh = bw / ART;
  Object.assign(L, {
    vw, vh, fw, fh, bw, bh,
    bx: (fw - bw) / 2,
    by: (fh - bh) / 2,
    u: bw / 1080,
    dpr: Math.min(window.devicePixelRatio || 1, 3),
    column,
  });
  const app = document.getElementById('app');
  const s = app.style;
  s.setProperty('--fw', fw + 'px');
  s.setProperty('--fh', fh + 'px');
  s.setProperty('--bw', bw + 'px');
  s.setProperty('--bh', bh + 'px');
  s.setProperty('--bx', L.bx + 'px');
  s.setProperty('--by', L.by + 'px');
  s.setProperty('--u', L.u + 'px');
  app.classList.toggle('column', column);
  listeners.forEach((fn) => fn(L));
  return L;
}

export function onLayout(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/** board (0..1) → frame px */
export const bx = (u) => L.bx + u * L.bw;
export const by = (v) => L.by + v * L.bh;

/** Visible board range (0..1) inside the frame — used to keep text inside the viewport. */
export function visibleBoard() {
  return {
    u0: Math.max(0, -L.bx / L.bw), u1: Math.min(1, (L.fw - L.bx) / L.bw),
    v0: Math.max(0, -L.by / L.bh), v1: Math.min(1, (L.fh - L.by) / L.bh),
  };
}

let raf = 0;
export function initLayout() {
  computeLayout();
  const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(computeLayout); };
  window.addEventListener('resize', schedule);
  window.addEventListener('orientationchange', () => setTimeout(computeLayout, 250));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', schedule);
}
