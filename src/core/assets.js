import manifest from '../generated/assets.json';
import { L } from './layout.js';

const BASE = import.meta.env.BASE_URL + 'assets/';
let fmt = 'webp';
const cache = new Map(); // url -> Promise<HTMLImageElement>

export const M = manifest.measure;

function probe(type, data) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img.width > 0);
    img.onerror = () => res(false);
    img.src = `data:image/${type};base64,${data}`;
  });
}

export async function detectFormat() {
  const avif = await probe('avif', 'AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAETAAAAJQAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAAAgAAAAIAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAAALW1kYXQSAAoIGAA2iAhoNCAyFxlHh4Yhh5555oAAAJBAyRjbu51tkhGY');
  if (avif) { fmt = 'avif'; return fmt; }
  const webp = await probe('webp', 'UklGRjgAAABXRUJQVlA4ICwAAACwAQCdASoCAAIAAsBMJaACdLoAAAAAAOyPwrFP8W0joUyH/xDnEFtR1iAAAA==');
  fmt = webp ? 'webp' : 'legacy';
  return fmt;
}

/** URL for an exported image, picking the width that suits the current board size. */
export function url(name, wantBoardFraction = 1) {
  const info = manifest.images[name];
  if (!info) throw new Error('unknown asset ' + name);
  const need = L.bw * wantBoardFraction * L.dpr;
  const widths = [...info.widths].sort((a, b) => a - b);
  let w = widths[widths.length - 1];
  for (const c of widths) { if (c >= need * 0.92) { w = c; break; } }
  const ext = fmt === 'legacy' ? (info.alpha ? 'png' : 'jpg') : fmt;
  return `${BASE}${name}-${w}.${ext}`;
}

export function load(name, frac = 1) {
  const u = url(name, frac);
  if (!cache.has(u)) {
    cache.set(u, new Promise((res, rej) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => res(img));
      img.onerror = () => rej(new Error('failed ' + u));
      img.src = u;
    }));
  }
  return cache.get(u);
}

/** Load (and decode) a list of asset names; reports progress 0..1. */
export async function loadAll(list, onProgress) {
  let done = 0;
  const total = list.length;
  await Promise.all(list.map(([n, f]) => load(n, f).then(() => { done++; onProgress && onProgress(done / total); })));
}

/** Create an <img> for an asset (already loaded or not). */
export function img(name, cls = 'art', frac = 1) {
  const el = new Image();
  el.className = cls;
  el.alt = '';
  el.draggable = false;
  el.decoding = 'async';
  el.src = url(name, frac);
  return el;
}

export const debugUrl = (key) => `${BASE}debug-${key}.jpg`;
