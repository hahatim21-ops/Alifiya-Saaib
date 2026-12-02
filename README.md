# The Wedding of Alfiya & Saaib — lift invitation

A mobile-first, single-page cinematic invitation: call the lift, ride to the couple's floor, walk
along the wall to the ballroom, read the invitation, pull the pearls to part the curtain, and watch
the lift doors close on "Regards". Vite + vanilla JS + GSAP 3 + Howler. Output is a static `dist/`.

## Edit content
Everything you'd want to change is in **`src/config.js`**: all text, colours, fonts, timings,
`destinationFloor`, music on/off and volume, `showActions`, the event date for the calendar file, and
the Maps link.

## Commands
```bash
npm install
npm run dev          # http://localhost:5173  (add ?scene=N to jump, ?debug=1 for onion skin + timings)
npm run build        # → dist/  (static, host anywhere)
npm run preview      # serve dist/ locally
npm run assets       # regenerate public/assets from ../source-images (Python 3 + Pillow + OpenCV)
npm run audio        # regenerate SFX sprite + music (uses ffmpeg); picks up ../source-audio/music.mp3
npm run qa           # Playwright run-through (dev server running) → qa/<size>/*.jpg
npm run icons        # re-render favicon / touch icon
```

## Scenes & gestures
| # | Scene | Advance | Back |
|---|---|---|---|
| 1 | Lift call panel (live dial + needle) | tap a pearl button / Enter | — |
| 2→3 | Ride → arrival → doors open, couple, title | automatic | — |
| 3 | Couple; the bride twirls (tap her to twirl again) | swipe / drag left, scroll, → | swipe right, ← |
| 4 | Ballroom door | tap the door / Enter | swipe right |
| 5–7 | Two full-screen pages joined by one smooth, blended scroll: the invitation → a full-screen 9:16 curtain over the date page. Pull the pearl strings and the curtain opens royally (golden light, drapes sweep aside, sparkles); scratch the gold to reveal the date; then time, venue and calendar / directions / style guide | one scroll / swipe / drag per page; pull; scratch; scroll on past the bottom | scroll past the top |
| 8 | Lift doors close, "Regards" | — (Replay button) | swipe down |

## Source images & generated assets
`../source-images` holds the 8 originals. **The supplied `3-clean`, `5-clean`, `7-clean` and `8-clean`
still had their text painted in**, so `scripts/prepare_assets.py` builds text-free plates itself:
colour/contrast text masks + inpainting, a per-column refill for the flat lift doors, and pearl-bead
columns rebuilt by tiling their repeat. Check them in `qa/plates/`. Real text-free files dropped into
`source-images` with the same names are picked up automatically (the script only inpaints when it
detects text).

Also generated: dial plate without the painted needle (mirrored grille + repainted "02" disc),
door leaves for scenes 2/4/8, the arched doorway cut-out, the two curtain drapes (Lanczos + sharpen),
a floral garland crop, AVIF/WebP/JPEG(PNG) at 1080w and 1620w, the OG preview and debug onion skins.

Optional extras the script will use if present: `1-clean`, `6-portrait`, `couple.png`,
`../source-audio/music.mp3`.

## Deploy
- **Netlify**: drag `dist/` onto app.netlify.com/drop, or connect the repo with build command
  `npm run build` and publish directory `dist` (`netlify.toml` is included).
- **Vercel**: import the project; framework "Vite", output `dist`.
- The WhatsApp preview image needs an absolute URL: Netlify/Vercel builds set it automatically from
  their URL env vars; for any other host build with `SITE_URL=https://your-domain npm run build`.
