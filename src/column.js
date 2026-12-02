import { gsap } from 'gsap';
import { M } from './core/assets.js';
import { L, onLayout } from './core/layout.js';
import { reduced } from './core/textfx.js';
import { el } from './scenes/common.js';

// After the names, the invitation becomes one long, smoothly scrolling page (like the reference):
//   invitation (9:16, fitted to the width) → curtain band (the whole landscape curtain) → date page.
// Every page is fitted to the frame's width, so nothing is cropped and there is never empty space:
// the next page is always right there. Scrolling is eased (Lenis-style lerp); a finger drags it 1:1
// and lets go with momentum. Scrolling past the bottom closes the lift doors; past the top goes back.
const CURTAIN_ASPECT = (M.s6 && M.s6.aspect) || 1671 / 941;

export function createColumn(app) {
  const wrap = el('div', 'column', app.stage, { style: { position: 'absolute', inset: 0, overflow: 'hidden', display: 'none', zIndex: 4, background: 'var(--blush)' } });
  const inner = el('div', '', wrap, { style: { position: 'absolute', left: 0, top: 0, width: '100%', willChange: 'transform' } });
  const s5 = () => app.scenes[5], s6 = () => app.scenes[6], s7 = () => app.scenes[7];

  const col = {
    active: false, wrap, cur: 0, target: 0, max: 0, bandK: 1,   // bandK: 1 = curtain band open in the page, 0 = collapsed away
    pages: { p5: 0, band: 0, p7: 0, ph: 0, bh: 0, total: 0 },
  };
  let raf = 0, last = 0, overDown = 0, overUp = 0, restAt = 0, dragMode = null, dragStart = 0, listeners = new Set();
  col.onScroll = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

  let sizedFor = '';
  function setVars(root, w, h) {
    const st = root.style;
    st.setProperty('--bw', w + 'px'); st.setProperty('--bh', h + 'px');
    st.setProperty('--bx', '0px'); st.setProperty('--by', '0px'); st.setProperty('--u', w / 1080 + 'px');
  }
  function measure() {
    const fw = L.fw, ph = fw * 16 / 9, full = fw / CURTAIN_ASPECT, bh = full * col.bandK;
    const p = col.pages;
    p.ph = ph; p.bh = bh; p.p5 = 0; p.band = ph; p.p7 = ph + bh; p.total = ph * 2 + bh;
    col.max = Math.max(0, p.total - L.fh);
    const place = (root, top, h) => {
      Object.assign(root.style, { position: 'absolute', left: 0, right: 'auto', bottom: 'auto', top: top + 'px', width: fw + 'px', height: h + 'px', inset: 'auto', zIndex: 'auto' });
      root.style.left = '0px'; root.style.top = top + 'px';
      setVars(root, fw, h);
    };
    place(s5().root, p.p5, ph);
    place(s6().root, p.band, bh);
    place(s7().root, p.p7, ph);
    s5().root.style.zIndex = 3; s6().root.style.zIndex = 2; s7().root.style.zIndex = 1;
    inner.style.height = p.total + 'px';
    if (sizedFor !== fw + 'x' + L.fh) { s6().layoutBand && s6().layoutBand(fw, full); sizedFor = fw + 'x' + L.fh; }
    s5().layout && s5().layout();
    s7().layout && s7().layout();
  }
  onLayout(() => { if (col.active) { measure(); clamp(); apply(); } });

  const clamp = () => { col.target = Math.max(0, Math.min(col.max, col.target)); };
  function apply() {
    inner.style.transform = `translate3d(0, ${-col.cur}px, 0)`;
    listeners.forEach((fn) => fn(col));
  }
  function loop(now) {
    if (!col.active) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 1 / 60); last = now;
    const k = 1 - Math.pow(1 - 0.12, dt * 60);          // lerp 0.12 per 60 fps frame, frame-rate independent
    const d = col.target - col.cur;
    const was = col.cur;
    col.cur = Math.abs(d) < 0.3 ? col.target : col.cur + d * k;
    if (was !== col.cur && (col.cur >= col.max - 0.5 || col.cur <= 0.5)) restAt = performance.now();
    if (col.cur !== col.target || listeners.size) apply();
    raf = requestAnimationFrame(loop);
  }

  /** Enter scroll mode. at: 'top' | 'band' | 'bottom' | number (px). */
  col.enter = (at = 'top') => {
    col.bandK = s6().state === 'closed' ? 1 : 0;
    if (!col.active) {
      [s5(), s6(), s7()].forEach((s) => { inner.appendChild(s.root); s.root.classList.add('on'); gsap.set(s.root, { clearProps: 'transform,opacity' }); });
      col.active = true;
      wrap.style.display = 'block';
    }
    measure();
    const p = col.pages;
    const pos = at === 'top' ? 0 : at === 'band' ? p.band + p.bh / 2 - L.fh / 2 : at === 'bottom' ? col.max : at;
    col.target = col.cur = Math.max(0, Math.min(col.max, pos));
    overDown = overUp = 0; restAt = performance.now();
    apply();
    cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
  };
  col.exit = () => {
    if (!col.active) return;
    col.active = false;
    cancelAnimationFrame(raf);
    [s5(), s6(), s7()].forEach((s) => {
      app.stage.appendChild(s.root);
      s.root.classList.remove('on');
      ['position', 'left', 'top', 'width', 'height', 'right', 'bottom', 'inset', 'zIndex'].forEach((k) => { s.root.style[k] = ''; });
      ['--bw', '--bh', '--bx', '--by', '--u'].forEach((v) => s.root.style.removeProperty(v));
      s.leave && s.leave();
    });
    wrap.style.display = 'none';
    gsap.set(wrap, { clearProps: 'opacity' });
    inner.style.transform = '';
    listeners.forEach((fn) => fn(col));
  };
  /** After the curtain parts: its slot folds away while the view glides down, so the invitation
   *  flows straight into the date page. */
  col.collapseBand = () => {
    const from = col.cur;
    gsap.to(col, { bandK: 0, duration: reduced() ? 0.3 : 1.2, ease: 'power2.inOut', onUpdate: () => {
      measure();
      col.target = Math.min(col.max, col.pages.p7);
      void from;
    }, onComplete: () => { measure(); col.target = Math.min(col.max, col.pages.p7); restAt = performance.now(); } });
  };
  col.scrollTo = (pos, dur = 1.1) => {
    col.target = Math.max(0, Math.min(col.max, pos));
    if (reduced()) col.cur = col.target;
    void dur;
  };

  // ── input
  const atBottom = () => col.target >= col.max - 2 && col.cur >= col.max - 6;
  const atTop = () => col.target <= 2 && col.cur <= 6;
  function overscroll(delta) {
    // a deliberate scroll past either end (after the page has come to rest there) moves on
    const now = performance.now();
    // (the page must have settled at the end for a moment, so momentum alone never carries you on)
    if (delta > 0 && atBottom()) {
      if (now - restAt < 700) { restAt = Math.max(restAt, now - 700 + 120); return; }
      overDown += delta;
      if (overDown > 200) { overDown = 0; col.onEnd && col.onEnd(); }
    } else if (delta < 0 && atTop()) {
      if (now - restAt < 700) { restAt = Math.max(restAt, now - 700 + 120); return; }
      overUp -= delta;
      if (overUp > 200) { overUp = 0; col.onStart && col.onStart(); }
    } else {
      overDown = overUp = 0;
    }
  }
  col.wheel = (e) => {
    if (!col.active || app.modal) return false;
    if (app.busy) return true;
    const k = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? L.fh : 1;
    const dy = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * k;
    const before = col.target;
    col.target += dy;
    clamp();
    if (col.target === before) overscroll(dy); else { overDown = overUp = 0; restAt = performance.now(); }
    return true;
  };
  col.step = (dir) => { // keys / swipes from outside the drag router
    if (!col.active || app.busy) return;
    const dy = dir === 'up' ? L.fh * 0.75 : dir === 'down' ? -L.fh * 0.75 : 0;
    if (!dy) return;
    const before = col.target;
    col.target += dy; clamp();
    if (col.target === before) { restAt = 0; overscroll(dy > 0 ? 200 : -200); } else restAt = performance.now();
  };
  // pointer: the curtain band may claim the gesture (pull the strings); otherwise it scrolls
  col.drag = {
    start(e) {
      if (!col.active || app.busy || app.modal) return false;
      const band = s6();
      dragMode = band.claim ? band.claim(e) : null;
      if (dragMode) return true;
      dragMode = 'scroll';
      dragStart = col.target;
      col.cur = col.target;
      return true;
    },
    move(dx, dy, e) {
      if (dragMode && dragMode !== 'scroll') { s6().gesture.move(dx, dy, e); return; }
      col.target = dragStart - dy; clamp(); col.cur = col.target;
    },
    end(dx, dy, vx, vy, e, cancelled) {
      const mode = dragMode; dragMode = null;
      if (mode && mode !== 'scroll') { s6().gesture.end(dx, dy, vx, vy, e, cancelled); return; }
      if (Math.hypot(dx, dy) < 10) { // a tap
        const f = document.getElementById('frame').getBoundingClientRect();
        s6().tapAt && s6().tapAt(e.clientX - f.left, e.clientY - f.top);
        return;
      }
      const before = col.target;
      col.target -= vy * 320; clamp();               // momentum
      if (dragStart <= 2 && dy > 90 && before <= 2) col.onStart && col.onStart();
      else if (dragStart >= col.max - 2 && dy < -90 && before >= col.max - 2) col.onEnd && col.onEnd();
      restAt = performance.now();
    },
    cancel() { dragMode = null; },
  };
  col.visible = (top, h) => { const y0 = top - col.cur; return y0 < L.fh && y0 + h > 0; };
  return col;
}
