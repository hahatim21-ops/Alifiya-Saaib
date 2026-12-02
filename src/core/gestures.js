// One gesture layer for touch, mouse, wheel/trackpad and keyboard.
// Emits intents:  tap {x,y,target} · swipe {dir: up|down|left|right} · key 'activate'
// A scene may claim a pointer drag (pan scrub, pull) through setDragHandler().
const handlers = { tap: new Set(), swipe: new Set(), activate: new Set(), any: new Set() };
let dragHandler = null;
let active = null;
let wheelAcc = { x: 0, y: 0 }, wheelLockUntil = 0, wheelIdle = 0, wheelTimer = 0;

export const on = (type, fn) => { handlers[type].add(fn); return () => handlers[type].delete(fn); };
const emit = (type, e) => { handlers.any.forEach((f) => f(type, e)); handlers[type].forEach((f) => f(e)); };

/** handler: { start(e) -> boolean (claim), move(dx, dy, e), end(dx, dy, vx, vy, e) } */
export function setDragHandler(h) { dragHandler = h; }

/** Raw wheel access (smooth scrolling); return true to consume the event. */
let wheelHook = null;
export function setWheelHook(fn) { wheelHook = fn; }

function frameXY(e) {
  const r = document.getElementById('frame').getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
}

export function initGestures() {
  const root = document.getElementById('app');

  root.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    if (e.target.closest('button, a')) return; // real controls handle themselves
    const p = frameXY(e);
    active = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), lx: e.clientX, ly: e.clientY, lt: performance.now(), vx: 0, vy: 0, fx: p.x, fy: p.y, claimed: false, target: e.target };
    if (dragHandler && dragHandler.start && dragHandler.start({ ...p, target: e.target, pointerType: e.pointerType })) {
      active.claimed = true;
    }
    try { root.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
  });

  root.addEventListener('pointermove', (e) => {
    if (!active || e.pointerId !== active.id) return;
    const now = performance.now();
    const dt = Math.max(1, now - active.lt);
    active.vx = 0.7 * active.vx + 0.3 * ((e.clientX - active.lx) / dt);
    active.vy = 0.7 * active.vy + 0.3 * ((e.clientY - active.ly) / dt);
    active.lx = e.clientX; active.ly = e.clientY; active.lt = now;
    if (active.claimed && dragHandler) dragHandler.move(e.clientX - active.x0, e.clientY - active.y0, e);
  });

  const finish = (e, cancelled) => {
    if (!active || e.pointerId !== active.id) return;
    const a = active; active = null;
    const dx = e.clientX - a.x0, dy = e.clientY - a.y0;
    const dt = performance.now() - a.t0;
    if (a.claimed && dragHandler) { dragHandler.end(dx, dy, a.vx, a.vy, e, cancelled); return; }
    if (cancelled) return;
    const dist = Math.hypot(dx, dy);
    if (dist < 12 && dt < 600) { emit('tap', { x: a.fx, y: a.fy, target: a.target }); return; }
    const fast = Math.hypot(a.vx, a.vy) > 0.35;
    if (dist > 70 || (dist > 28 && fast)) {
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
      emit('swipe', { dir, source: 'touch' });
    }
  };
  root.addEventListener('pointerup', (e) => finish(e, false));
  root.addEventListener('pointercancel', (e) => finish(e, true));

  // wheel / trackpad: one step per gesture, then lock until the inertia dies down
  root.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (wheelHook && wheelHook(e)) return;
    const now = performance.now();
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => { wheelAcc = { x: 0, y: 0 }; wheelIdle = 0; }, 260);
    if (now < wheelLockUntil) { wheelLockUntil = Math.max(wheelLockUntil, now + 260); return; }
    const k = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1;
    wheelAcc.x += e.deltaX * k; wheelAcc.y += e.deltaY * k;
    const T = 46;
    if (Math.abs(wheelAcc.y) > T || Math.abs(wheelAcc.x) > T) {
      const dir = Math.abs(wheelAcc.x) > Math.abs(wheelAcc.y) ? (wheelAcc.x > 0 ? 'left' : 'right') : (wheelAcc.y > 0 ? 'up' : 'down');
      wheelAcc = { x: 0, y: 0 };
      wheelLockUntil = now + 800;
      emit('swipe', { dir, source: 'wheel' });
    }
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('button, a') && (e.key === 'Enter' || e.key === ' ')) return;
    const map = { ArrowDown: 'up', PageDown: 'up', ArrowUp: 'down', PageUp: 'down', ArrowRight: 'left', ArrowLeft: 'right' };
    if (map[e.key]) { e.preventDefault(); emit('swipe', { dir: map[e.key], source: 'key' }); return; }
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); emit('activate', { source: 'key' }); }
  });

  // stop browser gestures: double-tap zoom, pinch, context menu, iOS rubber band
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => { if (!e.target.closest('a')) e.preventDefault(); });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || !e.target.closest('.scrollable')) e.preventDefault(); }, { passive: false });
}
