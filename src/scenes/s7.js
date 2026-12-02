import { gsap } from 'gsap';
import config from '../config.js';
import { L, onLayout, visibleBoard } from '../core/layout.js';
import { twinkles } from '../core/ambient.js';
import * as audio from '../core/audio.js';
import * as fx from '../core/textfx.js';
import { scaffold, lazyImg, el, hint, onion, letter, fitGroup } from './common.js';

const t7 = config.text.s7;
const ev = config.event;

function icsHref() {
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Alfiya & Saaib//Invitation//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:alfiya-saaib-20261225@invite`, `DTSTAMP:20261101T000000Z`,
    `DTSTART:${ev.startUTC}`, `DTEND:${ev.endUTC}`, `SUMMARY:${ev.title}`, `LOCATION:${ev.location.replace(/,/g, '\\,')}`,
    `DESCRIPTION:${ev.details.replace(/,/g, '\\,')}`, 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);
}
const gcal = () => `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(ev.title)}&dates=${ev.startUTC}/${ev.endUTC}&location=${encodeURIComponent(ev.location)}&details=${encodeURIComponent(ev.details)}&ctz=Asia/Kolkata`;
const isApple = () => /iPhone|iPad|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document;

export function createS7(app) {
  const s = scaffold(7, app.stage);
  const { root, cam, board } = s;
  lazyImg(board, 's7');
  twinkles(board, [[0.42, 0.13, 26], [0.5, 0.09, 22], [0.57, 0.15, 24], [0.38, 0.2, 18], [0.62, 0.21, 18], [0.79, 0.29, 20], [0.75, 0.34, 16], [0.86, 0.33, 16], [0.75, 0.44, 14], [0.22, 0.03, 12], [0.6, 0.03, 12]]);
  if (app.debug) onion(board, 'o7');

  // ── the artwork's own lettering
  const group = el('div', 'abs', board, { style: { inset: 0, pointerEvents: 'none' } });
  const T = (n, k) => letter(group, 's7', n, k);
  const inshallah = T('inshallah', 'script');
  const date = [T('day'), T('th'), T('year'), T('month', 'script')].filter(Boolean);
  const time = T('time');
  const venue = [T('venue1'), T('venue2')];
  const words = [inshallah, ...date, time, ...venue].filter(Boolean);

  // ── scratch-to-reveal foil over the date
  const U = date.map((b) => b.rect);
  const pad = [0.045, 0.006];
  const fr = [Math.min(...U.map((r) => r[0])) - pad[0], Math.min(...U.map((r) => r[1])) - pad[1], Math.max(...U.map((r) => r[2])) + pad[0], Math.max(...U.map((r) => r[3])) + pad[1]];
  const foil = el('canvas', 'abs foil', group, { 'aria-label': 'Scratch to reveal the date', role: 'img', style: {
    left: fr[0] * 100 + '%', top: fr[1] * 100 + '%', width: (fr[2] - fr[0]) * 100 + '%', height: (fr[3] - fr[1]) * 100 + '%', opacity: 0,
  } });
  const fctx = foil.getContext('2d');
  let fw = 0, fh = 0, scratched = 0, foilOn = false, moves = 0, lastP = null, lastSfx = 0;

  function paintFoil() {
    const k = Math.min(2, L.dpr);
    fw = foil.width = Math.round((fr[2] - fr[0]) * L.bw * k);
    fh = foil.height = Math.round((fr[3] - fr[1]) * L.bh * k);
    const c = fctx;
    c.globalCompositeOperation = 'source-over';
    const r = fh * 0.22;
    const rr = () => { c.beginPath(); c.moveTo(r, 0); c.arcTo(fw, 0, fw, fh, r); c.arcTo(fw, fh, 0, fh, r); c.arcTo(0, fh, 0, 0, r); c.arcTo(0, 0, fw, 0, r); c.closePath(); };
    rr(); c.save(); c.clip();
    const g = c.createLinearGradient(0, 0, fw, fh);
    g.addColorStop(0, '#e8d3a2'); g.addColorStop(0.25, '#f7ebc8'); g.addColorStop(0.5, '#cfaa63'); g.addColorStop(0.75, '#f3e2b6'); g.addColorStop(1, '#c49a55');
    c.fillStyle = g; c.fillRect(0, 0, fw, fh);
    // fine metallic grain + glitter
    for (let i = 0; i < fw * fh / 90; i++) {
      c.fillStyle = Math.random() < 0.5 ? 'rgba(255,250,230,.35)' : 'rgba(120,85,30,.12)';
      c.fillRect(Math.random() * fw, Math.random() * fh, k, k);
    }
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * fw, y = Math.random() * fh, s2 = (1 + Math.random() * 2.5) * k;
      const gg = c.createRadialGradient(x, y, 0, x, y, s2 * 3);
      gg.addColorStop(0, 'rgba(255,255,245,.95)'); gg.addColorStop(1, 'rgba(255,255,245,0)');
      c.fillStyle = gg; c.fillRect(x - s2 * 3, y - s2 * 3, s2 * 6, s2 * 6);
    }
    c.restore();
    // inset border
    c.lineWidth = 2 * k; c.strokeStyle = 'rgba(255,248,225,.9)';
    c.save(); c.translate(6 * k, 6 * k); c.scale((fw - 12 * k) / fw, (fh - 12 * k) / fh); rr(); c.restore(); c.stroke();
    // label
    c.fillStyle = 'rgba(92,62,24,.9)';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const fs = Math.min(fh * 0.13, fw * 0.052);
    c.font = `700 ${fs}px "Cormorant Garamond", Georgia, serif`;
    if (c.letterSpacing !== undefined) c.letterSpacing = `${fs * 0.28}px`;
    c.fillText(t7.scratch.toUpperCase(), fw / 2, fh * 0.42);
    c.font = `400 ${fs * 1.9}px "Pinyon Script", cursive`;
    if (c.letterSpacing !== undefined) c.letterSpacing = '0px';
    c.fillText(t7.scratchSub, fw / 2, fh * 0.64);
    scratched = 0;
  }

  function scratchAt(cx, cy) {
    const r = foil.getBoundingClientRect();
    const x = ((cx - r.left) / r.width) * fw, y = ((cy - r.top) / r.height) * fh;
    const c = fctx;
    c.globalCompositeOperation = 'destination-out';
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.lineWidth = Math.max(fw, fh) * 0.11;
    c.beginPath();
    if (lastP) c.moveTo(lastP[0], lastP[1]); else c.moveTo(x - 0.1, y);
    c.lineTo(x, y); c.stroke();
    lastP = [x, y];
    const now = performance.now();
    if (now - lastSfx > 170) { audio.play('scratch', { volume: 0.7 }); lastSfx = now; }
    if (++moves % 6 === 0) measure();
  }
  function measure() {
    const step = 8;
    const d = fctx.getImageData(0, 0, fw, fh).data;
    let clear = 0, tot = 0;
    for (let y = 0; y < fh; y += step) for (let x = 0; x < fw; x += step) { tot++; if (d[(y * fw + x) * 4 + 3] < 40) clear++; }
    scratched = clear / tot;
    if (scratched > 0.52) revealDate();
  }

  // ── buttons (reference style): calendar, directions, style guide
  const actions = el('div', 'abs', group, { style: { pointerEvents: 'auto', display: config.showActions ? 'flex' : 'none', gap: '10px 10px', justifyContent: 'center', flexWrap: 'wrap', alignContent: 'flex-start' } });
  const cal = el('a', 'pearl-btn sage', actions, { href: '#', role: 'button', html: `<span>${t7.calendar}</span>` });
  const dir = el('a', 'pearl-btn', actions, { href: config.links.maps, target: '_blank', rel: 'noopener', html: `<span>${t7.directions}</span>` });
  const sg = el('a', 'pearl-btn', actions, { href: '#', role: 'button', html: `<span>${t7.styleGuide}</span>` });
  const sgRow = el('div', '', actions, { style: { flexBasis: '100%', height: 0 } });
  actions.insertBefore(sgRow, sg);
  cal.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    // Apple devices open .ics natively; elsewhere Google Calendar is the friendlier target
    if (isApple()) { const a = document.createElement('a'); a.href = icsHref(); a.download = 'alfiya-saaib-wedding.ics'; a.click(); }
    else window.open(gcal(), '_blank', 'noopener');
  });
  dir.addEventListener('click', (e) => e.stopPropagation());
  sg.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); app.openStyleGuide(); });

  function layout() {
    fitGroup(group, words);
    const v = visibleBoard();
    const vb = venue[1] ? venue[1].rect[3] : 0.63;
    // the group may be scaled; buttons are laid out in frame pixels inside the visible width
    Object.assign(actions.style, { left: (v.u0 + 12 / L.bw) * 100 + '%', width: (v.u1 - v.u0 - 24 / L.bw) * 100 + '%', top: (vb + 0.022) * 100 + '%' });
    if (foilOn) paintFoil();
  }
  onLayout(() => root.classList.contains('on') && layout());

  const tip = hint(t7.hint, 'down');
  const scratchTip = hint(t7.scratchHint);
  let state = 'idle', drift = null;

  function revealDate() {
    if (!foilOn) return;
    foilOn = false;
    state = 'revealing';
    scratchTip.hide();
    audio.play('shimmer', { volume: 0.6 });
    audio.play('ding');
    gsap.to(foil, { opacity: 0, scale: 1.04, duration: 0.7, ease: 'sine.out', onComplete: () => { foil.style.visibility = 'hidden'; } });
    const tl = fx.sequence((q) => {
      q.add(fx.capsImg(time), 0.35);
      q.add(fx.capsImg(venue, { stagger: 0.25 }), 0.75);
      q.add(fx.fadeIn(actions, { dur: 0.8 }), 1.5);
    });
    tl.eventCallback('onComplete', () => { state = 'ready'; tip.show(0.3); });
  }

  const scene = {
    id: 7, root, rig: s.rig, cam, board, backdrop: 's7', tip,
    reset() {
      state = 'idle'; drift && drift.kill();
      gsap.killTweensOf([cam, s.rig, foil, actions, ...words]);
      gsap.set(s.rig, { x: 0, y: 0, opacity: 1 });
      gsap.set(cam, { scale: 1.03, x: 0, y: 0 });
      fx.hideAll(words);
      gsap.set(actions, { opacity: 0 });
      gsap.set(foil, { opacity: 0, scale: 1 }); foil.style.visibility = 'visible';
      foilOn = false;
      tip.set(0); scratchTip.set(0);
    },
    enter() {
      root.classList.add('on');
      layout();
      state = 'revealing';
      if (!fx.reduced()) drift = gsap.to(cam, { scale: 1.0, x: -L.fw * 0.01, duration: 24, ease: 'sine.inOut', yoyo: true, repeat: -1 });
      // the foil is in place before the date is, so the date is never seen early
      paintFoil(); lastP = null; moves = 0;
      gsap.set(foil, { opacity: 1, scale: 1 }); foil.style.visibility = 'visible';
      fx.showAll(date);
      const tl = fx.sequence((q) => {
        q.add(fx.scriptImg(inshallah, { dur: 1.4 }), 0.1);
        q.fromTo(foil, { scale: 0.985 }, { scale: 1, duration: 0.6, ease: 'back.out(1.6)' }, 0.1);
      });
      tl.eventCallback('onComplete', () => { foilOn = true; state = 'scratch'; scratchTip.show(0.1); });
      return tl;
    },
    settle() {
      scene.reset();
      root.classList.add('on');
      layout();
      gsap.set(cam, { scale: 1 });
      fx.showAll(words);
      gsap.set(actions, { opacity: 1 });
      foil.style.visibility = 'hidden';
      state = 'ready';
      tip.set(1);
    },
    showBack() { scene.settle(); },
    leave() { drift && drift.kill(); tip.set(0); scratchTip.set(0); },
    // Enter / Space on the foil reveals it (accessibility)
    activate() { if (state === 'scratch') { foilOn = true; revealDate(); } },
    drag: {
      start(e) {
        if (state !== 'scratch' || !foilOn) return false;
        const r = foil.getBoundingClientRect(), f = document.getElementById('frame').getBoundingClientRect();
        const x = e.x + f.left, y = e.y + f.top;
        if (x < r.left - 10 || x > r.right + 10 || y < r.top - 10 || y > r.bottom + 10) return false;
        lastP = null; scratchAt(x, y); return true;
      },
      move(dx, dy, e) { if (foilOn) scratchAt(e.clientX, e.clientY); },
      end() { lastP = null; if (foilOn) measure(); },
      cancel() { lastP = null; },
    },
    isNext: (d) => (state === 'ready' || state === 'revealing') && d === 'up',
    isPrev: (d) => state !== 'idle' && d === 'down',
    layout,
  };
  scene.reset();
  return scene;
}
