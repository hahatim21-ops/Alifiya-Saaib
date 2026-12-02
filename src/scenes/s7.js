import { gsap } from 'gsap';
import config from '../config.js';
import { L } from '../core/layout.js';
import { twinkles } from '../core/ambient.js';
import * as audio from '../core/audio.js';
import * as fx from '../core/textfx.js';
import { scaffold, lazyImg, el, hint, onion, letter, fitGroup } from './common.js';

// Date page (behind the curtain). When the curtain opens, "Inshallah on" writes itself and a gold foil
// sits over the date — scratch it to reveal "25th December 2026"; then the time, venue and the
// calendar / directions / style-guide buttons appear.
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

  const group = el('div', 'abs', board, { style: { inset: 0, pointerEvents: 'none' } });
  const T = (n, k) => letter(group, 's7', n, k);
  const inshallah = T('inshallah', 'script');
  const date = [T('day'), T('th'), T('year'), T('month', 'script')].filter(Boolean);
  const time = T('time');
  const venue = [T('venue1'), T('venue2')].filter(Boolean);
  const words = [inshallah, ...date, time, ...venue].filter(Boolean);

  // ── gold foil over the date
  const U = date.map((b) => b.rect);
  const pad = [0.045, 0.012];
  const fr = [Math.min(...U.map((r) => r[0])) - pad[0], Math.min(...U.map((r) => r[1])) - pad[1], Math.max(...U.map((r) => r[2])) + pad[0], Math.max(...U.map((r) => r[3])) + pad[1]];
  const foil = el('canvas', 'abs foil', group, { 'aria-label': 'Scratch to reveal the date', role: 'img', style: {
    left: fr[0] * 100 + '%', top: fr[1] * 100 + '%', width: (fr[2] - fr[0]) * 100 + '%', height: (fr[3] - fr[1]) * 100 + '%',
  } });
  const fctx = foil.getContext('2d');
  let fw = 0, fh = 0, lastP = null, moves = 0, lastSfx = 0, foilOn = false;
  function paintFoil() {
    const k = Math.min(2, L.dpr);
    fw = foil.width = Math.round((fr[2] - fr[0]) * L.bw * k);
    fh = foil.height = Math.round((fr[3] - fr[1]) * L.bh * k);
    const c = fctx;
    c.globalCompositeOperation = 'source-over';
    const r = fh * 0.22;
    const rr = (x, y, w, h) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    rr(0, 0, fw, fh); c.save(); c.clip();
    const g = c.createLinearGradient(0, 0, fw, fh);
    g.addColorStop(0, '#e8d3a2'); g.addColorStop(0.25, '#f7ebc8'); g.addColorStop(0.5, '#cfaa63'); g.addColorStop(0.75, '#f3e2b6'); g.addColorStop(1, '#c49a55');
    c.fillStyle = g; c.fillRect(0, 0, fw, fh);
    for (let i = 0; i < fw * fh / 90; i++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(255,250,230,.35)' : 'rgba(120,85,30,.12)'; c.fillRect(Math.random() * fw, Math.random() * fh, k, k); }
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * fw, y = Math.random() * fh, s2 = (1 + Math.random() * 2.5) * k;
      const gg = c.createRadialGradient(x, y, 0, x, y, s2 * 3); gg.addColorStop(0, 'rgba(255,255,245,.95)'); gg.addColorStop(1, 'rgba(255,255,245,0)');
      c.fillStyle = gg; c.fillRect(x - s2 * 3, y - s2 * 3, s2 * 6, s2 * 6);
    }
    c.restore();
    c.lineWidth = 2 * k; c.strokeStyle = 'rgba(255,248,225,.9)'; rr(6 * k, 6 * k, fw - 12 * k, fh - 12 * k); c.stroke();
    c.fillStyle = 'rgba(92,62,24,.9)'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const fs = Math.min(fh * 0.13, fw * 0.052);
    c.font = `700 ${fs}px "Cormorant Garamond", Georgia, serif`;
    if (c.letterSpacing !== undefined) c.letterSpacing = `${fs * 0.28}px`;
    c.fillText(t7.scratch.toUpperCase(), fw / 2, fh * 0.42);
    c.font = `400 ${fs * 1.9}px "Pinyon Script", cursive`;
    if (c.letterSpacing !== undefined) c.letterSpacing = '0px';
    c.fillText(t7.scratchSub, fw / 2, fh * 0.64);
    foil.style.visibility = ''; // inherit from the page — never force it visible over other scenes
    gsap.set(foil, { opacity: 1, scale: 1 });
  }
  function scratchAt(cx, cy) {
    const r = foil.getBoundingClientRect();
    const x = ((cx - r.left) / r.width) * fw, y = ((cy - r.top) / r.height) * fh;
    const c = fctx;
    c.globalCompositeOperation = 'destination-out'; c.lineCap = 'round'; c.lineJoin = 'round';
    c.lineWidth = Math.max(fw, fh) * 0.11;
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
    if (clear / tot > 0.52) revealDate();
  }

  // ── buttons in the reference style
  const actions = el('div', 'abs', group, { style: { pointerEvents: 'auto', display: config.showActions ? 'flex' : 'none', gap: '10px', justifyContent: 'center', flexWrap: 'wrap', alignContent: 'flex-start' } });
  const cal = el('a', 'pearl-btn sage', actions, { href: '#', role: 'button', html: `<span>${t7.calendar}</span>` });
  const dir = el('a', 'pearl-btn', actions, { href: config.links.maps, target: '_blank', rel: 'noopener', html: `<span>${t7.directions}</span>` });
  el('div', '', actions, { style: { flexBasis: '100%', height: 0 } });
  const sg = el('a', 'pearl-btn', actions, { href: '#', role: 'button', html: `<span>${t7.styleGuide}</span>` });
  cal.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (isApple()) { const a = document.createElement('a'); a.href = icsHref(); a.download = 'alfiya-saaib-wedding.ics'; a.click(); }
    else window.open(gcal(), '_blank', 'noopener');
  });
  dir.addEventListener('click', (e) => e.stopPropagation());
  sg.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); app.openStyleGuide(); });

  function layout() {
    fitGroup(group, words);
    // buttons: laid out across the visible width, just under the venue
    const vb = venue[1] ? venue[1].rect[3] : 0.63;
    const vis0 = Math.max(0, -L.bx / L.bw), vis1 = Math.min(1, (L.fw - L.bx) / L.bw);
    Object.assign(actions.style, { left: (vis0 + 12 / L.bw) * 100 + '%', width: (vis1 - vis0 - 24 / L.bw) * 100 + '%', top: (vb + 0.022) * 100 + '%' });
    if (foilOn || state === 'hidden') paintFoil();
  }

  const tip = hint(t7.hint, 'down');
  const scratchTip = hint(t7.scratchHint);
  let state = 'idle';

  function revealDate() {
    if (!foilOn) return;
    foilOn = false; state = 'revealing';
    scratchTip.hide();
    audio.play('shimmer', { volume: 0.6 }); audio.play('ding');
    gsap.to(foil, { opacity: 0, scale: 1.04, duration: 0.7, ease: 'sine.out', onComplete: () => { foil.style.visibility = 'hidden'; } });
    fx.sequence((q) => {
      q.add(fx.capsImg(time), 0.35);
      q.add(fx.capsImg(venue, { stagger: 0.25 }), 0.75);
      q.call(() => { actions.style.pointerEvents = 'auto'; }, null, 1.5);
      q.add(fx.fadeIn(actions, { dur: 0.8 }), 1.5);
    }).eventCallback('onComplete', () => { state = 'ready'; });
  }

  const scene = {
    id: 7, root, rig: s.rig, cam, board, backdrop: 's7', tip, scratchTip,
    get state() { return state; },
    /** under the curtain: foil over the date, everything else waits */
    reset() {
      state = 'hidden'; foilOn = false;
      gsap.killTweensOf([cam, s.rig, foil, actions, ...words]);
      gsap.set(s.rig, { x: 0, y: 0, opacity: 1 });
      gsap.set(cam, { scale: 1, x: 0, y: 0 });
      fx.hideAll(words);
      fx.showAll(date);
      gsap.set(actions, { opacity: 0 });
      actions.style.pointerEvents = 'none';   // hidden buttons must never catch a touch (e.g. pulling the strings)
      if (L.bw) paintFoil();
      tip.set(0); scratchTip.set(0);
    },
    /** the curtain is opening: write "Inshallah on" and offer the foil */
    begin() {
      if (state !== 'hidden') return;
      state = 'scratch';
      fx.sequence((q) => { q.add(fx.scriptImg(inshallah, { dur: 1.4 }), 0.6); });
      foilOn = true; lastP = null; moves = 0;
    },
    settle() {
      scene.reset();
      root.classList.add('on');
      layout();
      fx.showAll(words);
      gsap.set(actions, { opacity: 1 });
      actions.style.pointerEvents = 'auto';
      foil.style.visibility = 'hidden'; foilOn = false;
      state = 'ready';
    },
    claim(e) {
      if (!foilOn) return null;
      const r = foil.getBoundingClientRect(), f = document.getElementById('frame').getBoundingClientRect();
      const x = e.x + f.left, y = e.y + f.top;
      if (x < r.left - 10 || x > r.right + 10 || y < r.top - 10 || y > r.bottom + 10) return null;
      lastP = null; scratchAt(x, y);
      return 'scratch';
    },
    gesture: {
      move(dx, dy, e) { if (foilOn) scratchAt(e.clientX, e.clientY); },
      end() { lastP = null; if (foilOn) measure(); },
    },
    activate() { if (foilOn) revealDate(); },
    enter() { root.classList.add('on'); layout(); },
    showBack() { scene.settle(); },
    leave() { tip.set(0); scratchTip.set(0); },
    isNext: () => false,
    isPrev: () => false,
    layout,
  };
  scene.reset();
  return scene;
}
