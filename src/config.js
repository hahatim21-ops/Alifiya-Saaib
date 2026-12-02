// ─────────────────────────────────────────────────────────────────────────────
//  Everything you might want to change lives in this one file.
//  Text, colours, fonts, timings, the lift's destination floor, music, links.
// ─────────────────────────────────────────────────────────────────────────────
export default {
  pageTitle: 'The Wedding of Alfiya & Saaib',

  /** Floor the lift dial travels to in scene 1 (2–15). */
  destinationFloor: 15,

  music: {
    enabled: true,      // background music on/off
    volume: 0.4,        // 0–1, music level after the fade-in
    duckTo: 0.5,        // multiplier while dings / doors play (~ -6 dB)
  },
  sfxVolume: 0.8,

  /** Show "Add to calendar" + "Directions" + "Style guide" buttons under the venue (scene 7). */
  showActions: true,

  colors: {
    blush: '#f3e3d6',
    plum: '#6c2949',          // blessing + grandmother lines
    deepBrown: '#563516',     // main caps, "25"
    regardsBrown: '#583717',  // "REGARDS,"
    warmBrown: '#7b5838',     // parent lines, watermark
    rose: '#a8676f',          // script names, "Inshallah on", "December"
    roseRegards: '#a0636b',   // family names on the lift doors
    titleScript: '#6f5031',   // "Alfiya & Saaib" on scene 3
    titleCream: '#fee5cc',    // "THE WEDDING OF"
    gold: '#c9a35f',
  },

  fonts: {
    script: "'Pinyon Script', 'Great Vibes', cursive",
    serif: "'Cormorant Garamond', 'Cormorant', Georgia, serif",
  },

  /** Seconds. Tune the feel here. */
  timings: {
    introBlur: 2.0,
    floorStep: 0.27,        // per floor on the dial
    ride: 1.6,              // floor-to-floor travel (1 → 2)
    doorsOpenDelay: 0.2,    // after the arrival ding
    alignCamera: 1.0,       // image 2 framing → image 3 framing
    doorsSlide: 1.3,
    twirl: 3.2,             // one gentle sway + sparkle orbit
    pan: 1.3,               // 3 → 4 when triggered by key / wheel
    doorSwing: 1.4,
    portalZoom: 1.6,
    curtainDrop: 1.25,
    curtainOpen: 1.6,
    dateRoll: 2.2,
    doorsClose: 1.3,
    pullBack: 2.0,
    backFade: 0.45,         // crossfade when going back a scene
  },

  text: {
    watermark: '@BESPOKEDESIGNS._',
    s1: { hint: 'Tap to call the lift' },
    s3: { caps: 'THE WEDDING OF', names: 'Alfiya & Saaib', hint: 'Swipe' },
    s4: { hint: 'Tap the door to enter' },
    s5: {
      blessing: ['WITH THE DUAS & HEAVENLY BLESSINGS OF', 'PEERO MURSHID HUZOOR SIRAJ E MILLAH ALAIHIRAHMA'],
      grandmothers: ['MARHOOMA HAJIYANI HAMIDA MAA ABDUL KADER SOPARIWALA &', 'MARHOOMA HAJIYANI HABIBA MAA AZIZ BATLIWALA'],
      invite: ['MR ABDUL KADER SOPARIWALA & MR AZIZ BATLIWALA INVITE YOU', 'TO THE WEDDING OF THEIR GRAND CHILDREN'],
      groom: 'Saaib',
      groomParents: '( S/O AYESHA & ALTAF SOPARIWALA )',
      amp: '&',
      bride: 'Alfiya',
      brideParents: '( D/O ASMA & YUSUF BATLIWALA )',
      hint: 'Scroll',
    },
    s6: { hint: 'Pull the pearls to reveal the date' },
    s7: {
      inshallah: 'Inshallah on',
      day: 25,
      suffix: 'th',
      year: '2026',
      month: 'December',
      time: '9:00 PM ONWARDS',
      venue: ['ISLAM GYMKHANA GROUND ,', 'MARINE DRIVE'],
      calendar: 'Add to calendar',
      directions: 'Directions',
      styleGuide: 'Style guide',
      scratch: 'Scratch to reveal',
      scratchSub: 'the date',
      scratchHint: 'Scratch the gold',
      hint: 'Scroll',
    },
    s8: {
      regards: 'REGARDS,',
      families: ["Sopariwala's", '&', "Batliwala's"],
      replay: 'Replay',
    },
  },

  event: {
    title: 'Wedding of Alfiya & Saaib',
    // 25 Dec 2026, 21:00 IST
    startUTC: '20261225T153000Z',
    endUTC: '20261225T193000Z',
    location: 'Islam Gymkhana, Marine Drive, Mumbai',
    details: 'Inshallah on 25th December 2026, 9:00 PM onwards. Islam Gymkhana Ground, Marine Drive.',
  },

  links: {
    maps: 'https://www.google.com/maps/search/?api=1&query=Islam+Gymkhana+Marine+Drive+Mumbai',
  },
};
