import { gsap } from 'gsap';
import { L, onLayout } from './core/layout.js';
import { reduced } from './core/textfx.js';
import { el } from './scenes/common.js';

// After the names, the invitation becomes a smoothly scrolling page of two full-screen pages:
//   1. the invitation (fills the screen; nothing else is visible while you read it)
//   2. the date page, hidden behind a full-screen 9:16 curtain
// The pages overlap a little and the invitation's lower edge fades into the next page while
// scrolling, so the move between them is one seamless glide. One scroll = one page; a finger drags
// the page 1:1 and it settles with an eased glide. Past the bottom the lift doors close; past the top
// goes back to the ballroom door.
const BLEND = 0.16;

export function createColumn(app) {
  const wrap = el('div', 'column', app.stage, { style: { position: 'absolute', inset: 0, overflow: 'hidden', display: 'none', zIndex: 4, background: 'var(--blush)' } });
  const inner = el('div', '', wrap, { style: { position: 'absolute', left: 0, top: 0, width: '100%', willChange: 'transform' } });
  const s5 = () => app.scenes[5], s6 = () => app.scenes[6], s7 = () => app.scenes[7];

  const col = { active: false, wrap, cur: 0, target: 0, max: 0, pages: { p5: 0, p7: 0, h: 0 } };
  let raf = 0, last = 0, restAt = 0, over = 0, dragMode = null, dragStart = 0, wheelLock = 0;
  const listeners = new Set();
  col.onScroll = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

  function measure() {
    const h = L.fh, p = col.pages;
    p.h = h; p.p5 = 0; p.p7 = Math.round(h * (1 - BLEND));
    col.max = p.p7;
    const place = (root, top, z) => {
      root.style.inset = 'auto';
      Object.assign(root.style, { position: 'absolute', left: '0px', top: top + 'px', width: L.fw + 'px', height: h + 'px', zIndex: z });
    };
    place(s5().root, p.p5, 3);
    place(s7().root, p.p7, 1);
    place(s6().root, p.p7, 2);
    inner.style.height = p.p7 + h + 'px';
    s6().layout && s6().layout();
    s5().layout && s5().layout();
    s7().layout && s7().layout();
  }
  onLayout(() => { if (col.active) { measure(); col.target = col.target > 0 ? col.max : 0; col.cur = col.target; apply(); } });

  const mask = (on) => { const m = on ? `linear-gradient(180deg, #000 ${(1 - BLEND * 1.9) * 100}%, transparent 100%)` : ''; s5().root.style.webkitMaskImage = m; s5().root.style.maskImage = m; };
  let masked = false;
  function apply() {
    inner.style.transform = `translate3d(0, ${-col.cur}px, 0)`;
    const between = col.cur > 0.5 && col.cur < col.max - 0.5;
    if (between !== masked) { masked = between; mask(between); }
    // once the date page has fully arrived, the invitation's overlapping edge drops behind it
    const z = col.cur >= col.max - 0.5 ? '0' : '3';
    if (s5().root.style.zIndex !== z) s5().root.style.zIndex = z;
    // the invitation softly recedes as the curtain rises into place (a dissolve, not a hard cut)
    const t = col.max ? col.cur / col.max : 0;
    s5().root.style.opacity = String(1 - 0.45 * t);
    s5().root.style.transform = t > 0.001 ? `scale(${1 - 0.04 * t})` : '';
    s5().root.style.transformOrigin = '50% 100%';
    listeners.forEach((fn) => fn(col));
  }
  function loop(now) {
    if (!col.active) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 1 / 60); last = now;
    const k = 1 - Math.pow(1 - 0.085, dt * 60);       // gentle glide (lerp 0.085 per 60 fps frame)
    const d = col.target - col.cur;
    const was = col.cur;
    col.cur = Math.abs(d) < 0.4 ? col.target : col.cur + d * k;
    if (was !== col.cur && col.cur === col.target) restAt = performance.now();
    apply();
    raf = requestAnimationFrame(loop);
  }

  /** at: 'top' | 'bottom' */
  col.enter = (at = 'top') => {
    if (!col.active) {
      [s5(), s7(), s6()].forEach((s) => { inner.appendChild(s.root); s.root.classList.add('on'); gsap.set(s.root, { clearProps: 'transform,opacity' }); });
      col.active = true;
      wrap.style.display = 'block';
    }
    measure();
    col.target = col.cur = at === 'bottom' ? col.max : 0;
    restAt = performance.now(); over = 0;
    apply();
    cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
  };
  col.exit = () => {
    if (!col.active) return;
    col.active = false;
    cancelAnimationFrame(raf);
    mask(false); masked = false;
    s5().root.style.opacity = ''; s5().root.style.transform = '';
    [s5(), s6(), s7()].forEach((s) => {
      app.stage.appendChild(s.root);
      s.root.classList.remove('on');
      ['position', 'left', 'top', 'width', 'height', 'inset', 'zIndex'].forEach((k) => { s.root.style[k] = ''; });
      s.leave && s.leave();
    });
    wrap.style.display = 'none';
    gsap.set(wrap, { clearProps: 'opacity' });
    inner.style.transform = '';
    listeners.forEach((fn) => fn(col));
  };
  col.go = (page) => { col.target = page === 'bottom' ? col.max : 0; if (reduced()) col.cur = col.target; };

  // ── input
  const atBottom = () => col.target >= col.max && col.cur >= col.max - 1;
  const atTop = () => col.target <= 0 && col.cur <= 1;
  col.canEnd = () => true;
  function pageStep(dir) {
    if (dir > 0) {
      if (col.target < col.max) { col.go('bottom'); return; }
      if (!atBottom() || performance.now() - restAt < 500) return;
      if (s6().state === 'closed') { s6().activate(); return; }          // scroll on → the curtain opens royally
      if (s7().state === 'scratch') { s7().activate(); restAt = performance.now(); return; } // scroll on → the date is revealed
      if (col.onEnd && col.canEnd()) col.onEnd();
    } else if (dir < 0) {
      if (col.target > 0) { col.go('top'); return; }
      if (atTop() && performance.now() - restAt > 600 && col.onStart) col.onStart();
    }
  }
  col.wheel = (e) => {
    if (!col.active || app.modal) return false;
    if (app.busy) return true;
    const now = performance.now();
    const k = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? L.fh : 1;
    const dy = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * k;
    // one scroll gesture = one page; trackpad inertia after it is ignored
    if (now < wheelLock) { wheelLock = Math.max(wheelLock, now + 180); return true; }
    over += dy;
    if (Math.abs(over) < 30) return true;
    const dir = Math.sign(over); over = 0;
    wheelLock = now + 650;
    pageStep(dir);
    return true;
  };
  col.step = (dir) => { if (col.active && !app.busy) pageStep(dir === 'up' ? 1 : dir === 'down' ? -1 : 0); };

  col.drag = {
    start(e) {
      if (!col.active || app.busy || app.modal) return false;
      const settledBottom = col.target >= col.max && Math.abs(col.cur - col.max) < 2;
      dragMode = null;
      if (settledBottom) dragMode = (s6().claim && s6().claim(e)) || (s7().claim && s7().claim(e)) || null;
      if (dragMode) return true;
      dragMode = 'scroll';
      dragStart = col.target;
      col.cur = col.target;
      return true;
    },
    move(dx, dy, e) {
      if (dragMode === 'curtain') { s6().gesture.move(dx, dy, e); return; }
      if (dragMode === 'scratch') { s7().gesture.move(dx, dy, e); return; }
      col.target = Math.max(0, Math.min(col.max, dragStart - dy)); col.cur = col.target;
    },
    end(dx, dy, vx, vy, e, cancelled) {
      const mode = dragMode; dragMode = null;
      if (mode === 'curtain') { s6().gesture.end(dx, dy, vx, vy, e, cancelled); return; }
      if (mode === 'scratch') { s7().gesture.end(dx, dy, vx, vy, e, cancelled); return; }
      if (Math.hypot(dx, dy) < 10) { // a tap
        if (col.target >= col.max && s6().state === 'closed') s6().activate();
        return;
      }
      if (dragStart >= col.max && dy < -60 && Math.abs(dy) > Math.abs(dx)) {
        col.target = col.max;
        if (performance.now() - restAt > 400) {
          if (s7().state === 'scratch') s7().activate();
          else if (col.canEnd()) col.onEnd && col.onEnd();
        }
        return;
      }
      if (dragStart <= 0 && dy > 60 && Math.abs(dy) > Math.abs(dx)) { col.target = 0; if (performance.now() - restAt > 400) col.onStart && col.onStart(); return; }
      // settle on a page: follow the flick direction, else the nearer page
      const flickDown = vy < -0.25 || dy < -L.fh * 0.15, flickUp = vy > 0.25 || dy > L.fh * 0.15;
      col.target = flickDown ? col.max : flickUp ? 0 : (col.target > col.max / 2 ? col.max : 0);
    },
    cancel() { dragMode = null; },
  };
  return col;
}
