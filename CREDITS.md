# Credits & licences

## Artwork
All illustrations are the couple's own invitation artwork (8 images in `../source-images`),
designed by **@BESPOKEDESIGNS._** — the designer's credit is kept on every scene as in the originals.
Derived files in `public/assets/` (text-free plates, door leaves, curtain drapes, floral garland crop)
are generated from those images by `scripts/prepare_assets.py`. The originals are never modified.

## Sound effects — `public/audio/sfx.*`
Every effect is **synthesised from scratch** by `scripts/make-audio.mjs` (no samples, no third-party
recordings), so there is nothing to license or attribute.

| Sprite key | Sound | Source / licence |
|---|---|---|
| `click` | pearl button press | synthesised in this project — no licence needed |
| `tick` | dial floor tick | synthesised in this project |
| `hum` | lift motor hum (seamless loop) | synthesised in this project |
| `ding` | classic two-tone lift chime (E5 → C5 bell) | synthesised in this project |
| `doorOpen` | lift doors sliding open | synthesised in this project |
| `doorClose` | lift doors sliding shut + soft thud | synthesised in this project |
| `latch` | door handle click + gentle creak | synthesised in this project |
| `swoosh` | fabric swoosh (curtain) | synthesised in this project |
| `clink` | pearl clink | synthesised in this project |
| `whoosh` | soft whoosh (camera pan) | synthesised in this project |
| `shimmer` | sparkle shimmer (twirl) | synthesised in this project |

## Music — `public/audio/music.*`
A **placeholder** gentle piano + string-pad loop (D major, 64 bpm, ~29 s, seamless) **composed and
synthesised by `scripts/make-audio.mjs`** — original to this project, no licence needed.

To use a real track: put a royalty-free instrumental you are licensed to use (e.g. from Pixabay Music,
whose licence allows this use without attribution) at `../source-audio/music.mp3`, then run
`npm run audio`. Record its title, artist, source URL and licence here.

## Fonts (self-hosted via @fontsource, SIL Open Font License 1.1)
- **Pinyon Script** — Nicole Fally
- **Great Vibes** (ampersands) — Robert Leuschke / TypeSETit
- **Cormorant Garamond** — Christian Thalmann

## Libraries
- **GSAP 3** — GreenSock, free "no-charge" standard licence
- **Howler.js** — James Simpson / GoldFire Studios, MIT
- **Vite** — MIT
