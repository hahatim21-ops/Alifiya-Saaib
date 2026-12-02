import { gsap } from 'gsap';

// Site-wide text animation vocabulary.
//  caps   : fade up 12px, blur 6→0, tracking 0.3em→final (chars converge; transform only), per-line stagger
//  script : handwritten reveal — soft-edged mask wiping left→right with a gold glint riding the edge
//  draw   : SVG stroke draw for flourishes
// A tap during any reveal completes it instantly (completeAll).
const running = new Set();
export const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function track(tl) {
  running.add(tl);
  tl.eventCallback('onComplete', () => running.delete(tl));
  return tl;
}

/** Turns a line's text into word/char spans (words stay unbroken, lines may wrap between words). */
export function splitChars(el) {
  if (el.dataset.split) return el.querySelectorAll('.char');
  const text = el.textContent;
  el.textContent = '';
  const words = text.split(' ');
  words.forEach((w, wi) => {
    const ws = document.createElement('span');
    ws.style.display = 'inline-block';
    ws.style.whiteSpace = 'nowrap';
    for (const ch of w) {
      const c = document.createElement('span');
      c.className = 'char';
      c.textContent = ch;
      ws.appendChild(c);
    }
    el.appendChild(ws);
    if (wi < words.length - 1) el.appendChild(document.createTextNode(' '));
  });
  el.dataset.split = '1';
  return el.querySelectorAll('.char');
}

export function hide(els) {
  gsap.set(els, { opacity: 0 });
}

/** Caps reveal for one or more line elements. Returns the timeline. */
export function caps(lines, { delay = 0, stagger = 0.18, dur = 1.1 } = {}) {
  const tl = gsap.timeline({ delay });
  lines = [].concat(lines);
  lines.forEach((line, i) => {
    const chars = [...splitChars(line)];
    const fs = parseFloat(getComputedStyle(line).fontSize) || 14;
    const mid = (chars.length - 1) / 2;
    tl.fromTo(line, { opacity: 0, y: 12, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: dur, ease: 'power3.out', clearProps: 'filter' }, i * stagger);
    if (!reduced()) {
      tl.fromTo(chars, { x: (k) => (k - mid) * 0.2 * fs }, { x: 0, duration: dur * 1.15, ease: 'power3.out' }, i * stagger);
    }
  });
  return track(tl);
}

/** Handwritten script reveal. */
export function script(el, { delay = 0, dur = 1.4 } = {}) {
  let wipe = el.querySelector(':scope > .wipe');
  if (!wipe) {
    wipe = document.createElement('span');
    wipe.className = 'wipe';
    while (el.firstChild) wipe.appendChild(el.firstChild);
    el.appendChild(wipe);
    const g = document.createElement('span');
    g.className = 'glint';
    wipe.appendChild(g);
  }
  wipe.classList.remove('done');
  const glint = wipe.querySelector('.glint');
  const tl = gsap.timeline({ delay, onComplete: () => wipe.classList.add('done') });
  tl.set(el, { opacity: 1 });
  if (reduced()) {
    tl.fromTo(wipe, { opacity: 0 }, { opacity: 1, duration: 0.6 });
    tl.set(wipe, { '--p': 1 });
    return track(tl);
  }
  const w = () => wipe.offsetWidth;
  tl.fromTo(wipe, { '--p': 0 }, { '--p': 1, duration: dur, ease: 'power1.inOut' }, 0);
  tl.fromTo(glint, { x: 0, opacity: 0 }, { x: () => w() * 0.92, duration: dur, ease: 'power1.inOut' }, 0);
  tl.to(glint, { opacity: 1, duration: dur * 0.2, ease: 'sine.out' }, 0);
  tl.to(glint, { opacity: 0, duration: dur * 0.3, ease: 'sine.in' }, dur * 0.7);
  return track(tl);
}

/** Stroke-draw an SVG path (or several). */
export function draw(paths, { delay = 0, dur = 1.2 } = {}) {
  paths = [].concat(paths);
  const tl = gsap.timeline({ delay });
  paths.forEach((p, i) => {
    const len = p.getTotalLength ? p.getTotalLength() : 300;
    gsap.set(p, { strokeDasharray: len, strokeDashoffset: len, opacity: 1 });
    tl.to(p, { strokeDashoffset: 0, duration: dur, ease: 'power1.inOut' }, i * 0.15);
  });
  return track(tl);
}

export function fadeIn(el, { delay = 0, dur = 0.8, y = 8 } = {}) {
  return track(gsap.timeline({ delay }).fromTo(el, { opacity: 0, y }, { opacity: 1, y: 0, duration: dur, ease: 'power2.out' }));
}

/** Wrap several reveals into one tracked timeline so a tap can complete them all. */
export function sequence(build) {
  const tl = gsap.timeline();
  build(tl);
  return track(tl);
}

// (a caller may replace a timeline's onComplete, so prune by progress rather than trusting callbacks)
function prune() { [...running].forEach((tl) => { if (tl.progress() >= 1 || !tl.isActive() && tl.progress() === 0 && tl.paused()) running.delete(tl); }); }

export function isRunning() { prune(); return running.size > 0; }

export function completeAll() {
  prune();
  if (!running.size) return false;
  [...running].forEach((tl) => { tl.progress(1); running.delete(tl); });
  return true;
}

export function killAll() { [...running].forEach((tl) => tl.kill()); running.clear(); }
