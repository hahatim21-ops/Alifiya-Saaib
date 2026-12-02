import { Howl, Howler } from 'howler';
import meta from '../generated/audio.json';
import config from '../config.js';

const BASE = import.meta.env.BASE_URL + 'audio/';
const KEY = 'as-invite-muted';
let sfx = null, music = null, unlocked = false, muted = false, duckCount = 0, humId = null;
const DUCKERS = new Set(['ding', 'doorOpen', 'doorClose', 'latch']);

function readMuted() { try { return localStorage.getItem(KEY) === '1'; } catch (_) { return false; } }
function saveMuted(v) { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (_) { /* private mode */ } }

export function initAudio() {
  muted = readMuted();
  Howler.mute(muted);
  sfx = new Howl({
    src: [BASE + 'sfx.webm', BASE + 'sfx.mp3'],
    sprite: meta.sprite,
    volume: config.sfxVolume,
    preload: true,
  });
  if (config.music.enabled) {
    music = new Howl({ src: [BASE + 'music.webm', BASE + 'music.mp3'], loop: true, volume: 0, preload: false, html5: false });
  }
  document.addEventListener('visibilitychange', () => {
    const ctx = Howler.ctx;
    if (!ctx) return;
    if (document.hidden) ctx.suspend && ctx.suspend();
    else if (unlocked) ctx.resume && ctx.resume();
  });
  const btn = document.getElementById('mute');
  const render = () => { btn.setAttribute('aria-pressed', String(muted)); btn.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound'); };
  render();
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    muted = !muted; Howler.mute(muted); saveMuted(muted); render();
    if (!muted) unlock();
  });
}

/** Call from inside a user gesture: unlocks audio and fades the music in. */
export function unlock() {
  if (unlocked) return;
  unlocked = true;
  if (Howler.ctx && Howler.ctx.state === 'suspended') Howler.ctx.resume();
  if (music) {
    music.load();
    music.once('load', () => {
      const id = music.play();
      music.fade(0, config.music.volume, 2600, id);
    });
  }
}

export function play(name, opts = {}) {
  if (!sfx) return null;
  const id = sfx.play(name);
  if (opts.volume != null) sfx.volume(opts.volume, id);
  if (opts.rate) sfx.rate(opts.rate, id);
  if (DUCKERS.has(name)) duck(meta.sprite[name][1]);
  return id;
}

export function duck(ms) {
  if (!music || !music.playing()) return;
  duckCount++;
  const lo = config.music.volume * config.music.duckTo;
  if (duckCount === 1) music.fade(music.volume(), lo, 180);
  setTimeout(() => { duckCount--; if (duckCount === 0) music.fade(music.volume(), config.music.volume, 700); }, Math.max(400, ms * 0.8));
}

/** Briefly lift the music (door swing into the ballroom). */
export function swell(amount = 1.35, ms = 2600) {
  if (!music || !music.playing()) return;
  const v = config.music.volume;
  music.fade(music.volume(), Math.min(1, v * amount), 600);
  setTimeout(() => music.fade(music.volume(), v, 1400), ms);
}

export function humStart(vol = 0.0) {
  if (!sfx) return;
  if (humId != null) return;
  humId = sfx.play('hum');
  sfx.loop(true, humId);
  sfx.volume(vol, humId);
}
export function humTo(vol, ms = 400, rate) {
  if (!sfx || humId == null) return;
  sfx.fade(sfx.volume(humId), vol, ms, humId);
  if (rate) sfx.rate(rate, humId);
}
export function humStop(ms = 500) {
  if (!sfx || humId == null) return;
  const id = humId; humId = null;
  sfx.fade(sfx.volume(id), 0, ms, id);
  setTimeout(() => sfx.stop(id), ms + 50);
}

export const isUnlocked = () => unlocked;
