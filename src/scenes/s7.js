import { gsap } from 'gsap';
import config from '../config.js';
import { twinkles } from '../core/ambient.js';
import * as fx from '../core/textfx.js';
import { scaffold, lazyImg, el, hint, onion, letter, fitGroup } from './common.js';

// Date page: a page of the scrolling column. Its lettering writes itself in as it scrolls into view;
// the buttons (calendar, directions, style guide) sit under the venue.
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

  // buttons in the reference style
  const actions = el('div', 'abs', group, { style: { pointerEvents: 'auto', display: config.showActions ? 'flex' : 'none', gap: '10px', justifyContent: 'center', flexWrap: 'wrap', alignContent: 'flex-start', left: '5%', width: '90%' } });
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
    if (app.column && app.column.active) group.style.transform = 'none';
    else fitGroup(group, words);
    const vb = venue[1] ? venue[1].rect[3] : 0.63;
    actions.style.top = (vb + 0.022) * 100 + '%';
  }

  const tip = hint(t7.hint, 'down');
  let state = 'idle', drift = null;
  const scene = {
    id: 7, root, rig: s.rig, cam, board, backdrop: 's7', tip,
    reset() {
      state = 'idle'; drift && drift.kill();
      gsap.killTweensOf([cam, s.rig, actions, ...words]);
      gsap.set(s.rig, { x: 0, y: 0, opacity: 1 });
      gsap.set(cam, { scale: 1, x: 0, y: 0 });
      fx.hideAll(words);
      gsap.set(actions, { opacity: 0 });
      tip.set(0);
    },
    /** write the page in (when it scrolls into view) */
    reveal() {
      if (state !== 'idle') return;
      state = 'revealing';
      layout();
      fx.sequence((q) => {
        q.add(fx.scriptImg(inshallah, { dur: 1.3 }), 0);
        q.add(fx.capsImg(date.filter((d) => d.kind !== 'script'), { stagger: 0.12 }), 0.6);
        q.add(fx.scriptImg(date.find((d) => d.kind === 'script'), { dur: 1.3 }), 0.9);
        q.add(fx.capsImg(time), 1.6);
        q.add(fx.capsImg(venue, { stagger: 0.22 }), 1.9);
        q.add(fx.fadeIn(actions, { dur: 0.8 }), 2.5);
      }).eventCallback('onComplete', () => { state = 'ready'; });
    },
    settle() {
      scene.reset();
      root.classList.add('on');
      layout();
      fx.showAll(words);
      gsap.set(actions, { opacity: 1 });
      state = 'ready';
    },
    enter() { root.classList.add('on'); layout(); scene.reveal(); },
    showBack() { scene.settle(); },
    leave() { drift && drift.kill(); tip.set(0); },
    get revealed() { return state !== 'idle'; },
    isNext: () => false,
    isPrev: () => false,
    layout,
  };
  scene.reset();
  return scene;
}
