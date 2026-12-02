# Credits & licences

## Artwork
All illustrations are the couple's own invitation artwork (8 images in `../source-images`),
designed by **@BESPOKEDESIGNS._** — the designer's credit is kept on every scene as in the originals.
Derived files in `public/assets/` (text-free plates, the artwork's own lettering cut out line by line,
the bride cut out for her twirl, door leaves, the curtain, the floral garland crop, the style-guide card)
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
| `scratch` | scratch-card rub | synthesised in this project |

## Music — `public/audio/music.*`
The track from the reference invitation at https://faeqandhaniyah.vercel.app/ (`a/song.mp3`, 2:51,
128 kb/s, no title/artist tags), used at the couple's request and stored in `../source-audio/music.mp3`.
Its title, artist and licence are **not recorded in the file** — please confirm you have the right to
use it, and note the details here. To swap it, replace `../source-audio/music.mp3` and run `npm run audio`.

## Fonts (self-hosted via @fontsource, SIL Open Font License 1.1)
- **Pinyon Script** — Nicole Fally
- **Great Vibes** (ampersands) — Robert Leuschke / TypeSETit
- **Cormorant Garamond** — Christian Thalmann

## Libraries
- **GSAP 3** — GreenSock, free "no-charge" standard licence
- **Howler.js** — James Simpson / GoldFire Studios, MIT
- **Vite** — MIT
