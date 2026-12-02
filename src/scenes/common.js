import { gsap } from 'gsap';
import { load, url, debugUrl } from '../core/assets.js';

export const el = (tag, cls, parent, attrs) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (k === 'style') Object.assign(e.style, v);
    else if (k === 'text') e.textContent = v;
    else if (k === 'html') e.innerHTML = v;
    else e.setAttribute(k, v);
  }
  if (parent) parent.appendChild(e);
  return e;
};

/** Standard scene scaffold:  .scene > .rig > .cam > .board   (+ .overlay above the camera) */
export function scaffold(id, stage) {
  const root = el('section', 'scene', stage, { id: 's' + id, 'aria-label': 'Scene ' + id });
  const rig = el('div', 'rig', root);
  const cam = el('div', 'cam', rig);
  const board = el('div', 'board', cam);
  const overlay = el('div', 'overlay', root);
  return { root, rig, cam, board, overlay };
}

/** An <img> whose src is assigned when the scene loads (lazy). */
export function lazyImg(parent, name, cls = 'art', frac = 1) {
  const i = el('img', cls, parent, { alt: '', draggable: 'false', decoding: 'async' });
  i.dataset.asset = name;
  i.dataset.frac = frac;
  return i;
}

export async function loadScene(root) {
  const imgs = [...root.querySelectorAll('img[data-asset]')];
  await Promise.all(imgs.map(async (i) => {
    const frac = parseFloat(i.dataset.frac) || 1;
    await load(i.dataset.asset, frac);
    const u = url(i.dataset.asset, frac);
    if (i.getAttribute('src') !== u) {
      i.src = u;
      try { await i.decode(); } catch (_) { /* already decoded via cache */ }
    }
  }));
}

export function assetsOf(root) {
  return [...root.querySelectorAll('img[data-asset]')].map((i) => [i.dataset.asset, parseFloat(i.dataset.frac) || 1]);
}

/** Onion-skin of the original artwork (debug=1). */
export function onion(board, key) {
  const o = el('img', 'onion', board, { alt: '' });
  o.src = debugUrl(key);
  return o;
}

// ── hints (live in the HUD so they are never clipped)
const CHEV = {
  down: '<svg class="chev" viewBox="0 0 24 24"><path d="M5 9l7 7 7-7"/></svg>',
  up: '<svg class="chev" viewBox="0 0 24 24"><path d="M5 15l7-7 7 7"/></svg>',
  left: '<svg class="chev" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
};
export function hint(text, dir = 'none', { bottom } = {}) {
  const h = el('div', 'hint ' + dir, document.getElementById('hud'));
  if (dir === 'left') {
    h.innerHTML = `<div class="row">${CHEV.left}${CHEV.left}${CHEV.left}</div><span class="pill">${text}</span>`;
  } else if (dir === 'down') {
    h.innerHTML = `<span class="pill">${text}</span>${CHEV.down}`;
  } else if (dir === 'up') {
    h.innerHTML = `${CHEV.up}<span class="pill">${text}</span>`;
  } else {
    h.innerHTML = `<span class="pill">${text}</span>`;
  }
  if (bottom) h.style.bottom = bottom;
  gsap.set(h, { xPercent: -50 });
  let tl = null;
  return {
    el: h,
    show(delay = 0) {
      gsap.killTweensOf(h);
      gsap.fromTo(h, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.8, delay, ease: 'power2.out' });
      if (dir === 'none') {
        tl && tl.kill();
        tl = gsap.to(h.querySelector('.pill'), { scale: 1.04, duration: 1.1, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: delay + 0.8 });
      }
    },
    hide(dur = 0.35) { gsap.killTweensOf(h); tl && tl.kill(); gsap.to(h, { opacity: 0, duration: dur }); },
    set(v) { gsap.killTweensOf(h); tl && tl.kill(); gsap.set(h, { opacity: v ? 1 : 0, y: 0 }); },
  };
}

export const wait = (s) => new Promise((r) => gsap.delayedCall(s, r));
export const tlDone = (tl) => new Promise((r) => tl.eventCallback('onComplete', r));

/** Board-anchored text: an outer box centred on (u,v) and an inner element that animates freely. */
export function anchor(parent, u, v, cls = '', style = {}, align = 'center') {
  const tx = align === 'center' ? '-50%' : align === 'left' ? '0' : '-100%';
  const a = el('div', 'abs', parent, { style: { left: u * 100 + '%', top: v * 100 + '%', transform: `translate(${tx},-50%)`, pointerEvents: 'none' } });
  const inner = el('div', cls, a, { style });
  return inner;
}

/** Set script text, rendering "&" in the matching ampersand face. */
export function setScript(elm, text) {
  elm.innerHTML = text.split('&').map((t) => t.replace(/</g, '&lt;')).join('<span class="amp">&amp;</span>');
  return elm;
}

/** Size a single-line element so its width equals targetPx (but never more than maxPx). */
export function fitText(elm, targetPx, maxPx = Infinity, minPx = 8) {
  elm.style.whiteSpace = 'nowrap';
  elm.style.fontSize = '100px';
  const w = elm.offsetWidth || 1; // offsetWidth: the reveal wrapper's padding is cancelled by its negative margin
  const size = Math.max(minPx, (100 * Math.min(targetPx, maxPx)) / w);
  elm.style.fontSize = size + 'px';
  return size;
}
