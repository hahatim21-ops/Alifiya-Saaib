// Synthesises every sound effect (one Howler sprite) and a placeholder music loop.
// All audio here is generated from scratch by this script, so it carries no third-party licence.
// If ../source-audio/music.mp3 exists it is used instead of the generated music.
//   node scripts/make-audio.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, 'public', 'audio');
const GEN = path.join(ROOT, 'src', 'generated');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(GEN, { recursive: true });
const SR = 44100;
const TAU = Math.PI * 2;

// deterministic noise so rebuilds are identical
let seed = 1234567;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const noise = () => rnd() * 2 - 1;

const buf = (sec) => new Float32Array(Math.ceil(sec * SR));
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));

function onePoleLP(x, cutoff) {
  const y = new Float32Array(x.length); const k = 1 - Math.exp(-TAU * cutoff / SR); let s = 0;
  for (let i = 0; i < x.length; i++) { s += k * (x[i] - s); y[i] = s; } return y;
}
// simple biquad band-pass with per-sample centre frequency
function bandpass(x, fc, q = 2) {
  const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const f = typeof fc === 'function' ? fc(i / SR) : fc;
    const w = TAU * f / SR, al = Math.sin(w) / (2 * q), c = Math.cos(w);
    const b0 = al, b2 = -al, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
    const o = (b0 * x[i] + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = o; y[i] = o;
  }
  return y;
}
function bell(out, t0, f, amp, decay = 1.6, partials = [[1, 1], [2.0, .45], [2.76, .3], [5.4, .12], [8.9, .05]]) {
  const s0 = Math.floor(t0 * SR);
  for (const [m, a] of partials) {
    const d = decay / Math.sqrt(m);
    const n = Math.min(out.length - s0, Math.floor(d * 7 * SR));
    for (let i = 0; i < n; i++) { const t = i / SR; out[s0 + i] += amp * a * Math.sin(TAU * f * m * t) * env(t, 0.004, d); }
  }
}
const norm = (x, peak = 0.8) => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); const k = m ? peak / m : 1; for (let i = 0; i < x.length; i++) x[i] *= k; return x; };
const fade = (x, inS = 0.005, outS = 0.05) => { const a = inS * SR, b = outS * SR; for (let i = 0; i < x.length; i++) { const g = Math.min(1, i / a, (x.length - 1 - i) / b); x[i] *= Math.max(0, g); } return x; };

// ------------------------------------------------------------------ SFX
const sfx = {};
sfx.click = (() => { // soft pearl button press
  const x = buf(0.16);
  for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = noise() * env(t, 0.001, 0.006) * 0.6 + Math.sin(TAU * 180 * t) * env(t, 0.001, 0.025) * 0.8 + Math.sin(TAU * 1250 * t) * env(t, 0.0005, 0.01) * 0.25; }
  return fade(norm(onePoleLP(x, 4200), 0.55));
})();
sfx.tick = (() => {
  const x = buf(0.07);
  for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = noise() * env(t, 0.0004, 0.0025) + Math.sin(TAU * 2400 * t) * env(t, 0.0003, 0.006) * 0.4; }
  return fade(norm(bandpass(x, 2600, 1.4), 0.32));
})();
sfx.hum = (() => { // seamless 2s loop: all partials have whole cycles in 2s
  const x = buf(2); const L = x.length;
  const nz = onePoleLP(Float32Array.from({ length: L }, noise), 300);
  for (let i = 0; i < L; i++) { const t = i / SR; x[i] = Math.sin(TAU * 55 * t) * 0.5 + Math.sin(TAU * 110 * t) * 0.22 + Math.sin(TAU * 165 * t) * 0.06 + nz[i] * 0.9 * (0.8 + 0.2 * Math.sin(TAU * 0.5 * t)); }
  // crossfade the noise seam
  const xf = Math.floor(0.05 * SR); for (let i = 0; i < xf; i++) { const g = i / xf; x[i] = x[i] * g + x[L - xf + i] * (1 - g) * 0; }
  return norm(x, 0.35);
})();
sfx.ding = (() => { // classic two-tone lift chime
  const x = buf(3.2);
  bell(x, 0.0, 659.25, 0.9, 1.5); bell(x, 0.55, 523.25, 0.9, 1.9);
  return fade(norm(x, 0.7), 0.002, 0.4);
})();
function slide(sec, rumbleF, thud) {
  const x = buf(sec); const n = Float32Array.from({ length: x.length }, noise);
  const rough = bandpass(n, (t) => 380 + 260 * Math.sin(Math.PI * Math.min(1, t / (sec - 0.3))), 0.9);
  const low = onePoleLP(n, 120);
  for (let i = 0; i < x.length; i++) {
    const t = i / SR; const e = Math.sin(Math.PI * Math.min(1, t / (sec - (thud ? 0.35 : 0.1)))) ** 1.4;
    x[i] = (rough[i] * 0.5 + low[i] * 3.0 + Math.sin(TAU * rumbleF * t) * 0.15) * (t < sec - (thud ? 0.35 : 0.1) ? e : 0);
  }
  if (thud) { const t0 = sec - 0.36; const s0 = Math.floor(t0 * SR); for (let i = 0; s0 + i < x.length; i++) { const t = i / SR; x[s0 + i] += (Math.sin(TAU * 70 * t) * 0.9 + noise() * 0.25 * env(t, 0.001, 0.01)) * env(t, 0.002, 0.07); } }
  return fade(norm(x, 0.55), 0.01, 0.08);
}
sfx.doorOpen = slide(1.5, 48, false);
sfx.doorClose = slide(1.7, 44, true);
sfx.latch = (() => { // handle click + gentle creak
  const x = buf(1.6);
  for (let i = 0; i < 0.12 * SR; i++) { const t = i / SR; x[i] += noise() * env(t, 0.0005, 0.004) * 0.7 + Math.sin(TAU * 900 * t) * env(t, 0.0005, 0.012) * 0.3; }
  for (let i = 0; i < 0.06 * SR; i++) { const t = i / SR; x[Math.floor(0.09 * SR) + i] += noise() * env(t, 0.0005, 0.004) * 0.5; }
  // creak: pulse train through resonant band-pass with drifting pitch
  const s0 = Math.floor(0.3 * SR); let ph = 0;
  for (let i = 0; s0 + i < x.length; i++) {
    const t = i / SR; const f = 26 + 14 * Math.sin(TAU * 0.6 * t) + 8 * t; ph += f / SR;
    const pulse = (ph % 1) < 0.08 ? 1 : 0; x[s0 + i] += pulse * 0.35 * Math.sin(Math.PI * Math.min(1, t / 1.2)) ** 2;
  }
  const y = bandpass(x, 720, 6); for (let i = 0; i < x.length; i++) x[i] = x[i] * 0.5 + y[i] * 1.8;
  return fade(norm(x, 0.5), 0.001, 0.2);
})();
function swoosh(sec, f0, f1, q, peak) {
  const n = Float32Array.from({ length: Math.ceil(sec * SR) }, noise);
  const y = bandpass(n, (t) => f0 * Math.pow(f1 / f0, t / sec), q);
  for (let i = 0; i < y.length; i++) { const t = i / SR; y[i] *= Math.sin(Math.PI * t / sec) ** 2; }
  return fade(norm(y, peak), 0.01, 0.05);
}
sfx.swoosh = (() => { const a = swoosh(1.3, 500, 1800, 0.7, 0.5), b = swoosh(1.3, 3000, 5200, 1.2, 0.18); for (let i = 0; i < a.length; i++) a[i] += b[i]; return norm(a, 0.5); })();
sfx.whoosh = swoosh(0.9, 260, 1300, 0.9, 0.42);
sfx.clink = (() => { const x = buf(0.9); bell(x, 0, 2093, 0.6, 0.18, [[1, 1], [2.7, .4], [5.1, .2]]); bell(x, 0.07, 2637, 0.45, 0.14, [[1, 1], [2.7, .4]]); bell(x, 0.15, 3136, 0.3, 0.12, [[1, 1], [2.4, .3]]); return fade(norm(x, 0.35), 0.001, 0.2); })();
sfx.shimmer = (() => {
  const x = buf(2.2);
  for (let k = 0; k < 46; k++) { const t0 = 0.05 + 1.6 * (k / 46) + rnd() * 0.05; const f = 2600 + rnd() * 3600; bell(x, t0, f, 0.12 + rnd() * 0.1, 0.12, [[1, 1], [2.1, .2]]); }
  for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] *= Math.sin(Math.PI * Math.min(1, t / 2.1)); }
  return fade(norm(x, 0.32), 0.01, 0.15);
})();

sfx.scratch = (() => { // soft scratch-card rub
  const n = Float32Array.from({ length: Math.ceil(0.22 * SR) }, noise);
  const y = bandpass(n, (t) => 2600 + 1800 * Math.sin(t * 40), 1.1);
  for (let i = 0; i < y.length; i++) { const t = i / SR; y[i] *= Math.sin(Math.PI * t / 0.22) * (0.6 + 0.4 * Math.sin(t * 160)); }
  return fade(norm(y, 0.22), 0.005, 0.04);
})();

// assemble sprite (mono) with 0.25s gaps
const order = ['click', 'tick', 'hum', 'ding', 'doorOpen', 'doorClose', 'latch', 'swoosh', 'clink', 'whoosh', 'shimmer', 'scratch'];
const gap = Math.floor(0.25 * SR);
let total = gap; for (const k of order) total += sfx[k].length + gap;
const sprite = new Float32Array(total); const map = {}; let pos = gap;
for (const k of order) { sprite.set(sfx[k], pos); map[k] = [Math.round(pos / SR * 1000), Math.round(sfx[k].length / SR * 1000)]; if (k === 'hum') map[k].push(true); pos += sfx[k].length + gap; }

function writeWav(file, chans) {
  const n = chans[0].length, c = chans.length; const b = Buffer.alloc(44 + n * c * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(SR, 24);
  b.writeUInt32LE(SR * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * c * 2, 40);
  let o = 44; for (let i = 0; i < n; i++) for (let ch = 0; ch < c; ch++) { b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(chans[ch][i] * 32767))), o); o += 2; }
  fs.writeFileSync(file, b);
}
const tmp = path.join(OUT, '_tmp.wav');
const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
writeWav(tmp, [sprite]);
ff(['-i', tmp, '-c:a', 'libopus', '-b:a', '64k', path.join(OUT, 'sfx.webm')]);
ff(['-i', tmp, '-c:a', 'libmp3lame', '-b:a', '96k', path.join(OUT, 'sfx.mp3')]);
fs.unlinkSync(tmp);

// ------------------------------------------------------------------ MUSIC
const userMusic = path.join(path.dirname(ROOT), 'source-audio', 'music.mp3');
let musicSource = 'generated';
if (fs.existsSync(userMusic)) {
  fs.copyFileSync(userMusic, path.join(OUT, 'music.mp3'));
  ff(['-i', userMusic, '-c:a', 'libopus', '-b:a', '64k', path.join(OUT, 'music.webm')]);
  musicSource = 'source-audio/music.mp3';
} else {
  // gentle romantic loop: piano arpeggios + warm pad + soft bass, D major, 64 bpm
  const bpm = 64, beat = 60 / bpm, bar = beat * 4, bars = 8, LEN = bar * bars;
  const tail = 4; const L = Math.ceil((LEN + tail) * SR);
  const Lch = new Float32Array(L), Rch = new Float32Array(L);
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // chords as midi notes (Canon-like: D A Bm F#m G D G A)
  const chords = [[50, 57, 62, 66], [45, 57, 61, 64], [47, 54, 59, 62], [42, 54, 57, 61], [43, 55, 59, 62], [50, 54, 57, 62], [43, 55, 59, 64], [45, 52, 57, 61]];
  const melody = [[78, 2], [76, 2], [74, 2], [73, 2], [71, 2], [69, 2], [71, 2], [73, 1], [76, 1]]; // [note, beats] spread across bars
  function piano(t0, m, vel, pan) {
    const f = hz(m); const s0 = Math.floor(t0 * SR); const d = 2.4 * Math.pow(0.985, m - 60);
    const parts = [[1, 1], [2, .42], [3, .2], [4, .1], [5, .05], [6, .025]];
    const n = Math.min(L - s0, Math.floor(d * 5 * SR));
    for (const [k, a] of parts) {
      const fk = f * k * (1 + 0.0004 * k * k); const dk = d / (0.6 + 0.4 * k);
      for (let i = 0; i < n; i++) { const t = i / SR; const v = vel * a * Math.sin(TAU * fk * t) * env(t, 0.006, dk); Lch[s0 + i] += v * (1 - pan); Rch[s0 + i] += v * pan; }
    }
  }
  for (let b = 0; b < bars; b++) {
    const t0 = b * bar; const ch = chords[b];
    // pad
    const s0 = Math.floor(t0 * SR), n = Math.floor((bar + 1.2) * SR);
    for (const m of ch.slice(1)) {
      const f = hz(m);
      for (let i = 0; i < n && s0 + i < L; i++) {
        const t = i / SR; const e = Math.min(1, t / 1.0) * (t > bar ? Math.exp(-(t - bar) / 0.4) : 1);
        const v = (Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * f * 2.003 * t) + 0.12 * Math.sin(TAU * f * 3.001 * t)) * e * 0.028;
        Lch[s0 + i] += v * (1 + 0.2 * Math.sin(TAU * 0.13 * t)); Rch[s0 + i] += v * (1 - 0.2 * Math.sin(TAU * 0.13 * t));
      }
    }
    // bass
    piano(t0, ch[0] - 12 + 12, 0.16, 0.45); piano(t0 + beat * 2, ch[0] + 7 - 12 + 12, 0.1, 0.45);
    // arpeggio in eighths: 1 5 8 10 8 5 ...
    const arp = [ch[1], ch[2], ch[3], ch[2] + 12 > 86 ? ch[2] : ch[2] + 12, ch[3], ch[2], ch[1] + 12, ch[2]];
    arp.forEach((m, i) => piano(t0 + i * beat / 2 + (i % 2 ? 0.012 : 0), m, 0.085 + (i === 0 ? 0.03 : 0), 0.35 + 0.3 * (i / 8)));
  }
  // melody across the loop
  let mt = 0; for (const [m, beats] of melody) { piano(mt * beat + beat * 0.02, m, 0.13, 0.6); mt += beats * 2; if (mt >= bars * 4) break; }
  // Schroeder reverb (stereo)
  function reverb(x, combs, aps, wet) {
    const y = new Float32Array(x.length);
    for (const [d, g] of combs) { const D = Math.floor(d * SR); const lp = new Float32Array(D); let idx = 0, f = 0; for (let i = 0; i < x.length; i++) { const o = lp[idx]; f = o * 0.7 + f * 0.3; lp[idx] = x[i] + f * g; idx = (idx + 1) % D; y[i] += o; } }
    let z = y; for (const [d, g] of aps) { const D = Math.floor(d * SR); const b = new Float32Array(D); let idx = 0; const o2 = new Float32Array(x.length); for (let i = 0; i < x.length; i++) { const bo = b[idx]; const v = z[i] + bo * g; b[idx] = v; o2[i] = bo - v * g; idx = (idx + 1) % D; } z = o2; }
    const out = new Float32Array(x.length); for (let i = 0; i < x.length; i++) out[i] = x[i] + z[i] * wet; return out;
  }
  const wl = reverb(Lch, [[.0297, .84], [.0371, .83], [.0411, .82], [.0437, .81]], [[.005, .7], [.0017, .7]], 0.22);
  const wr = reverb(Rch, [[.0301, .84], [.0377, .83], [.0419, .82], [.0443, .81]], [[.0051, .7], [.0018, .7]], 0.22);
  // fold the ringing tail back onto the start so the loop is seamless
  const N = Math.floor(LEN * SR); const ol = wl.slice(0, N), or = wr.slice(0, N);
  for (let i = N; i < L; i++) { ol[i - N] += wl[i]; or[i - N] += wr[i]; }
  let m = 0; for (let i = 0; i < N; i++) m = Math.max(m, Math.abs(ol[i]), Math.abs(or[i]));
  for (let i = 0; i < N; i++) { ol[i] *= 0.8 / m; or[i] *= 0.8 / m; }
  writeWav(tmp, [ol, or]);
  ff(['-i', tmp, '-c:a', 'libmp3lame', '-b:a', '112k', path.join(OUT, 'music.mp3')]);
  ff(['-i', tmp, '-c:a', 'libopus', '-b:a', '80k', path.join(OUT, 'music.webm')]);
  fs.unlinkSync(tmp);
}

fs.writeFileSync(path.join(GEN, 'audio.json'), JSON.stringify({ sprite: map, music: musicSource }, null, 1));
console.log('sfx sprite:', Object.keys(map).join(', '), '| music:', musicSource);
for (const f of fs.readdirSync(OUT)) console.log(f, (fs.statSync(path.join(OUT, f)).size / 1024).toFixed(0) + 'KB');
