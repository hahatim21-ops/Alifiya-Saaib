import { gsap } from 'gsap';
import config from '../config.js';
import { onLayout } from '../core/layout.js';
import { twinkles, flames } from '../core/ambient.js';
import * as fx from '../core/textfx.js';
import { scaffold, lazyImg, el, hint, onion, letter, fitGroup } from './common.js';

// Invitation. Every line is the artwork's own lettering (cut out by prepare_assets.py) placed exactly
// where the designer put it; on narrow phones the whole block scales down a touch so nothing clips.
export function createS5(app) {
  const s = scaffold(5, app.stage);
  const { root, cam, board } = s;
  lazyImg(board, 's5');
  twinkles(board, [[0.53, 0.12, 22], [0.6, 0.19, 18], [0.66, 0.13, 20], [0.75, 0.17, 16], [0.82, 0.2, 18], [0.86, 0.24, 14], [0.08, 0.06, 14], [0.46, 0.05, 14], [0.6, 0.02, 12]]);
  flames(board, [[0.493, 0.668, 46], [0.558, 0.656, 52], [0.912, 0.57, 40], [0.955, 0.58, 40]]);
  if (app.debug) onion(board, 'o5');

  const group = el('div', 'abs', board, { style: { inset: 0, pointerEvents: 'none' } });
  const T = (n, k) => letter(group, 's5', n, k);
  const blessing = [T('b1'), T('b2')];
  const grand = [T('g1'), T('g2'), T('g3')];
  const invite = [T('i1'), T('i2'), T('i3')];
  const groom = T('groom', 'script'), groomP = T('groomP');
  const amp = T('amp', 'script');
  const bride = T('bride', 'script'), brideP = [T('brideP'), T('brideP2')];
  const heart = T('heart', 'script');
  const all = [...blessing, ...grand, ...invite, groom, groomP, amp, bride, ...brideP, heart].filter(Boolean);
  const layout = () => { if (app.column && app.column.active) group.style.transform = 'none'; else fitGroup(group, all); };
  onLayout(layout);

  const tip = hint(config.text.s5.hint, 'down');
  let state = 'idle', kb = null;

  const scene = {
    id: 5, root, rig: s.rig, cam, board, backdrop: 's5', tip, wmLight: false,
    reset() {
      state = 'idle';
      kb && kb.kill();
      gsap.killTweensOf([cam, s.rig, ...all]);
      gsap.set(s.rig, { x: 0, y: 0, opacity: 1 });
      gsap.set(cam, { scale: 1, x: 0, y: 0, transformOrigin: '50% 45%' });
      fx.hideAll(all);
      tip.set(0);
    },
    kenBurns() { kb && kb.kill(); if (!fx.reduced()) kb = gsap.to(cam, { scale: 1.04, duration: 20, ease: 'sine.inOut', yoyo: true, repeat: -1 }); },
    enter() {
      root.classList.add('on');
      layout();
      scene.kenBurns();
      state = 'revealing';
      const tl = fx.sequence((q) => {
        q.add(fx.capsImg(blessing, { stagger: 0.35 }), 0.2);
        q.add(fx.capsImg(grand, { stagger: 0.28 }), 1.0);
        q.add(fx.capsImg(invite, { stagger: 0.28 }), 1.9);
        q.add(fx.scriptImg(groom, { dur: 1.3 }), 2.9);
        q.add(fx.capsImg(groomP, { dur: 0.8 }), 3.5);
        q.add(fx.bloom(amp), 3.9);
        q.add(fx.scriptImg(bride, { dur: 1.3 }), 4.4);
        q.add(fx.capsImg(brideP, { dur: 0.8, stagger: 0.15 }), 5.0);
        q.add(fx.scriptImg(heart, { dur: 1.1 }), 5.5);
      });
      tl.eventCallback('onComplete', () => { state = 'ready'; tip.show(0.1); });
      return tl;
    },
    settle() {
      scene.reset();
      root.classList.add('on');
      layout();
      fx.showAll(all);
      scene.kenBurns();
      state = 'ready';
      tip.set(1);
    },
    showBack() { scene.settle(); },
    leave() { kb && kb.kill(); tip.set(0); },
    isNext: (d) => (state === 'ready' || state === 'revealing') && d === 'up',
    isPrev: (d) => (state === 'ready' || state === 'revealing') && d === 'down',
    layout,
    get ready() { return state === 'ready'; },
  };
  scene.reset();
  return scene;
}
