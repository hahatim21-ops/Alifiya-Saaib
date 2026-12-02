import { gsap } from 'gsap';
import config from '../config.js';
import { L, onLayout } from '../core/layout.js';
import { twinkles } from '../core/ambient.js';
import * as audio from '../core/audio.js';
import * as fx from '../core/textfx.js';
import { scaffold, lazyImg, el, hint, onion, fitText } from './common.js';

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

  // ── text (frame layer; art-anchored positions, kept inside the visible area)
  const box = el('div', 'abs', s.overlay, { style: { inset: 0 } });
  const inshallah = el('div', 'script abs', box, { text: t7.inshallah, style: { color: 'var(--rose)' } });
  const dayWrap = el('div', 'abs', box, { style: { color: 'var(--deep)', fontFamily: 'var(--serif)', fontWeight: 500, lineHeight: 1 } });
  const roller = el('div', 'abs', dayWrap, { style: { overflow: 'hidden', height: '1em', top: 0, left: 0, WebkitMaskImage: 'linear-gradient(180deg, transparent 0, #000 18%, #000 82%, transparent 100%)', maskImage: 'linear-gradient(180deg, transparent 0, #000 18%, #000 82%, transparent 100%)' } });
  const strip = el('div', '', roller);
  const DAY = Math.max(1, Math.min(31, t7.day | 0));
  for (let i = 1; i <= DAY; i++) el('div', '', strip, { text: i === DAY ? String(i) : String(i).padStart(2, '0'), style: { height: '1em', lineHeight: '1em', textAlign: 'right' } });
  const sizer = el('div', '', dayWrap, { text: String(DAY).padStart(2, '0'), style: { visibility: 'hidden', lineHeight: '1em' } });
  const sup = el('div', 'abs', box, { text: t7.suffix, style: { color: 'var(--deep)', fontFamily: 'var(--serif)', fontStyle: 'italic', fontWeight: 600 } });
  const year = el('div', 'abs', box, { text: t7.year, style: { color: 'var(--deep)', fontFamily: 'var(--serif)', fontWeight: 500, letterSpacing: '.04em' } });
  const month = el('div', 'script abs', box, { text: t7.month, style: { color: 'var(--rose)' } });
  const time = el('div', 'caps abs', box, { text: t7.time, style: { color: 'var(--deep)', fontWeight: 500, letterSpacing: '.09em' } });
  const venue = t7.venue.map((v) => el('div', 'caps abs', box, { text: v, style: { color: 'var(--deep)', fontWeight: 500, letterSpacing: '.09em', textAlign: 'center' } }));
  const actions = el('div', 'abs', box, { style: { pointerEvents: 'auto', display: config.showActions ? 'flex' : 'none', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' } });
  const cal = el('a', 'pearl-btn', actions, { href: '#', role: 'button', html: `<svg viewBox="0 0 24 24"><rect x="4" y="5.5" width="16" height="14" rx="2.5"/><path d="M8 3.5v4M16 3.5v4M4 10h16M12 13v4M10 15h4"/></svg><span>${t7.calendar}</span>` });
  const dir = el('a', 'pearl-btn', actions, { href: config.links.maps, target: '_blank', rel: 'noopener', html: `<svg viewBox="0 0 24 24"><path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg><span>${t7.directions}</span>` });
  const wm = el('div', 'abs', box, { text: config.text.watermark, style: { font: '600 10px/1 var(--serif)', letterSpacing: '.12em', color: 'var(--warm)' } });
  cal.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    // Apple devices open .ics natively; elsewhere Google Calendar is the friendlier target
    if (isApple()) { const a = document.createElement('a'); a.href = icsHref(); a.download = 'alfiya-saaib-wedding.ics'; a.click(); }
    else window.open(gcal(), '_blank', 'noopener');
  });
  dir.addEventListener('click', (e) => e.stopPropagation());
  const all = [inshallah, dayWrap, sup, year, month, time, ...venue, actions, wm];

  function layout() {
    const u = L.u, fw = L.fw, G = 14, avail = fw - 2 * G;
    const X = (x) => L.bx + x * L.bw, Y = (v) => L.by + v * L.bh;
    const put = (e, cx, cy, align = 'c') => {
      const w = e.offsetWidth, h = e.offsetHeight;
      let left = align === 'c' ? cx - w / 2 : align === 'l' ? cx : cx - w;
      left = Math.max(G, Math.min(fw - G - w, left));
      e.style.left = Math.round(left) + 'px'; e.style.top = Math.round(cy - h / 2) + 'px';
    };
    const size = (e, px, maxW = avail) => { e.style.fontSize = px + 'px'; e.style.whiteSpace = 'nowrap'; if (e.scrollWidth > maxW) e.style.fontSize = px * maxW / e.scrollWidth * 0.98 + 'px'; };
    fitText(inshallah, 593 * u, avail); put(inshallah, X(0.497), Y(0.262));
    sizer.style.display = 'inline-block';
    dayWrap.style.fontSize = '100px'; dayWrap.style.fontSize = 100 * (226 * u) / (sizer.offsetWidth || 1) + 'px'; roller.style.width = sizer.offsetWidth + 'px';
    put(dayWrap, X(0.262), Y(0.372));
    sup.style.fontSize = parseFloat(dayWrap.style.fontSize) * 0.22 + 'px'; sup.style.left = dayWrap.offsetLeft + dayWrap.offsetWidth + 4 * u + 'px'; sup.style.top = Y(0.334) - sup.offsetHeight / 2 + 'px';
    fitText(year, 119 * u); put(year, X(0.715), Y(0.401));
    fitText(month, 540 * u, avail); put(month, X(0.552), Y(0.444));
    fitText(time, 566 * u, avail); put(time, X(0.5), Y(0.519));
    const vs = fitText(venue[0], 768 * u, avail);
    venue[1].style.fontSize = vs + 'px'; venue[1].style.whiteSpace = 'nowrap';
    put(venue[0], X(0.518), Y(0.574)); put(venue[1], X(0.518), Y(0.574) + venue[0].offsetHeight * 1.05);
    actions.style.width = avail + 'px';
    put(actions, fw / 2, venue[1].offsetTop + venue[1].offsetHeight + 16 + actions.offsetHeight / 2);
    wm.style.fontSize = Math.max(9, 25 * u) + 'px';
    wm.style.left = Math.max(G, X(0.04)) + 'px'; wm.style.top = Math.min(Y(0.957), L.fh - 24 - 30) + 'px';
  }
  onLayout(() => root.classList.contains('on') && layout());

  const tip = hint(t7.hint, 'down');
  let state = 'idle', drift = null;
  const stepH = () => parseFloat(dayWrap.style.fontSize) || 100;
  const setDay = (i) => gsap.set(strip, { y: -(i - 1) * stepH() });

  function roll(tl, at) {
    const n = DAY;
    let t = at;
    for (let i = 2; i <= n; i++) {
      const p = (i - 2) / Math.max(1, n - 2);
      const d = 0.045 + Math.pow(p, 3) * 0.24; // fast, then slowing like a dial settling
      tl.to(strip, { y: () => -(i - 1) * stepH(), duration: d, ease: i === n ? 'back.out(2.2)' : 'power1.out' }, t);
      tl.call(() => audio.play('tick', { volume: 0.7 }), null, t);
      t += d * 1.05;
    }
    tl.call(() => audio.play('ding'), null, t + 0.05);
    return t;
  }

  const scene = {
    id: 7, root, rig: s.rig, cam, board, backdrop: 's7', tip,
    reset() {
      state = 'idle'; drift && drift.kill();
      gsap.killTweensOf([cam, s.rig, strip, ...all]);
      gsap.set(s.rig, { x: 0, y: 0, opacity: 1, filter: 'none' });
      gsap.set(cam, { scale: 1.03, x: 0, y: 0 });
      gsap.set(all, { opacity: 0 });
      tip.set(0);
    },
    enter() {
      root.classList.add('on');
      layout();
      setDay(1);
      state = 'revealing';
      if (!fx.reduced()) drift = gsap.to(cam, { scale: 1.0, x: -L.fw * 0.01, duration: 24, ease: 'sine.inOut', yoyo: true, repeat: -1 });
      const tl = fx.sequence((q) => {
        q.add(fx.script(inshallah, { dur: 1.4 }), 0.1);
        q.fromTo(dayWrap, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.5 }, 0.9);
        const end = roll(q, 1.1);
        q.add(fx.fadeIn(sup, { dur: 0.5, y: -4 }), end - 0.2);
        q.add(fx.script(month, { dur: 1.5 }), 1.6);
        q.add(fx.fadeIn(year, { dur: 0.8, y: 6 }), 2.4);
        q.add(fx.caps(time), Math.max(3.0, end - 0.4));
        q.add(fx.caps(venue, { stagger: 0.22 }), Math.max(3.4, end));
        q.add(fx.fadeIn(actions, { dur: 0.8 }), Math.max(4.2, end + 0.8));
        q.to(wm, { opacity: 0.85, duration: 0.8 }, Math.max(4.4, end + 0.9));
      });
      tl.eventCallback('onComplete', () => { state = 'ready'; tip.show(0.3); setDay(DAY); });
      return tl;
    },
    settle() {
      scene.reset();
      root.classList.add('on');
      layout();
      gsap.set(cam, { scale: 1 });
      setDay(DAY);
      gsap.set(all, { opacity: 1, y: 0 });
      root.querySelectorAll('.char').forEach((c) => gsap.set(c, { x: 0 }));
      root.querySelectorAll('.wipe').forEach((w) => { w.classList.add('done'); w.style.setProperty('--p', 1); });
      gsap.set(wm, { opacity: 0.85 });
      state = 'ready';
      tip.set(1);
    },
    showBack() { scene.settle(); },
    leave() { drift && drift.kill(); tip.set(0); },
    isNext: (d) => (state === 'ready' || state === 'revealing') && d === 'up',
    isPrev: (d) => (state === 'ready' || state === 'revealing') && d === 'down',
    layout,
  };
  scene.reset();
  return scene;
}
